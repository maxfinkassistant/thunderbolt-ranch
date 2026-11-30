import { expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = new URL("../..", import.meta.url).pathname;

test("a preview build names itself by its label, and the live build doesn't", () => {
  const r = Bun.spawnSync(["bun", "run", "preview:build", "Ready to ship · round 7"], { cwd: REPO });
  expect(r.exitCode).toBe(0);
  const html = readFileSync(`${REPO}dist-preview/index.html`, "utf8");
  expect(html.match(/<title>([^<]*)<\/title>/)?.[1]).toBe("Thunderbolt Ranch — Ready to ship · round 7");
  expect(readFileSync(`${REPO}index.html`, "utf8")).not.toContain("round 7");
  /* the artifact publisher refuses a raw U+FFFD; pdf-lib ships four inside JS strings */
  expect(html).not.toContain("\uFFFD");
  expect(html).toContain('"\\uFFFD".codePointAt(0)');
}, 60000);

/* The artifact viewer only allows images bundled with the page. Block Unsplash the way it
   does, and every image on the home page must still load. */
async function imagesWithUnsplashBlocked(index: string) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.route("https://images.unsplash.com/**", (r) => r.abort());
    await page.goto(`file://${index}#/`, { waitUntil: "networkidle" });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 600) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(40); }
    await page.waitForLoadState("networkidle");
    return await page.evaluate(() => ({
      broken: [...document.images].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.getAttribute("src")),
      count: document.images.length,
      band: (document.querySelector(".photo-band") as HTMLElement | null)?.style.backgroundImage ?? "",
    }));
  } finally {
    await browser.close();
  }
}

test("a preview build carries its own copies of the stock photos", async () => {
  const r = Bun.spawnSync(["bun", "run", "preview:build", "Preview — not the live site · round 9"], { cwd: REPO });
  expect(r.exitCode).toBe(0);
  const stock = readdirSync(`${REPO}dist-preview/stock`);
  expect(stock).toHaveLength(12);
  for (const f of stock) expect([...readFileSync(`${REPO}dist-preview/stock/${f}`).subarray(0, 2)]).toEqual([0xff, 0xd8]);
  const seen = await imagesWithUnsplashBlocked(`${REPO}dist-preview/index.html`);
  expect(seen.count).toBeGreaterThan(5);
  expect(seen.broken).toEqual([]);
  expect(seen.band).toContain("stock/");
}, 120000);

test("the live build still loads stock photos from Unsplash", () => {
  const out = mkdtempSync(join(tmpdir(), "live-build-"));
  const r = Bun.spawnSync(["bunx", "vite", "build", "--outDir", out, "--logLevel", "error"], { cwd: REPO, env: { ...process.env, VITE_PREVIEW_LABEL: "" } });
  expect(r.exitCode).toBe(0);
  const html = readFileSync(join(out, "index.html"), "utf8");
  rmSync(out, { recursive: true, force: true });
  expect(html).toContain("https://images.unsplash.com/");
  expect(html).not.toContain("stock/photo-");
}, 60000);
