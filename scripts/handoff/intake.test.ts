import { afterEach, expect, test } from "bun:test";
import { readFileSync, truncateSync, statSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { intake } from "./intake";
import { packRound } from "./round";
import { makeRepos, commitFile, git, jpeg } from "./testkit";

let kit: ReturnType<typeof makeRepos>;
afterEach(() => kit?.cleanup());

function setup() {
  kit = makeRepos();
  const notesFile = join(kit.base, "notes.md");
  writeFileSync(notesFile, "New hero photo.\n");
  const send = (round: number, noChanges = false) =>
    packRound({ repo: kit.work, root: kit.root, round, notesFile, previewUrl: `https://claude.ai/artifact/r${round}`, noChanges, date: new Date(2026, 10, 20 + round) });
  const take = (over: Partial<Parameters<typeof intake>[0]> = {}) => intake({ repo: kit.other, root: kit.root, ...over });
  return { send, take };
}
const branches = () => git(kit.other, "branch", "--format=%(refname:short)").split("\n");

test("fetches her round onto a review branch and reports it", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  commitFile(kit.work, "public/photos/herd.jpg", new Uint8Array(600000), "hero photo");
  git(kit.work, "reset", "-q", "--soft", "HEAD~2");
  git(kit.work, "commit", "-q", "-m", "New hero with the herd");
  send(1);
  const r = take();
  expect(r.kind).toBe("changes");
  expect(r.round).toBe("round-01");
  expect(r.branch).toBe("review/round-01");
  expect(branches()).toContain("review/round-01");
  expect(r.changes.byArea.Pages).toEqual(["src/pages/Landing.tsx"]);
  expect(r.photos.large).toEqual(["public/photos/herd.jpg"]);
  expect(r.photos.count).toBe(1);
  expect(r.mainMoved).toBe(false);
  expect(r.commits).toEqual(["New hero with the herd"]);
  expect(r.previewUrl).toBe("https://claude.ai/artifact/r1");
  expect(r.notes).toBe("New hero photo.\n");
  expect(git(kit.other, "rev-parse", "--abbrev-ref", "HEAD")).toBe("main");   // never switches Max's branch
});

test("guarded files she touched are flagged", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/lib/estimate.ts", "changed\n");
  send(1);
  expect(take().changes.guarded).toEqual(["src/lib/estimate.ts"]);
});

test("notices when main has moved since she sent it", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  send(1);
  commitFile(kit.other, "src/pages/Order.tsx", "fix\n");
  const r = take();
  expect(r.mainMoved).toBe(true);
  expect(r.changes.byArea.Pages).toEqual(["src/pages/Landing.tsx"]);   // her changes only, not Max's
});

test("a setup round has a link and notes but no branch", () => {
  const { send, take } = setup();
  send(0, true);
  const r = take();
  expect(r.kind).toBe("setup");
  expect(r.branch).toBeUndefined();
  expect(r.previewUrl).toBe("https://claude.ai/artifact/r0");
  expect(branches()).toEqual(["main"]);
});

test("a half-synced bundle is refused, not fetched", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  const dir = send(1);
  const b = join(dir, "round-01.bundle");
  truncateSync(b, Math.floor(statSync(b).size / 2));
  expect(() => take()).toThrow("can't be read — wait for Drive to finish syncing, or run git fetch origin");
  expect(branches()).toEqual(["main"]);
});

test("a round whose bundle hasn't synced yet waits, rather than passing as a setup round", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  const dir = send(1);
  rmSync(join(dir, "round-01.bundle"));
  expect(() => take()).toThrow("wait for Drive to finish syncing");
  rmSync(join(dir, "round.json"));
  expect(() => take()).toThrow("wait for Drive to finish syncing");
});

test("refresh keeps Max's own fixes unless he forces it", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  send(1);
  take();
  git(kit.other, "switch", "-q", "review/round-01");
  commitFile(kit.other, "src/pages/Landing.tsx", "export default 3;\n", "Max's fix");
  git(kit.other, "switch", "-q", "main");
  expect(() => take({ refresh: true })).toThrow("review/round-01 has 1 commit(s) that aren't in the bundle");
  expect(git(kit.other, "log", "-1", "--format=%s", "review/round-01")).toBe("Max's fix");
  take({ refresh: "force" });
  expect(git(kit.other, "log", "-1", "--format=%s", "review/round-01")).toBe("edit src/pages/Landing.tsx");
});

test("photo problems in her commits are in the report", () => {
  const { send, take } = setup();
  commitFile(kit.work, "public/photos/big.jpg", new Uint8Array(600_000));
  send(1);
  expect(take().photoCheck).toEqual({ refused: [], warnings: ["public/photos/big.jpg: 0.6 MB — aim for under 500 KB"] });
});

test("a second intake needs --refresh", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  send(1);
  take();
  expect(() => take()).toThrow("already exists — delete it or pass --refresh");
  expect(take({ refresh: true }).branch).toBe("review/round-01");
});

test("a named round is used even when a newer one exists; otherwise the newest", () => {
  const { send, take } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  send(1);
  commitFile(kit.work, "src/pages/HowItWorks.tsx", "x\n");
  send(2);
  expect(take({ round: "round-01" }).commits).toHaveLength(1);
  const newest = take();
  expect(newest.round).toBe("round-02");
  expect(newest.commits).toHaveLength(2);
});

test("no rounds yet", () => {
  const { take } = setup();
  expect(() => take()).toThrow("no rounds yet");
});

test("CLI: no Drive folder is a plain error", () => {
  setup();
  const r = Bun.spawnSync(["bun", join(import.meta.dir, "intake.ts")], { cwd: kit.other, env: { ...process.env, HOME: kit.base, THUNDERBOLT_DRIVE: "" } });
  expect(r.exitCode).toBe(1);
  expect(r.stderr.toString()).toContain("Drive folder not found on this Mac");
});

test("CLI: --json prints the report", () => {
  const { send } = setup();
  commitFile(kit.work, "src/pages/Landing.tsx", "export default 2;\n");
  send(1);
  const r = Bun.spawnSync(["bun", join(import.meta.dir, "intake.ts"), "--json"], { cwd: kit.other, env: { ...process.env, THUNDERBOLT_DRIVE: kit.root } });
  expect(r.exitCode).toBe(0);
  expect(JSON.parse(r.stdout.toString()).branch).toBe("review/round-01");
});
