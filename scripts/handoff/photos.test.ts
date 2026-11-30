import { afterEach, expect, test } from "bun:test";
import { hasGps, checkPhotos } from "./photos";
import { makeRepos, commitFile, git, jpeg } from "./testkit";

const GPS = 0x8825, MAKE = 0x010f;

test("hasGps finds a GPS block in either byte order, and nothing else", () => {
  expect(hasGps(jpeg(GPS))).toBe(true);
  expect(hasGps(jpeg(GPS, true))).toBe(true);
  expect(hasGps(jpeg(MAKE))).toBe(false);
  expect(hasGps(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBe(false);
  expect(hasGps(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);   // not a JPEG: no claim
});

let kit: ReturnType<typeof makeRepos>;
afterEach(() => kit?.cleanup());
const check = () => checkPhotos(kit.work, "origin/main..design");

test("a clean, small web photo passes", () => {
  kit = makeRepos();
  commitFile(kit.work, "public/photos/herd.jpg", jpeg(MAKE));
  expect(check()).toEqual({ refused: [], warnings: [] });
});

test("camera formats are refused anywhere in the repo, odd names included", () => {
  kit = makeRepos();
  commitFile(kit.work, "Josh’s herd.HEIC", new Uint8Array([1, 2, 3]));
  expect(check().refused).toEqual(["Josh’s herd.HEIC: a camera format — convert it to JPEG"]);
});

test("location data is refused even if a later commit stripped it", () => {
  kit = makeRepos();
  commitFile(kit.work, "public/photos/herd.jpg", jpeg(GPS), "WIP");
  commitFile(kit.work, "public/photos/herd.jpg", jpeg(MAKE), "stripped");
  const r = check();
  expect(r.refused).toHaveLength(1);
  expect(r.refused[0]).toStartWith("public/photos/herd.jpg: has location (GPS) data in this round's commits");
});

test("over 2 MB is refused; over 500 KB is a warning", () => {
  kit = makeRepos();
  commitFile(kit.work, "public/photos/huge.jpg", new Uint8Array(2_200_000));
  commitFile(kit.work, "public/photos/big.jpg", new Uint8Array(600_000));
  const r = check();
  expect(r.refused).toEqual(["public/photos/huge.jpg: 2.1 MB — over the 2 MB limit; shrink it (sips -Z 1800, quality 70)"]);
  expect(r.warnings).toEqual(["public/photos/big.jpg: 0.6 MB — aim for under 500 KB"]);
});

test("files that aren't images are ignored", () => {
  kit = makeRepos();
  commitFile(kit.work, "public/sitemap.xml", "x".repeat(3_000_000));
  expect(check()).toEqual({ refused: [], warnings: [] });
  git(kit.work, "log", "-1");
});
