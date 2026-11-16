/* Throwaway git setups for the handoff tests: a bare "GitHub" origin,
   Elizabeth's clone on `design`, Max's clone, and an empty Drive folder. */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";

const ID = {
  GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.com",
};

export function git(cwd: string, ...args: string[]): string {
  const r = Bun.spawnSync(["git", ...args], { cwd, env: { ...process.env, ...ID } });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  return r.stdout.toString().trim();
}

/** Write a file (making folders) and commit it. */
export function commitFile(repo: string, path: string, content: string | Uint8Array, message = `edit ${path}`) {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), content);
  git(repo, "add", path);
  git(repo, "commit", "-q", "-m", message);
}

export function makeRepos() {
  const base = mkdtempSync(join(tmpdir(), "handoff-"));
  const seed = join(base, "seed"), origin = join(base, "origin.git");
  const work = join(base, "work"), other = join(base, "other"), root = join(base, "Thunderbolt Website");
  mkdirSync(seed);
  git(seed, "init", "-q", "-b", "main");
  commitFile(seed, "src/pages/Landing.tsx", "export default 1;\n", "initial");
  git(base, "clone", "-q", "--bare", seed, origin);
  git(base, "clone", "-q", origin, work);
  git(work, "switch", "-q", "-c", "design");
  git(base, "clone", "-q", origin, other);
  mkdirSync(join(root, "Rounds"), { recursive: true });
  return { base, origin, work, other, root, cleanup: () => rmSync(base, { recursive: true, force: true }) };
}
