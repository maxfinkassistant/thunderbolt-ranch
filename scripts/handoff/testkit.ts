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

/* A minimal JPEG: SOI, an APP1 Exif segment whose IFD0 holds one entry, EOI. */
export function jpeg(tag: number, bigEndian = false): Uint8Array {
  const tiff = new DataView(new ArrayBuffer(26));
  const le = !bigEndian;
  tiff.setUint16(0, bigEndian ? 0x4d4d : 0x4949);
  tiff.setUint16(2, 42, le);
  tiff.setUint32(4, 8, le);              // IFD0 right after the header
  tiff.setUint16(8, 1, le);              // one entry
  tiff.setUint16(10, tag, le);
  tiff.setUint16(12, 4, le);             // LONG
  tiff.setUint32(14, 1, le);
  tiff.setUint32(18, 26, le);
  tiff.setUint32(22, 0, le);             // no next IFD
  const exif = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0, 0, ...new Uint8Array(tiff.buffer)]);
  const len = exif.length + 2;
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 0xff, ...exif, 0xff, 0xd9]);
}
