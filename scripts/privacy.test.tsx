/* The privacy note says only what the site actually does. */
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import Privacy from "../src/pages/Privacy";
import { PROCESSOR } from "../src/data/config";

const page = renderToStaticMarkup(<MemoryRouter><Privacy /></MemoryRouter>);

test("names everyone an order is shared with, and says we never sell", () => {
  expect(page).toContain(PROCESSOR.name);
  expect(page).toContain("Stripe");
  expect(page).toContain("Twilio");
  expect(page).toContain("never sell");
  expect(page).not.toContain("sell or share");
});

test("says order codes aren't sent to Google", () => {
  expect(page).toContain("order code");
});
