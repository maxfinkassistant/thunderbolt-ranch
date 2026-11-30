/* Max's side of a design round (run by /review-round):
     bun run intake [round-NN] [--refresh | --force-refresh] [--json]
   Takes the newest (or named) round from the shared Drive folder, checks the
   bundle is whole, fetches Elizabeth's commits onto review/round-NN — never
   main, and without switching branches — and reports what changed. */
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { findDriveRoot, listRounds, classifyChanges, photoReport, isImage } from "./lib";
import { checkPhotos } from "./photos";

export type IntakeReport = {
  kind: "setup" | "changes"; round: string; folder: string; branch?: string;
  previewUrl: string; notes: string; mainMoved: boolean; commits: string[];
  changes: ReturnType<typeof classifyChanges>; photos: ReturnType<typeof photoReport>;
  photoCheck: ReturnType<typeof checkPhotos>;
};

function git(repo: string, ...args: string[]): { ok: boolean; out: string; err: string } {
  const r = Bun.spawnSync(["git", ...args], { cwd: repo });
  return { ok: r.exitCode === 0, out: r.stdout.toString().trim(), err: r.stderr.toString().trim() };
}
function must(repo: string, ...args: string[]): string {
  const r = git(repo, ...args);
  if (!r.ok) throw new Error(`git ${args.join(" ")} failed: ${r.err}`);
  return r.out;
}
const read = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");

/** refresh: true re-takes a round already on a review branch, unless that branch has
    commits of Max's that the bundle doesn't; "force" drops those too. */
export function intake(opts: { repo: string; root: string; round?: string; refresh?: boolean | "force" }): IntakeReport {
  const { repo, root } = opts;
  const rounds = listRounds(join(root, "Rounds"));
  if (!rounds.length) throw new Error(`no rounds yet in ${join(root, "Rounds")}`);
  const pick = opts.round
    ? rounds.find((r) => r.name.startsWith(opts.round + " ") || r.n === Number(opts.round))
    : rounds[rounds.length - 1];
  if (!pick) throw new Error(`no round called ${opts.round} — have: ${rounds.map((r) => r.name).join(", ")}`);
  const round = pick.name.split(" ")[0];
  const base = {
    round, folder: pick.path,
    previewUrl: read(join(pick.path, "preview-link.txt")).trim(),
    notes: read(join(pick.path, "NOTES.md")),
  };
  const syncing = () => new Error(`${round} can't be read — wait for Drive to finish syncing, or run git fetch origin`);
  /* round.json is written last on her side; without it the round isn't all here yet */
  const manifestPath = join(pick.path, "round.json");
  if (!existsSync(manifestPath)) throw syncing();
  const manifest = JSON.parse(read(manifestPath));
  const none = { mainMoved: false, commits: [], changes: classifyChanges([]), photos: photoReport([]), photoCheck: { refused: [], warnings: [] } };
  if (manifest.noChanges) return { ...base, kind: "setup", ...none };

  const path = join(pick.path, manifest.bundle);
  const data = existsSync(path) ? readFileSync(path) : null;
  if (!data || data.length !== manifest.bytes || createHash("sha256").update(data).digest("hex") !== manifest.sha256) throw syncing();
  if (!git(repo, "bundle", "verify", path).ok) throw syncing();
  const branch = `review/${round}`, incoming = "refs/handoff/incoming";
  if (!git(repo, "fetch", "-q", path, `+design:${incoming}`).ok) throw syncing();
  try {
    if (git(repo, "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`).ok) {
      if (!opts.refresh) throw new Error(`${branch} already exists — delete it or pass --refresh`);
      const extra = Number(must(repo, "rev-list", "--count", `${incoming}..${branch}`));
      if (extra && opts.refresh !== "force")
        throw new Error(`${branch} has ${extra} commit(s) that aren't in the bundle (your fixes?) — pass --force-refresh to drop them`);
      must(repo, "branch", "-f", branch, incoming);
    } else {
      must(repo, "branch", branch, incoming);
    }
  } finally {
    git(repo, "update-ref", "-d", incoming);
  }

  const files = must(repo, "diff", "--name-status", `main...${branch}`).split("\n").filter(Boolean).map((line) => {
    const parts = line.split("\t");
    return { status: parts[0][0], path: parts[parts.length - 1] };
  });
  const photos = files
    .filter((f) => f.status !== "D" && f.path.startsWith("public/") && isImage(f.path))
    .map((f) => ({ path: f.path, bytes: Number(must(repo, "cat-file", "-s", `${branch}:${f.path}`)) }));
  return {
    ...base, kind: "changes", branch,
    mainMoved: !git(repo, "merge-base", "--is-ancestor", "main", branch).ok,
    commits: must(repo, "log", `main..${branch}`, "--format=%s").split("\n").filter(Boolean),
    changes: classifyChanges(files),
    photos: photoReport(photos),
    photoCheck: checkPhotos(repo, `main..${branch}`),
  };
}

function print(r: IntakeReport) {
  const out = [`${r.round} — ${r.kind === "setup" ? "setup check (no changes)" : r.branch}`, `Preview: ${r.previewUrl || "(none)"}`];
  if (r.kind === "changes") {
    if (r.mainMoved) out.push("⚠ main has moved since she started — rebase the review branch onto main");
    out.push("", "Commits:", ...r.commits.map((c) => `  • ${c}`), "", "Files:");
    for (const [area, paths] of Object.entries(r.changes.byArea)) out.push(`  ${area}: ${paths.join(", ")}`);
    if (r.changes.guarded.length) out.push(`⚠ Guarded files changed: ${r.changes.guarded.join(", ")}`);
    if (r.changes.lookOnly.length) out.push(`Order/checkout pages (look only): ${r.changes.lookOnly.join(", ")}`);
    if (r.changes.sharedCss) out.push("Shared CSS changed — check the Ranch Office too");
    if (r.changes.configTouched) out.push("config.ts changed — check no price, deposit, season or capacity number moved");
    out.push(`Photos: ${r.photos.count} (${r.photos.totalMB} MB)`);
    if (r.photos.large.length) out.push(`⚠ Over 500 KB: ${r.photos.large.join(", ")}`);
    if (r.photos.notWeb.length) out.push(`⚠ Not a web format: ${r.photos.notWeb.join(", ")}`);
    for (const p of r.photoCheck.refused) out.push(`⛔ ${p}`);
  }
  out.push("", "Notes:", r.notes.trim() || "(none)");
  console.log(out.join("\n"));
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  try {
    const root = findDriveRoot();
    if (!root) throw new Error("Drive folder not found on this Mac — is Google Drive for Desktop running, with Thunderbolt Website in My Drive?");
    const r = intake({ repo: process.cwd(), root, round: args.find((a) => !a.startsWith("--")),
      refresh: args.includes("--force-refresh") ? "force" : args.includes("--refresh") });
    if (args.includes("--json")) console.log(JSON.stringify(r, null, 2));
    else print(r);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
}
