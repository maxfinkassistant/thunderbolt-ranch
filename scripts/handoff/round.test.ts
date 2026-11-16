import { afterEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packRound } from "./round";
import { makeRepos, commitFile, git, jpeg } from "./testkit";
import { createHash } from "node:crypto";

const DAY = new Date(2026, 10, 20);
let kit: ReturnType<typeof makeRepos>;
afterEach(() => kit?.cleanup());

function setup() {
  kit = makeRepos();
  const notesFile = join(kit.base, "notes.md");
  writeFileSync(notesFile, "# Round notes\nNew hero photo.\n");
  const pack = (over: Partial<Parameters<typeof packRound>[0]> = {}) =>
    packRound({ repo: kit.work, root: kit.root, round: 1, notesFile, previewUrl: "https://claude.ai/artifact/abc", noChanges: false, date: DAY, ...over });
  return { notesFile, pack };
}

test("packs her commits, notes and link into the round folder", () => {
  const { pack } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  const dir = pack();
  expect(dir).toBe(join(kit.root, "Rounds", "round-01 2026-11-20"));
  expect(readdirSync(dir).sort()).toEqual(["NOTES.md", "preview-link.txt", "round-01.bundle", "round.json"]);
  const bundle = readFileSync(join(dir, "round-01.bundle"));
  expect(JSON.parse(readFileSync(join(dir, "round.json"), "utf8"))).toEqual({
    round: 1, noChanges: false, bundle: "round-01.bundle", bytes: bundle.length,
    sha256: createHash("sha256").update(bundle).digest("hex"),
  });
  expect(readFileSync(join(dir, "NOTES.md"), "utf8")).toBe("# Round notes\nNew hero photo.\n");
  expect(readFileSync(join(dir, "preview-link.txt"), "utf8").trim()).toBe("https://claude.ai/artifact/abc");
  git(kit.other, "bundle", "verify", join(dir, "round-01.bundle"));   // throws if Max's side can't read it
});

test("refuses uncommitted work", () => {
  const { pack } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  writeFileSync(join(kit.work, "src/pages/Landing.tsx"), "export default 3;\n");
  expect(() => pack()).toThrow("uncommitted changes");
});

test("refuses when the live site has moved on since she started", () => {
  const { pack } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  commitFile(kit.other, "src/data/config.ts", "x\n");
  git(kit.other, "push", "-q", "origin", "main");
  expect(() => pack()).toThrow("update first: git fetch origin && git rebase origin/main");
});

test("never overwrites a round number already sent", () => {
  const { pack } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  pack();
  expect(() => pack()).toThrow("already exists");
  expect(() => pack({ date: new Date(2026, 10, 21) })).toThrow("already exists");
});

test("an empty round needs --no-changes, and then carries no bundle", () => {
  const { pack } = setup();
  expect(() => pack()).toThrow("no changes to send");
  const dir = pack({ round: 0, noChanges: true });
  expect(readdirSync(dir).sort()).toEqual(["NOTES.md", "preview-link.txt", "round.json"]);
  expect(JSON.parse(readFileSync(join(dir, "round.json"), "utf8"))).toEqual({ round: 0, noChanges: true, bundle: null });
});

test("--no-changes is refused when there are changes", () => {
  const { pack } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  expect(() => pack({ noChanges: true })).toThrow("--no-changes but there are changes");
});

test("only the design branch can be sent", () => {
  const { pack } = setup();
  git(kit.work, "switch", "-q", "main");
  expect(() => pack()).toThrow("not on the design branch");
});

test("phone-format photos must be converted first", () => {
  const { pack } = setup();
  commitFile(kit.work, "public/photos/a.heic", new Uint8Array([1, 2, 3]));
  commitFile(kit.work, "public/sitemap.xml", "<urlset/>\n");
  expect(() => pack()).toThrow("public/photos/a.heic: a camera format — convert it to JPEG");
});

test("a photo with location data in any commit stops the round", () => {
  const { pack } = setup();
  commitFile(kit.work, "public/photos/herd.jpg", jpeg(0x8825), "WIP");
  commitFile(kit.work, "public/photos/herd.jpg", jpeg(0x010f), "stripped");
  expect(() => pack()).toThrow("public/photos/herd.jpg: has location (GPS) data");
});

test("a failed pack leaves no half-made folder behind", () => {
  const { pack } = setup();
  commitFile(kit.work, "public/photos/a.heic", new Uint8Array([1]));
  expect(() => pack()).toThrow();
  expect(readdirSync(join(kit.root, "Rounds"))).toEqual([]);
});

const CLI = join(import.meta.dir, "round.ts");
const run = (cwd: string, args: string[], env: Record<string, string>) => {
  const r = Bun.spawnSync(["bun", CLI, ...args], { cwd, env: { ...process.env, THUNDERBOLT_DRIVE: "", ...env } });
  return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};

test("`round next` reads the shared folder", () => {
  setup();
  mkdirSync(join(kit.root, "Rounds", "round-00 2026-11-16"));
  const r = run(kit.work, ["next"], { THUNDERBOLT_DRIVE: kit.root });
  expect(r.out.trim()).toBe("1");
});

test("`round pack` without Drive saves to the Desktop and says to drag it in", () => {
  const { notesFile } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  const home = mkdtempSync(join(tmpdir(), "handoff-home-"));
  const r = run(kit.work, ["pack", "--round", "1", "--notes", notesFile, "--preview-url", "https://claude.ai/artifact/abc"], { HOME: home });
  expect(r.code).toBe(0);
  expect(r.out).toContain("Drag that folder into the shared Drive folder's Rounds/");
  const rounds = join(home, "Desktop", "Thunderbolt Website", "Rounds");
  expect(readdirSync(rounds)).toHaveLength(1);
  expect(existsSync(join(rounds, readdirSync(rounds)[0], "round-01.bundle"))).toBe(true);
});

test("`round pack` errors are plain and exit non-zero", () => {
  const { notesFile } = setup();
  const r = run(kit.work, ["pack", "--round", "1", "--notes", notesFile, "--preview-url", "u"], { THUNDERBOLT_DRIVE: kit.root });
  expect(r.code).toBe(1);
  expect(r.err).toContain("no changes to send");
});

test("`round check` refuses with a plain message, and passes clean rounds", () => {
  setup();
  commitFile(kit.work, "public/photos/a.heic", new Uint8Array([1]));
  const bad = run(kit.work, ["check"], { THUNDERBOLT_DRIVE: kit.root });
  expect(bad.code).toBe(1);
  expect(bad.err).toContain("public/photos/a.heic: a camera format — convert it to JPEG");
  git(kit.work, "reset", "-q", "--hard", "origin/main");
  commitFile(kit.work, "public/photos/ok.jpg", jpeg(0x010f));
  const good = run(kit.work, ["check"], { THUNDERBOLT_DRIVE: kit.root });
  expect(good.code).toBe(0);
  expect(good.out).toContain("Photos OK");
});

test("`round next` says so when it falls back to the Desktop", () => {
  setup();
  const home = mkdtempSync(join(tmpdir(), "handoff-home-"));
  const r = run(kit.work, ["next"], { HOME: home });
  expect(r.out.trim()).toBe("0");
  expect(r.err).toContain("Drive folder not found");
});
