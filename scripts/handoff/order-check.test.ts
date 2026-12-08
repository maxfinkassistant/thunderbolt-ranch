import { expect, test } from "bun:test";
import { normalizeRecord, normalizeLanding, diffPayloads, SCENARIOS } from "./order-scenarios";

test("normalizeRecord blanks the random order code everywhere, and the timestamp", () => {
  const body = {
    action: "order",
    order: { code: "TR-AB12CD", createdAt: "2026-11-16T20:01:02.003Z", share: "quarter" },
    depositLink: "https://stand-in.test/pay?client_reference_id=TR-AB12CD&prefilled_email=x",
    summary: [{ name: "Ribeye", detail: "for TR-AB12CD" }],
  };
  expect(normalizeRecord(body)).toEqual({
    action: "order",
    order: { code: "<CODE>", createdAt: "<TIME>", share: "quarter" },
    depositLink: "https://stand-in.test/pay?client_reference_id=<CODE>&prefilled_email=x",
    summary: [{ name: "Ribeye", detail: "for <CODE>" }],
  });
  expect(body.order.code).toBe("TR-AB12CD");   // the original is untouched
});

test("diffPayloads lists each differing path, old → new", () => {
  const x = { cost: { deposit: 300, total: 1550 }, depositKind: "single", summary: [{ name: "Ribeye" }] };
  expect(diffPayloads(x, structuredClone(x))).toEqual([]);
  expect(diffPayloads({ cost: { deposit: 300 } }, { cost: { deposit: 600 } })).toEqual(["cost.deposit: 300 → 600"]);
  expect(diffPayloads({ a: 1 }, { a: 1, b: "x" })).toEqual(['b: undefined → "x"']);
  expect(diffPayloads({ s: [{ n: "Ribeye" }] }, { s: [{ n: "Strip" }] })).toEqual(['s.0.n: "Ribeye" → "Strip"']);
});

test("five scenarios, each ending at the place button with the test buyer", () => {
  expect(SCENARIOS.map((s) => s.id)).toEqual(["solo-quarter", "half-joins-group", "solo-quarter-promo", "whole", "organizer-group-deposit"]);
  expect(SCENARIOS.map((s) => s.expect)).toEqual([
    { depositKind: "single", deposit: 300, lands: "deposit" },
    { depositKind: "covered", deposit: 0, lands: "#/order/confirmed/<CODE>" },
    { depositKind: "promo", deposit: 0, lands: "#/order/confirmed/<CODE>" },
    { depositKind: "single", deposit: 300, lands: "deposit" },
    { depositKind: "group", deposit: 600, lands: "deposit" },
  ]);
  for (const s of SCENARIOS) {
    expect(s.steps.slice(-5)).toEqual([
      { fill: "field-name", value: "Test Buyer" },
      { fill: "field-email", value: "test@example.com" },
      { fill: "field-phone", value: "555-0100" },
      { fill: "field-address", value: "1 Test Rd" },
      { click: "place" },
    ]);
  }
});

test("normalizeLanding names where the customer ended up", () => {
  expect(normalizeLanding("https://stand-in.test/deposit", "TR-AB12CD")).toBe("deposit");
  expect(normalizeLanding("file:///tmp/x/dist/index.html#/order/confirmed/TR-AB12CD", "TR-AB12CD")).toBe("#/order/confirmed/<CODE>");
  expect(normalizeLanding("file:///tmp/x/dist/index.html#/order", "TR-AB12CD")).toBe("#/order");
});
