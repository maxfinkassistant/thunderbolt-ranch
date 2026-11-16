import { afterAll, beforeAll, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { git } from "./testkit";

/* Slow: each run builds her branch (tsc + vite). Runs in a throwaway clone of this repo. */
const REPO = new URL("../..", import.meta.url).pathname;
let base: string, repo: string;
beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), "review-checks-"));
  repo = join(base, "repo");
  git(base, "clone", "-q", "--no-hardlinks", REPO, repo);
  git(repo, "switch", "-q", "-C", "main");
  symlinkSync(join(REPO, "node_modules"), join(repo, "node_modules"));
  /* test the scripts as they are on disk now, committed into the clone's main */
  cpSync(join(REPO, "scripts/handoff"), join(repo, "scripts/handoff"), { recursive: true });
  git(repo, "add", "-A", "scripts/handoff");
  git(repo, "commit", "-q", "--allow-empty", "-m", "scripts under test");
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

function branch(name: string, path: string, edit: (s: string) => string) {
  git(repo, "switch", "-q", "-c", name, "main");
  writeFileSync(join(repo, path), edit(readFileSync(join(repo, path), "utf8")));
  git(repo, "commit", "-q", "-am", name);
  git(repo, "switch", "-q", "main");
}
const run = (b: string, ...flags: string[]) => {
  const r = Bun.spawnSync(["bun", "scripts/handoff/review-checks.ts", b, "--skip-order-check", "--skip-screenshots", ...flags], { cwd: repo });
  return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() };
};

test("checks run against her branch: a type error in her page fails the build", () => {
  branch("review/typeerr", "src/pages/Landing.tsx", (s) => s + '\nexport const broken: number = "not a number";\n');
  const r = run("review/typeerr");
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAIL build");
  expect(git(repo, "rev-parse", "--abbrev-ref", "HEAD")).toBe("main");    // Max's checkout never moved
}, 120000);

test("a clean round passes, and its ready-to-ship build lands in .handoff/ready", () => {
  branch("review/clean", "src/pages/Landing.tsx", (s) => s.replace("Ranch to table.", "Ranch to table, Colorado."));
  const r = run("review/clean");
  expect(r.out).toContain("PASS parity");
  expect(r.out).toContain("PASS payments");
  expect(r.out).toContain("PASS build");
  expect(r.code).toBe(0);
  const html = readFileSync(join(repo, ".handoff/ready/index.html"), "utf8");
  expect(html).toContain("<title>Thunderbolt Ranch — Ready to ship · round clean</title>");
  expect(html).toContain("Ranch to table, Colorado.");
  expect(existsSync(join(repo, ".handoff/ready/angus-steer.jpg"))).toBe(true);
}, 120000);

test("files that would run code on Max's Mac stop the checks until he allows them", () => {
  branch("review/guarded", "package.json", (s) => s.replace('"dev": "vite"', '"dev": "vite --open"'));
  const stop = run("review/guarded");
  expect(stop.code).toBe(2);
  expect(stop.out).toContain("STOP");
  expect(stop.out).toContain("package.json");
  expect(stop.out).not.toContain("PASS build");
  const allowed = run("review/guarded", "--allow-guarded");
  expect(allowed.out).toContain("PASS build");
}, 180000);
