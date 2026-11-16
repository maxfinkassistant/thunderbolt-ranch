/* Elizabeth's side of a design round (run by /send-for-review):
     bun run round next                       → the next round number
     bun run round check                      → photo checks over this round's commits
     bun run round pack --round N --notes FILE --preview-url URL [--no-changes]
   `pack` bundles her commits on `design` (everything since origin/main) with
   her notes and preview link into Rounds/round-NN <date>/ in the shared
   Drive folder, where Max's /review-round picks it up. round.json goes in
   last: it tells Max's side the bundle's size and hash, so a bundle Drive
   hasn't finished syncing is never mistaken for a round with no changes. */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { findDriveRoot, resolveRoot, roundFolderName, listRounds, nextRound } from "./lib";
import { checkPhotos } from "./photos";

function git(repo: string, ...args: string[]): { ok: boolean; out: string; err: string } {
  const r = Bun.spawnSync(["git", ...args], { cwd: repo });
  return { ok: r.exitCode === 0, out: r.stdout.toString().trim(), err: r.stderr.toString().trim() };
}
function must(repo: string, ...args: string[]): string {
  const r = git(repo, ...args);
  if (!r.ok) throw new Error(`git ${args.join(" ")} failed: ${r.err}`);
  return r.out;
}

export function packRound(opts: {
  repo: string; root: string; round: number; notesFile: string; previewUrl: string; noChanges: boolean; date?: Date;
}): string {
  const { repo, root, round, notesFile, previewUrl, noChanges } = opts;
  if (must(repo, "rev-parse", "--abbrev-ref", "HEAD") !== "design") throw new Error("not on the design branch — switch to it first: git switch design");
  if (must(repo, "status", "--porcelain")) throw new Error("uncommitted changes — commit them first");
  must(repo, "fetch", "-q", "origin");
  if (!git(repo, "merge-base", "--is-ancestor", "origin/main", "design").ok)
    throw new Error("the live site has changed since this round started — update first: git fetch origin && git rebase origin/main");
  const ahead = Number(must(repo, "rev-list", "--count", "origin/main..design"));
  if (!ahead && !noChanges) throw new Error("no changes to send — for a setup check, pass --no-changes");
  if (ahead && noChanges) throw new Error("--no-changes but there are changes on the design branch");
  const photos = checkPhotos(repo, "origin/main..design");
  if (photos.refused.length) throw new Error(photos.refused.join("\n"));

  const rounds = join(root, "Rounds");
  const name = roundFolderName(round, opts.date ?? new Date());
  const taken = listRounds(rounds).find((r) => r.n === round);
  if (taken) throw new Error(`round ${round} already exists (${taken.name}) — use the next number: bun run round next`);
  const dir = join(rounds, name);
  mkdirSync(dir, { recursive: true });
  try {
    const bundle = noChanges ? null : `round-${String(round).padStart(2, "0")}.bundle`;
    if (bundle) must(repo, "bundle", "create", join(dir, bundle), "origin/main..design");
    copyFileSync(notesFile, join(dir, "NOTES.md"));
    writeFileSync(join(dir, "preview-link.txt"), previewUrl + "\n");
    const data = bundle ? readFileSync(join(dir, bundle)) : null;
    const manifest = data
      ? { round, noChanges: false, bundle, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") }
      : { round, noChanges: true, bundle: null };
    writeFileSync(join(dir, "round.json"), JSON.stringify(manifest, null, 2) + "\n");
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    throw err;
  }
  return dir;
}

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  const flag = (n: string) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
  const { root, fallback } = resolveRoot(findDriveRoot());
  try {
    if (cmd === "next") {
      console.log(nextRound(join(root, "Rounds")));
      if (fallback) console.error(`Drive folder not found — counting rounds in ${root} instead. Is Google Drive running, with Thunderbolt Website added to My Drive?`);
    } else if (cmd === "check") {
      const { refused, warnings } = checkPhotos(process.cwd(), "origin/main..design");
      for (const w of warnings) console.log(`warning: ${w}`);
      if (refused.length) throw new Error(refused.join("\n"));
      console.log("Photos OK");
    } else if (cmd === "pack") {
      const round = Number(flag("--round")), notesFile = flag("--notes"), previewUrl = flag("--preview-url");
      if (!Number.isInteger(round) || !notesFile || !previewUrl) throw new Error("usage: bun run round pack --round N --notes FILE --preview-url URL [--no-changes]");
      const dir = packRound({ repo: process.cwd(), root, round, notesFile, previewUrl, noChanges: rest.includes("--no-changes") });
      console.log(dir);
      if (fallback) console.log(`Drive folder not found — saved to ${dir}. Drag that folder into the shared Drive folder's Rounds/.`);
    } else {
      throw new Error("usage: bun run round next | check | pack …");
    }
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
}
