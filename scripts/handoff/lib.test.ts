import { describe, expect, test, afterEach } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  findDriveRoot, resolveRoot, roundFolderName, listRounds, nextRound,
  classifyChanges, photoReport, isImage, GUARDED, LOOK_ONLY,
} from "./lib";

const temps: string[] = [];
const temp = () => { const d = mkdtempSync(join(tmpdir(), "handoff-lib-")); temps.push(d); return d; };
afterEach(() => { while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true }); });

describe("findDriveRoot", () => {
  test("THUNDERBOLT_DRIVE wins when that folder exists", () => {
    const home = temp(), override = temp();
    mkdirSync(join(home, "Library/CloudStorage/GoogleDrive-a@b.com/My Drive/Thunderbolt Website"), { recursive: true });
    expect(findDriveRoot(home, { THUNDERBOLT_DRIVE: override })).toBe(override);
  });
  test("a THUNDERBOLT_DRIVE that doesn't exist is ignored", () => {
    const home = temp();
    expect(findDriveRoot(home, { THUNDERBOLT_DRIVE: join(home, "nope") })).toBeNull();
  });
  test("finds the synced shared folder under any Google account", () => {
    const home = temp();
    const want = join(home, "Library/CloudStorage/GoogleDrive-a@b.com/My Drive/Thunderbolt Website");
    mkdirSync(want, { recursive: true });
    expect(findDriveRoot(home, {})).toBe(want);
  });
  test("null when Drive is synced but the folder isn't in My Drive", () => {
    const home = temp();
    mkdirSync(join(home, "Library/CloudStorage/GoogleDrive-a@b.com/My Drive"), { recursive: true });
    expect(findDriveRoot(home, {})).toBeNull();
  });
});

test("resolveRoot falls back to the Desktop when Drive isn't found", () => {
  expect(resolveRoot(null, "/Users/e")).toEqual({ root: "/Users/e/Desktop/Thunderbolt Website", fallback: true });
  expect(resolveRoot("/x/Thunderbolt Website", "/Users/e")).toEqual({ root: "/x/Thunderbolt Website", fallback: false });
});

test("roundFolderName pads the number and uses the local date", () => {
  expect(roundFolderName(3, new Date(2026, 10, 20))).toBe("round-03 2026-11-20");
  expect(roundFolderName(0, new Date(2026, 0, 5))).toBe("round-00 2026-01-05");
  expect(roundFolderName(12, new Date(2026, 11, 31, 23, 30))).toBe("round-12 2026-12-31");
});

describe("rounds", () => {
  const make = (names: string[]) => {
    const dir = temp();
    for (const n of names) n.includes(".") ? writeFileSync(join(dir, n), "") : mkdirSync(join(dir, n));
    return dir;
  };
  test("listRounds sorts by number and skips anything else", () => {
    const dir = make(["round-01 2026-11-17", "round-10 2026-12-01", "round-02 2026-11-18", "notes.txt", "Round 5"]);
    expect(listRounds(dir).map((r) => r.n)).toEqual([1, 2, 10]);
    expect(listRounds(dir)[2]).toEqual({ n: 10, name: "round-10 2026-12-01", path: join(dir, "round-10 2026-12-01") });
  });
  test("nextRound starts at 0 and follows the highest number", () => {
    expect(nextRound(join(temp(), "missing"))).toBe(0);
    expect(nextRound(make([]))).toBe(0);
    expect(nextRound(make(["round-00 2026-11-16", "round-01 2026-11-17"]))).toBe(2);
    expect(nextRound(make(["round-09 2026-11-16", "round-10 2026-11-17", "round-2 2026-11-01"]))).toBe(11);
  });
});

describe("classifyChanges", () => {
  const f = (...paths: string[]) => paths.map((path) => ({ status: "M", path }));
  test("guarded files are flagged, including whole folders", () => {
    const r = classifyChanges(f("apps-script/Code.gs", "src/lib/estimate.ts", "package.json", ".claude/skills/x/SKILL.md", "CLAUDE.md", "src/pages/Landing.tsx"));
    expect(r.guarded).toEqual(["apps-script/Code.gs", "src/lib/estimate.ts", "package.json", ".claude/skills/x/SKILL.md", "CLAUDE.md"]);
  });
  test("env files that could point the site at the real backend are guarded", () => {
    expect(classifyChanges(f(".env", ".env.production", ".env.development", "src/env.ts")).guarded).toEqual([".env", ".env.production", ".env.development"]);
  });
  test("a guarded file's name inside another folder isn't flagged", () => {
    expect(classifyChanges(f("public/photos/package.json.jpg", "src/pages/scripts.tsx")).guarded).toEqual([]);
  });
  test("order pages are look-only", () => {
    const r = classifyChanges(f("src/pages/Order.tsx", "src/components/GroupPanel.tsx", "src/pages/Landing.tsx"));
    expect(r.lookOnly).toEqual(["src/pages/Order.tsx", "src/components/GroupPanel.tsx"]);
  });
  test("shared CSS and config.ts are called out", () => {
    const r = classifyChanges(f("src/styles/global.css", "src/data/config.ts"));
    expect(r.sharedCss).toBe(true);
    expect(r.configTouched).toBe(true);
    const none = classifyChanges(f("src/pages/Landing.tsx"));
    expect(none.sharedCss).toBe(false);
    expect(none.configTouched).toBe(false);
  });
  test("a marketing page lands only in Pages", () => {
    const r = classifyChanges(f("src/pages/Landing.tsx"));
    expect(r.byArea).toEqual({ Pages: ["src/pages/Landing.tsx"] });
    expect(r.guarded).toEqual([]);
    expect(r.lookOnly).toEqual([]);
  });
  test("areas group every file", () => {
    const r = classifyChanges(f("src/components/Cow.tsx", "src/styles/global.css", "public/photos/herd.jpg", "src/data/config.ts", "index.html"));
    expect(r.byArea).toEqual({
      Components: ["src/components/Cow.tsx"],
      Styles: ["src/styles/global.css"],
      "Photos & images": ["public/photos/herd.jpg"],
      "Copy & settings": ["src/data/config.ts"],
      Other: ["index.html"],
    });
  });
});

describe("photoReport", () => {
  test("over 500 KB is large", () => {
    const r = photoReport([{ path: "public/photos/herd.jpg", bytes: 600000 }, { path: "public/photos/ok.jpg", bytes: 512000 }]);
    expect(r.large).toEqual(["public/photos/herd.jpg"]);
  });
  test("phone formats aren't web formats, whatever the case", () => {
    const r = photoReport([{ path: "public/photos/IMG_1.HEIC", bytes: 10 }, { path: "public/photos/a.tif", bytes: 10 }, { path: "public/photos/b.WebP", bytes: 10 }, { path: "public/c.svg", bytes: 10 }]);
    expect(r.notWeb).toEqual(["public/photos/IMG_1.HEIC", "public/photos/a.tif"]);
  });
  test("count and total in MB to one decimal", () => {
    const r = photoReport([{ path: "public/a.jpg", bytes: 1048576 }, { path: "public/b.png", bytes: 524288 }]);
    expect(r.count).toBe(2);
    expect(r.totalMB).toBe(1.5);
    expect(photoReport([]).totalMB).toBe(0);
  });
});

test("isImage covers web and phone photo formats, not other public files", () => {
  for (const p of ["a.jpg", "b.JPEG", "c.png", "d.webp", "e.heic", "f.HEIF", "g.tif", "h.dng"]) expect(isImage(p)).toBe(true);
  for (const p of ["sitemap.xml", "robots.txt", "ccmc-cut-sheet.pdf", "favicon.ico.bak"]) expect(isImage(p)).toBe(false);
});

test("CLAUDE.md lists every guarded path", () => {
  const md = readFileSync(new URL("../../CLAUDE.md", import.meta.url), "utf8");
  for (const p of [...GUARDED, ...LOOK_ONLY]) expect(md).toContain(p);
});

test("SETUP.md and the skills only use scripts that exist, and name her connectors", () => {
  const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  const scripts = Object.keys(JSON.parse(read("package.json")).scripts);
  const setup = read("docs/design-handoff/SETUP.md");
  for (const doc of [setup, read(".claude/skills/send-for-review/SKILL.md"), read(".claude/skills/review-round/SKILL.md")]) {
    for (const [, name] of doc.matchAll(/bun run (?:--silent )?([\w:-]+)/g)) expect(scripts).toContain(name);
  }
  expect(setup).toContain("Gmail");
  expect(setup).toContain("Dropbox");
  expect([...setup.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)].map((m) => m[0])).toEqual(["design@thunderboltbeef.com"]);
});
