/* Shared pieces of the design handoff (docs/superpowers/specs/2026-11-16-design-handoff-design.md):
   where the shared Drive folder is, how rounds are named, and which of a
   round's files need Max's attention. */
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const FOLDER = "Thunderbolt Website";

/** The synced "Thunderbolt Website" folder on this Mac, or null. */
export function findDriveRoot(home = homedir(), env: Record<string, string | undefined> = process.env): string | null {
  const override = env.THUNDERBOLT_DRIVE;
  if (override && isDir(override)) return override;
  const cloud = join(home, "Library/CloudStorage");
  if (!isDir(cloud)) return null;
  for (const account of readdirSync(cloud).filter((n) => n.startsWith("GoogleDrive-")).sort()) {
    const p = join(cloud, account, "My Drive", FOLDER);
    if (isDir(p)) return p;
  }
  return null;
}

/** Without Drive for Desktop the round goes to the Desktop, to be dragged in by hand. */
export function resolveRoot(found: string | null, home = homedir()): { root: string; fallback: boolean } {
  return found ? { root: found, fallback: false } : { root: join(home, "Desktop", FOLDER), fallback: true };
}

export function roundFolderName(n: number, date: Date): string {
  const pad = (x: number) => String(x).padStart(2, "0");
  return `round-${pad(n)} ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const ROUND = /^round-(\d+) \d{4}-\d{2}-\d{2}$/;

export function listRounds(roundsDir: string): { n: number; name: string; path: string }[] {
  if (!isDir(roundsDir)) return [];
  return readdirSync(roundsDir)
    .map((name) => ({ name, m: ROUND.exec(name) }))
    .filter((x) => x.m && isDir(join(roundsDir, x.name)))
    .map((x) => ({ n: Number(x.m![1]), name: x.name, path: join(roundsDir, x.name) }))
    .sort((a, b) => a.n - b.n);
}

export function nextRound(roundsDir: string): number {
  const all = listRounds(roundsDir);
  return all.length ? all[all.length - 1].n + 1 : 0;
}

/* Elizabeth's lane stops here. A trailing slash guards the whole folder. */
export const GUARDED = [
  "apps-script/", "src/lib/estimate.ts", "src/lib/store.ts", "src/lib/api.ts", "src/lib/cutsheetPdf.ts",
  "scripts/", ".github/", "package.json", "bun.lock", "vite.config.ts", "tsconfig.json",
  "CLAUDE.md", ".claude/", "docs/design-handoff/", ".env", ".env.production", ".env.development",
  "src/pages/Customers.tsx", "src/pages/CustomerTicket.tsx", "src/components/StripePanel.tsx",
] as const;
/* Order and checkout pages: she can change how they look, not what they do. */
export const LOOK_ONLY = [
  "src/pages/Order.tsx", "src/pages/Booked.tsx", "src/pages/Confirm.tsx", "src/pages/Track.tsx",
  "src/components/GroupPanel.tsx", "src/components/CutDialog.tsx",
] as const;
export const SHARED_CSS = "src/styles/global.css";
export const CONFIG = "src/data/config.ts";

const AREAS: [string, string][] = [
  ["src/pages/", "Pages"], ["src/components/", "Components"], ["src/styles/", "Styles"],
  ["public/", "Photos & images"], ["src/data/", "Copy & settings"],
];

const matches = (rule: string, path: string) => (rule.endsWith("/") ? path.startsWith(rule) : path === rule);

export function classifyChanges(files: { status: string; path: string }[]) {
  const byArea: Record<string, string[]> = {};
  for (const { path } of files) {
    const area = AREAS.find(([prefix]) => path.startsWith(prefix))?.[1] ?? "Other";
    (byArea[area] ??= []).push(path);
  }
  const paths = files.map((f) => f.path);
  return {
    guarded: paths.filter((p) => GUARDED.some((g) => matches(g, p))),
    lookOnly: paths.filter((p) => (LOOK_ONLY as readonly string[]).includes(p)),
    sharedCss: paths.includes(SHARED_CSS),
    configTouched: paths.includes(CONFIG),
    byArea,
  };
}

const WEB = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif", "svg"]);
/* Camera and phone formats too, so a stray HEIC gets caught rather than ignored. */
const IMAGE = new Set([...WEB, "heic", "heif", "tif", "tiff", "bmp", "dng", "raw", "cr2", "nef", "arw"]);
export const isImage = (path: string) => IMAGE.has(path.split(".").pop()!.toLowerCase());
export const LARGE_BYTES = 512000;

export function photoReport(files: { path: string; bytes: number }[]) {
  const ext = (p: string) => p.split(".").pop()!.toLowerCase();
  const total = files.reduce((s, f) => s + f.bytes, 0);
  return {
    count: files.length,
    totalMB: Math.round((total / 1048576) * 10) / 10,
    large: files.filter((f) => f.bytes > LARGE_BYTES).map((f) => f.path),
    notWeb: files.filter((f) => !WEB.has(ext(f.path))).map((f) => f.path),
  };
}

function isDir(p: string): boolean {
  try { return existsSync(p) && statSync(p).isDirectory(); } catch { return false; }
}
