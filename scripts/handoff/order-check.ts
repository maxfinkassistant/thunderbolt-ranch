/* Order-payload check: bun run order-check <base-ref> <head-ref>
   Builds both refs against a stand-in backend, walks the same order
   scenarios through each in a headless browser, and requires the order
   each would send to the ranch's backend to match. A design round may
   change how the order pages look, never what an order sends.
   PASS / DIFF / BLOCKED (a data-flow marker is missing) / WRONG (deposit or
   landing page isn't what the scenario expects) per scenario; exit 0 only if
   all PASS. */
import { chromium, type Page } from "playwright";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCENARIOS, normalizeRecord, normalizeLanding, diffPayloads, type Scenario } from "./order-scenarios";

export const STAND_IN = "https://stand-in.test/exec";
const REPO = new URL("../..", import.meta.url).pathname;

export class MissingHook extends Error {
  constructor(public hook: string) { super(`missing hook ${hook}`); }
}

const GROUP = {
  root: "TR-GROUP1", organizer: "Pat Q.", target: "whole", depositKind: "group", depositPaid: true, frac: 0.25,
  members: [{ name: "Pat Q.", share: "quarter", paid: true }],
};

/** Walks one scenario; resolves with the order POST body the page sent and
    where the customer landed afterwards (the deposit page, or a hash route). */
export async function runScenario(page: Page, indexHtml: string, s: Scenario): Promise<{ body: any; landed: string }> {
  let recorded: (body: any) => void;
  const sent = new Promise<any>((r) => (recorded = r));
  await page.route("https://stand-in.test/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const reply = (body: unknown) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
    if (url.pathname === "/deposit") return route.fulfill({ status: 200, contentType: "text/html", body: "<p>stand-in deposit</p>" });
    if (req.method() === "POST") {
      const body = JSON.parse(req.postData() || "{}");
      if (body.action === "order") {
        recorded(body);
        /* like the real script: a Stripe link only when there's a deposit to pay */
        const owes = (body.cost?.deposit ?? 0) > 0;
        return reply(owes
          ? { ok: true, code: body.order?.code, status: "pending-deposit", depositUrl: "https://stand-in.test/deposit" }
          : { ok: true, code: body.order?.code, status: "reserved", ...(body.promo ? { promo: { applied: body.depositKind === "promo", charity: "Test Charity" } } : {}) });
      }
      return reply({ ok: true });
    }
    const action = url.searchParams.get("action");
    if (action === "availability") return reply({ ok: true, season: "winter-2027", capacity: 20, reserved: 0 });
    if (action === "promo") return reply(url.searchParams.get("code")?.trim().toUpperCase() === "TEST-CHARITY" ? { ok: true, valid: true, charity: "Test Charity" } : { ok: true, valid: false, reason: "unknown" });
    if (action === "group") return reply({ ok: true, group: url.searchParams.get("code") === "TR-GROUP1" ? GROUP : null });
    return reply({ ok: true });
  });
  await page.goto(`file://${indexHtml}${s.start}`);

  const hook = async (name: string) => {
    const el = page.locator(`[data-flow="${name}"]:visible`).first();
    try { await el.waitFor({ state: "visible", timeout: 5000 }); } catch { throw new MissingHook(name); }
    return el;
  };
  for (const step of s.steps) {
    if ("click" in step) await (await hook(step.click)).click();
    else if ("fill" in step) await (await hook(step.fill)).fill(step.value);
    else {
      let pass = 0;
      for (; pass < 40 && !(await page.locator('[data-flow="place"]:visible').count()); pass++) {
        const keeps = page.locator('[data-flow="keep"]:visible:not([aria-pressed="true"])');
        for (let n = await keeps.count(); n > 0; n--) await keeps.first().click();
        /* on the review step (contact fields showing) there's no next: place itself is missing */
        if (await page.locator('[data-flow="field-name"]:visible').count()) throw new MissingHook("place");
        await (await hook("next")).click();
      }
      if (pass === 40) throw new MissingHook("place");
    }
  }
  const body = await Promise.race([sent, new Promise((_, rej) => setTimeout(() => rej(new Error("the order was never sent")), 10000))]);
  /* wait for the redirect to Stripe or the confirmation page; whatever's showing after 5 s is the answer */
  const code = body?.order?.code ?? "";
  for (let t = 0; t < 50 && !/stand-in\.test\/deposit|#\/order\/confirmed\//.test(page.url()); t++) await page.waitForTimeout(100);
  return { body, landed: normalizeLanding(page.url(), code) };
}

function sh(cwd: string, cmd: string[], env: Record<string, string> = {}) {
  const r = Bun.spawnSync(cmd, { cwd, env: { ...process.env, ...env } });
  if (r.exitCode !== 0) throw new Error(`${cmd.join(" ")} failed: ${r.stderr.toString()}`);
}

/** Checks out `ref` in a worktree under workdir and builds it against the stand-in. */
export function buildRef(ref: string, workdir: string): string {
  const dir = join(workdir, ref.replace(/[^\w.-]/g, "_"));
  sh(REPO, ["git", "worktree", "add", "-q", "--detach", dir, ref]);
  symlinkSync(join(REPO, "node_modules"), join(dir, "node_modules"));
  sh(dir, ["bunx", "vite", "build", "--logLevel", "error"], {
    VITE_BACKEND_URL: STAND_IN, VITE_STRIPE_PAYMENT_LINK: "https://stand-in.test/pay", VITE_BASE: "./", VITE_PREVIEW_LABEL: "",
  });
  return join(dir, "dist", "index.html");
}

if (import.meta.main) {
  const [baseRef, headRef] = process.argv.slice(2);
  if (!baseRef || !headRef) { console.error("usage: bun run order-check <base-ref> <head-ref>"); process.exit(2); }
  const workdir = mkdtempSync(join(tmpdir(), "order-check-"));
  const builds: Record<string, string> = {};
  let ok = true;
  const browser = await chromium.launch();
  try {
    for (const ref of [baseRef, headRef]) builds[ref] ??= buildRef(ref, workdir);
    for (const s of SCENARIOS) {
      const got: Record<string, any> = {};
      let blocked = "";
      for (const ref of [baseRef, headRef]) {
        const context = await browser.newContext();
        try { got[ref] = await runScenario(await context.newPage(), builds[ref], s); }
        catch (err) { blocked = `${err instanceof MissingHook ? err.message : (err as Error).message} on ${ref}`; }
        finally { await context.close(); }
        if (blocked) break;
      }
      if (blocked) { ok = false; console.log(`BLOCKED ${s.id}: ${blocked}`); continue; }
      const seen = (ref: string) => `${got[ref].body.depositKind}/${got[ref].body.cost?.deposit} → ${got[ref].landed}`;
      const want = `${s.expect.depositKind}/${s.expect.deposit} → ${s.expect.lands}`;
      const wrong = [baseRef, headRef].filter((ref) => seen(ref) !== want);
      for (const ref of wrong) console.log(`WRONG ${s.id}: expected ${want}, got ${seen(ref)} on ${ref}`);
      const record = (ref: string) => ({ ...normalizeRecord(got[ref].body), landing: got[ref].landed });
      const diff = diffPayloads(record(baseRef), record(headRef));
      if (diff.length) console.log(`DIFF ${s.id}\n${diff.map((d) => "  " + d).join("\n")}`);
      if (wrong.length || diff.length) ok = false;
      else console.log(`PASS ${s.id}`);
    }
  } finally {
    await browser.close();
    for (const index of Object.values(builds)) Bun.spawnSync(["git", "worktree", "remove", "--force", join(index, "..", "..")], { cwd: REPO });
    Bun.spawnSync(["git", "worktree", "prune"], { cwd: REPO });
    rmSync(workdir, { recursive: true, force: true });
  }
  process.exit(ok ? 0 : 1);
}
