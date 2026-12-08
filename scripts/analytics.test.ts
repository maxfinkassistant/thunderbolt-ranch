/* Google Analytics only counts real visitors on the live site: never the
   dev server, a preview link, the demo, or the Ranch Office. */
import { expect, test } from "bun:test";
import { shouldTrack, trackPage, pagePath } from "../src/lib/analytics";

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

/* a stand-in browser on the live site: gtag's queue is what GA would receive */
function liveBrowser(search = "") {
  const w: any = { location: { hostname: "thunderboltbeef.com", origin: "https://thunderboltbeef.com", search } };
  (globalThis as any).window = w;
  (globalThis as any).document = { createElement: () => ({}), head: { appendChild: () => {} } };
  return { w, views: () => (w.dataLayer ?? []).map((a: any) => Array.from(a)).filter((a: any[]) => a[0] === "event" && a[1] === "page_view").map((a: any[]) => a[2]) };
}

test("pages are named by route, never by an order code", () => {
  expect(pagePath("/pricing")).toBe("/pricing");
  expect(pagePath("/track/TR-ABC123")).toBe("/track");
  expect(pagePath("/order/confirmed/TR-ABC123")).toBe("/order/confirmed");
  expect(pagePath("/confirm/TR-ABC123")).toBe("/confirm");
});

test("a page view keeps a tagged link's campaign and drops the order code", () => {
  const b = liveBrowser("?utm_campaign=business-profile");
  trackPage("/track/TR-ABC123", "Track", "G-X");
  expect(b.views().at(-1).page_location).toBe("https://thunderboltbeef.com/track?utm_campaign=business-profile");
});

test("the Ranch Office silences a tag that's already running", () => {
  const b = liveBrowser();
  trackPage("/", "Home", "G-X");
  trackPage("/customers", "Office", "G-X");
  expect(b.w["ga-disable-G-X"]).toBe(true);
  expect(b.views().length).toBe(1);
  trackPage("/pricing", "Pricing", "G-X");
  expect(b.w["ga-disable-G-X"]).toBe(false);
  expect(b.views().length).toBe(2);
});
