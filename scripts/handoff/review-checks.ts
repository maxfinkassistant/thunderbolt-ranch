/* Max's side: every check against a review branch, run from main.
     bun run review-checks review/round-NN [--allow-guarded] [--skip-order-check] [--skip-screenshots]
   Her branch is checked out in a scratch worktree, never in Max's checkout,
   so her CLAUDE.md and skills never load into his session. If her round
   changes files that run code here (scripts, packages, build config, Claude
   settings), it stops before running anything until Max allows it.
   Then: photo checks over her commits; parity, payments and the full build
   (tsc + vite) on her branch; the order-payload check against main; the
   ready-to-ship preview build, copied to .handoff/ready/ for publishing; and
   screenshots of every page into .handoff/shots/<round>/.
   Exit 0 = all passed, 1 = a check failed, 2 = stopped for guarded files. */
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyChanges } from "./lib";
import { checkPhotos } from "./photos";

const REPO = new URL("../..", import.meta.url).pathname;
/* changes to these would run on Max's Mac during the checks */
const RUNS_CODE = ["scripts/", "package.json", "bun.lock", "vite.config.ts", "tsconfig.json", "CLAUDE.md", ".claude/"];

function sh(cwd: string, cmd: string[]): { ok: boolean; out: string } {
  const r = Bun.spawnSync(cmd, { cwd, env: { ...process.env, FORCE_COLOR: "0" } });
  return { ok: r.exitCode === 0, out: (r.stdout.toString() + r.stderr.toString()).trim() };
}
const tail = (s: string, n = 12) => s.split("\n").slice(-n).map((l) => "    " + l).join("\n");

const args = process.argv.slice(2);
const branch = args.find((a) => !a.startsWith("--"));
if (!branch) { console.error("usage: bun run review-checks review/round-NN [--allow-guarded]"); process.exit(2); }
if (!sh(REPO, ["git", "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`]).ok) { console.error(`no branch ${branch} — run bun run intake first`); process.exit(2); }

const changed = sh(REPO, ["git", "-c", "core.quotePath=false", "diff", "--name-only", `main...${branch}`]).out.split("\n").filter(Boolean);
const risky = classifyChanges(changed.map((path) => ({ status: "M", path }))).guarded
  .filter((p) => RUNS_CODE.some((r) => (r.endsWith("/") ? p.startsWith(r) : p === r)));
if (risky.length && !args.includes("--allow-guarded")) {
  console.log(`STOP: her round changes files that would run code on this Mac during the checks:\n  ${risky.join("\n  ")}\nReview them (git diff main...${branch} -- <file>) and re-run with --allow-guarded only if they're safe.`);
  process.exit(2);
}

let ok = true;
const report = (name: string, r: { ok: boolean; out: string }) => {
  console.log(`${r.ok ? "PASS" : "FAIL"} ${name}`);
  if (!r.ok) { ok = false; console.log(tail(r.out)); }
};

const photos = checkPhotos(REPO, `main..${branch}`);
for (const w of photos.warnings) console.log(`warning: ${w}`);
report("photos", { ok: !photos.refused.length, out: photos.refused.join("\n") });

const round = branch.replace(/^review\//, "");
const label = `Ready to ship · round ${round.replace(/^round-0*(?=\d)/, "")}`;
const work = mkdtempSync(join(tmpdir(), "review-checks-"));
const wt = join(work, "wt");
try {
  sh(REPO, ["git", "worktree", "add", "-q", "--detach", wt, branch]);
  if (risky.some((p) => p === "package.json" || p === "bun.lock")) report("install", sh(wt, ["bun", "install", "--frozen-lockfile"]));
  else symlinkSync(join(REPO, "node_modules"), join(wt, "node_modules"));
  report("parity", sh(wt, ["bun", "run", "parity"]));
  report("payments", sh(wt, ["bun", "run", "payments"]));
  report("build", sh(wt, ["bun", "run", "build"]));
  if (!args.includes("--skip-order-check")) report("order-check", sh(REPO, ["bun", "scripts/handoff/order-check.ts", "main", branch]));
  const preview = sh(wt, ["bun", "run", "preview:build", label]);
  report("preview build", preview);
  if (preview.ok) {
    const ready = join(REPO, ".handoff/ready");
    rmSync(ready, { recursive: true, force: true });
    cpSync(join(wt, "dist-preview"), ready, { recursive: true });
    if (!args.includes("--skip-screenshots"))
      report("screenshots", sh(REPO, ["bun", "scripts/handoff/screenshots.ts", ready, join(REPO, ".handoff/shots", round)]));
  }
} finally {
  sh(REPO, ["git", "worktree", "remove", "--force", wt]);
  sh(REPO, ["git", "worktree", "prune"]);
  rmSync(work, { recursive: true, force: true });
}
console.log(ok ? `ALL CHECKS PASSED — publish .handoff/ready/ as the ready-to-ship preview (“${label}”)` : "CHECKS FAILED");
process.exit(ok ? 0 : 1);
