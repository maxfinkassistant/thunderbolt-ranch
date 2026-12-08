/* Google Analytics only counts real visitors on the live site: never the
   dev server, a preview link, the demo, or the Ranch Office. */
import { expect, test } from "bun:test";
import { shouldTrack } from "../src/lib/analytics";

test("the live site is tracked, with or without www", () => {
  expect(shouldTrack("thunderboltbeef.com", "/pricing", "G-X")).toBe(true);
  expect(shouldTrack("www.thunderboltbeef.com", "/", "G-X")).toBe(true);
});

test("the dev server and preview links are not", () => {
  expect(shouldTrack("localhost", "/", "G-X")).toBe(false);
  expect(shouldTrack("claude.ai", "/", "G-X")).toBe(false);
});

test("the Ranch Office is never tracked", () => {
  expect(shouldTrack("thunderboltbeef.com", "/customers", "G-X")).toBe(false);
  expect(shouldTrack("thunderboltbeef.com", "/customers/ticket/TR-1", "G-X")).toBe(false);
});

test("nothing is tracked until there's a measurement ID", () => {
  expect(shouldTrack("thunderboltbeef.com", "/", "")).toBe(false);
});
