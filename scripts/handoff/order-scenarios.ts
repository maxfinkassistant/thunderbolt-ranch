/* What the order-payload check walks and compares (order-check.ts runs it).
   Steps find controls by their data-flow markers in src/pages/Order.tsx,
   which survive restyling and rewording; Elizabeth's rules say to keep them. */

export type Step = { click: string } | { fill: string; value: string } | { untilReview: true };
export type Scenario = {
  id: string;
  start: string;   // hash route the scenario opens
  steps: Step[];
  /* lands: where the customer ends up after placing the order */
  expect: { depositKind: "single" | "group" | "covered" | "promo"; deposit: number; lands: string };
};

const buyer: Step[] = [
  { fill: "field-name", value: "Test Buyer" },
  { fill: "field-email", value: "test@example.com" },
  { fill: "field-phone", value: "555-0100" },
  { fill: "field-address", value: "1 Test Rd" },
  { click: "place" },
];
const wizard: Step[] = [{ click: "next" }, { untilReview: true }];

export const SCENARIOS: Scenario[] = [
  { id: "solo-quarter", start: "#/order", steps: [{ click: "share-quarter" }, { click: "organize-no" }, ...wizard, ...buyer], expect: { depositKind: "single", deposit: 300, lands: "deposit" } },
  { id: "half-joins-group", start: "#/order?ref=TR-GROUP1", steps: [{ click: "share-half" }, ...wizard, ...buyer], expect: { depositKind: "covered", deposit: 0, lands: "#/order/confirmed/<CODE>" } },
  /* a charity's promo code: no deposit, straight to the confirmation (the stand-in knows TEST-CHARITY) */
  { id: "solo-quarter-promo", start: "#/order", steps: [{ click: "share-quarter" }, { click: "organize-no" }, ...wizard, { fill: "promo-code", value: "test-charity" }, ...buyer], expect: { depositKind: "promo", deposit: 0, lands: "#/order/confirmed/<CODE>" } },
  { id: "whole", start: "#/order", steps: [{ click: "share-whole" }, ...wizard, ...buyer], expect: { depositKind: "single", deposit: 300, lands: "deposit" } },
  {
    id: "organizer-group-deposit", start: "#/order",
    steps: [{ click: "share-quarter" }, { click: "organize-yes" }, { click: "target-half" }, { click: "group-deposit-yes" }, ...wizard, ...buyer],
    expect: { depositKind: "group", deposit: 600, lands: "deposit" },
  },
];

/** The order code is random and createdAt is a clock reading; blank both so two builds compare. */
export function normalizeRecord(body: any): any {
  const code: string | undefined = body?.order?.code;
  const walk = (v: any): any =>
    typeof v === "string" ? (code ? v.split(code).join("<CODE>") : v)
    : Array.isArray(v) ? v.map(walk)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    : v;
  const out = walk(body);
  if (out?.order && "createdAt" in out.order) out.order.createdAt = "<TIME>";
  return out;
}

/** "deposit" for the stand-in Stripe page; otherwise the hash route, code blanked. */
export function normalizeLanding(url: string, code: string): string {
  if (url.startsWith("https://stand-in.test/deposit")) return "deposit";
  const hash = url.includes("#") ? url.slice(url.indexOf("#")) : url;
  return code ? hash.split(code).join("<CODE>") : hash;
}

/** Every leaf path where a and b differ, as "path: a → b" (JSON values). */
export function diffPayloads(a: unknown, b: unknown, path = ""): string[] {
  const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";
  if (isObj(a) && isObj(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    return keys.flatMap((k) => diffPayloads(a[k], b[k], path ? `${path}.${k}` : k));
  }
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  const show = (v: unknown) => (v === undefined ? "undefined" : JSON.stringify(v));
  return [`${path}: ${show(a)} → ${show(b)}`];
}
