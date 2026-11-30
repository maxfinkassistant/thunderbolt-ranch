import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const REPO = new URL("../..", import.meta.url).pathname;

test("a preview build names itself by its label, and the live build doesn't", () => {
  const r = Bun.spawnSync(["bun", "run", "preview:build", "Ready to ship · round 7"], { cwd: REPO });
  expect(r.exitCode).toBe(0);
  const html = readFileSync(`${REPO}dist-preview/index.html`, "utf8");
  expect(html.match(/<title>([^<]*)<\/title>/)?.[1]).toBe("Thunderbolt Ranch — Ready to ship · round 7");
  expect(readFileSync(`${REPO}index.html`, "utf8")).not.toContain("round 7");
  /* the artifact publisher refuses a raw U+FFFD; pdf-lib ships four inside JS strings */
  expect(html).not.toContain("\uFFFD");
  expect(html).toContain('"\\uFFFD".codePointAt(0)');
}, 60000);
