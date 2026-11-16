/* Photo checks over every version of every image a round's commits add, not
   just the final files: a photo with location data in a WIP commit would
   otherwise reach the public repo when the round is merged. Used by
   `round check` / `round pack` (her side) and review-checks (Max's side). */
import { isImage } from "./lib";

const WEB_PHOTO = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif", "svg"]);
export const MAX_BYTES = 2 * 1024 * 1024;
const WARN_BYTES = 512000;

/** True when a JPEG (or PNG eXIf chunk) carries an EXIF GPS block. */
export function hasGps(b: Uint8Array): boolean {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 4 <= b.length && b[i] === 0xff; ) {
      const marker = b[i + 1];
      if (marker === 0xda || marker === 0xd9) break;          // image data / end
      const len = view.getUint16(i + 2);
      if (marker === 0xe1 && String.fromCharCode(...b.subarray(i + 4, i + 8)) === "Exif" && tiffHasGps(view, i + 10)) return true;
      i += 2 + len;
    }
    return false;
  }
  if (b.length > 8 && b[0] === 0x89 && String.fromCharCode(...b.subarray(1, 4)) === "PNG") {
    for (let i = 8; i + 8 <= b.length; ) {
      const len = view.getUint32(i), type = String.fromCharCode(...b.subarray(i + 4, i + 8));
      if (type === "eXIf" && tiffHasGps(view, i + 8)) return true;
      i += 12 + len;
    }
  }
  return false;
}

function tiffHasGps(view: DataView, t: number): boolean {
  try {
    const le = view.getUint16(t) === 0x4949;
    const ifd = t + view.getUint32(t + 4, le);
    const n = view.getUint16(ifd, le);
    for (let k = 0; k < n; k++) if (view.getUint16(ifd + 2 + k * 12, le) === 0x8825) return true;
  } catch { /* truncated EXIF: no claim */ }
  return false;
}

function git(repo: string, args: string[]): Uint8Array {
  const r = Bun.spawnSync(["git", "-c", "core.quotePath=false", ...args], { cwd: repo });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr.toString()}`);
  return r.stdout;
}

/** Problems with images added anywhere in `range` (e.g. origin/main..design). */
export function checkPhotos(repo: string, range: string): { refused: string[]; warnings: string[] } {
  const refused: string[] = [], warnings: string[] = [];
  const seen = new Set<string>();
  const objects = new TextDecoder().decode(git(repo, ["rev-list", "--objects", range])).split("\n");
  const gpsAt = new Set<string>();
  for (const line of objects) {
    const sp = line.indexOf(" ");
    if (sp < 0) continue;
    const sha = line.slice(0, sp), path = line.slice(sp + 1);
    if (!path || !isImage(path) || seen.has(sha)) continue;
    seen.add(sha);
    const ext = path.split(".").pop()!.toLowerCase();
    if (!WEB_PHOTO.has(ext)) { refused.push(`${path}: a camera format — convert it to JPEG`); continue; }
    const bytes = Number(new TextDecoder().decode(git(repo, ["cat-file", "-s", sha])).trim());
    const mb = (bytes / 1048576).toFixed(1);
    if (bytes > MAX_BYTES) refused.push(`${path}: ${mb} MB — over the 2 MB limit; shrink it (sips -Z 1800, quality 70)`);
    else if (bytes > WARN_BYTES) warnings.push(`${path}: ${mb} MB — aim for under 500 KB`);
    if ((ext === "jpg" || ext === "jpeg" || ext === "png") && !gpsAt.has(path) && hasGps(git(repo, ["cat-file", "blob", sha]))) {
      gpsAt.add(path);
      refused.push(`${path}: has location (GPS) data in this round's commits — strip it (exiftool -gps:all= -overwrite_original), then fold the round into one clean commit: git reset --soft origin/main && git add -A && git commit`);
    }
  }
  return { refused, warnings };
}
