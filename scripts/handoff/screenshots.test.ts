import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";

/* Slow (a build plus a headless browser): about half a minute. */
const REPO = new URL("../..", import.meta.url).pathname;
const out = mkdtempSync(join(tmpdir(), "shots-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

const pngWidth = (file: string) => readFileSync(file).readUInt32BE(16);   // IHDR width

test("every page, desktop and phone, plus a PDF of them all", async () => {
  const build = Bun.spawnSync(["bun", "run", "preview:build", "Ready to ship · round 0"], { cwd: REPO });
  expect(build.exitCode).toBe(0);
  const r = Bun.spawnSync(["bun", "scripts/handoff/screenshots.ts", "dist-preview", out, "--pdf", join(out, "all.pdf")], { cwd: REPO });
  expect(r.stderr.toString()).toBe("");
  expect(r.exitCode).toBe(0);
  const pngs = readdirSync(out).filter((f) => f.endsWith(".png")).sort();
  expect(pngs).toEqual([
    "home-desktop.png", "home-phone.png", "how-it-works-desktop.png", "how-it-works-phone.png",
    "order-desktop.png", "order-phone.png", "ranch-office-desktop.png", "ranch-office-phone.png",
    "track-desktop.png", "track-phone.png",
  ]);
  expect(pngWidth(join(out, "home-desktop.png"))).toBe(1280);
  expect(pngWidth(join(out, "home-phone.png"))).toBe(390);
  const pdf = await PDFDocument.load(readFileSync(join(out, "all.pdf")));
  expect(pdf.getPageCount()).toBe(10);
}, 120000);

test("an image that doesn't load, or has no alt text, fails the run", () => {
  const dist = mkdtempSync(join(tmpdir(), "shots-dist-"));
  writeFileSync(join(dist, "index.html"), '<!doctype html><body><img src="missing.jpg"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt=""></body>');
  const r = Bun.spawnSync(["bun", "scripts/handoff/screenshots.ts", dist, join(out, "fixture")], { cwd: REPO });
  rmSync(dist, { recursive: true, force: true });
  expect(r.exitCode).toBe(1);
  const err = r.stderr.toString();
  expect(err).toContain("/ (desktop): missing.jpg didn't load");
  expect(err).toContain("/ (desktop): missing.jpg has no alt text");
  expect(err).not.toContain("data:image/gif");
}, 60000);
