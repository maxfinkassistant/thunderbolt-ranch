/* bun run screenshots <dist-dir> <out-dir> [--pdf FILE]
   Full-page screenshots of every page of a preview build, desktop and phone,
   including the Ranch Office (demo passcode — a preview build has no backend).
   /review-round reads the PNGs; --pdf makes one file Josh can open anywhere.
   Exits non-zero if any page logs an error, or any image fails to load or
   has no alt attribute. */
import { chromium } from "playwright";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROUTES = [
  { path: "/", slug: "home" },
  { path: "/how-it-works", slug: "how-it-works" },
  { path: "/pricing", slug: "pricing" },
  { path: "/order", slug: "order" },
  { path: "/track", slug: "track" },
  { path: "/customers", slug: "ranch-office", passcode: "KERSEY" },
];
const VIEWPORTS = [
  { name: "desktop", viewport: { width: 1280, height: 800 }, isMobile: false },
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true },
];

const [distDir, outDir] = process.argv.slice(2);
const pdfAt = process.argv.indexOf("--pdf");
const pdfFile = pdfAt > 0 ? process.argv[pdfAt + 1] : undefined;
if (!distDir || !outDir) { console.error("usage: bun run screenshots <dist-dir> <out-dir> [--pdf FILE]"); process.exit(2); }
mkdirSync(outDir, { recursive: true });

const index = resolve(distDir, "index.html");
const shots: { file: string; caption: string }[] = [];
const errors: string[] = [];
const browser = await chromium.launch();
try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: vp.viewport, isMobile: vp.isMobile, hasTouch: vp.isMobile });
    for (const route of ROUTES) {
      const page = await context.newPage();
      page.on("console", (m) => { if (m.type() === "error") errors.push(`${route.path} (${vp.name}): ${m.text()}`); });
      page.on("pageerror", (e) => errors.push(`${route.path} (${vp.name}): ${e.message}`));
      await page.goto(`file://${index}#${route.path}`, { waitUntil: "networkidle" });
      if (route.passcode) {
        const field = page.locator('input[type="password"]');
        if (await field.count()) {
          await field.fill(route.passcode);
          await field.press("Enter");
          await field.waitFor({ state: "detached", timeout: 5000 });
        }
      }
      await page.evaluate(() => document.fonts.ready);
      /* every image loads and has alt text (alt="" is fine for decoration) */
      /* lazy images load only when scrolled into view: scroll the page through first */
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 600) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(40); }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForLoadState("networkidle");
      const imgs = await page.evaluate(() => [...document.images].map((i) => ({
        src: i.getAttribute("src") ?? "", alt: i.hasAttribute("alt"), ok: i.complete && i.naturalWidth > 0,
      })));
      for (const i of imgs) {
        if (!i.ok) errors.push(`${route.path} (${vp.name}): ${i.src} didn't load`);
        if (!i.alt) errors.push(`${route.path} (${vp.name}): ${i.src} has no alt text`);
      }
      const file = join(outDir, `${route.slug}-${vp.name}.png`);
      await page.screenshot({ path: file, fullPage: true });
      shots.push({ file, caption: `${route.path} · ${vp.name} (${vp.viewport.width}px)` });
      await page.close();
    }
    await context.close();
  }
} finally {
  await browser.close();
}

if (pdfFile) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const s of shots) {
    const img = await pdf.embedPng(readFileSync(s.file));
    const width = 612, head = 28;
    const scale = Math.min(width / img.width, (14000 - head) / img.height);
    const page = pdf.addPage([width, img.height * scale + head]);
    page.drawText(s.caption, { x: 12, y: page.getHeight() - 18, size: 10, font, color: rgb(0.2, 0.2, 0.2) });
    page.drawImage(img, { x: (width - img.width * scale) / 2, y: 0, width: img.width * scale, height: img.height * scale });
  }
  writeFileSync(pdfFile, await pdf.save());
}

console.log(`${shots.length} screenshots → ${outDir}${pdfFile ? ` and ${pdfFile}` : ""}`);
if (errors.length) { console.error(`Page errors:\n${errors.join("\n")}`); process.exit(1); }
