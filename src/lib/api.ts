/* Thin client for the Apps Script backend (apps-script/Code.gs).
   Requests are kept "simple" (no custom headers, text body) so the
   browser skips CORS preflight — Apps Script web apps don't answer
   OPTIONS. Every call degrades gracefully when BACKEND_URL is unset. */

import { BACKEND_URL, RANCH_CONTACT } from "../data/config";
import type { Order, Steer, SeasonSettings } from "./store";
import type { SeasonId, ShareId, GroupTarget } from "../data/config";

export const backendConfigured = () => BACKEND_URL.length > 0;

export interface OrderPayload {
  order: Order;
  summary: { name: string; detail: string }[];
  cost: { total: number; deposit: number; balance: number };
  depositLink: string;     // dashboard fallback link, used only if the script can't make one
  referral?: string;
  depositKind?: "single" | "group" | "covered" | "promo";
  groupTarget?: GroupTarget;
  promo?: string;          // a charity's promo code; the script decides if it applies
}

/** Is a charity promo code good right now? The script never says how
    many uses are left, only whether this one works and whose it is. */
export interface PromoCheck { valid: boolean; charity?: string; reason?: string }
export async function checkPromo(code: string): Promise<PromoCheck> {
  const r = await call<{ ok: boolean } & PromoCheck>(`${BACKEND_URL}?action=promo&code=${encodeURIComponent(code)}`);
  return { valid: r.valid, charity: r.charity, reason: r.reason };
}

/** What a joining friend needs to know about the group they're joining. */
export interface GroupInfo {
  root: string;
  organizer: string;         // first name + last initial
  target: GroupTarget;
  depositKind: "single" | "group";
  depositPaid: boolean;      // the organizer's deposit is in
  frac: number;              // confirmed steers' worth so far
  members: { name: string; share: ShareId; paid: boolean }[];
}
export async function fetchGroup(code: string): Promise<GroupInfo | null> {
  const r = await call<{ ok: boolean; group: GroupInfo | null }>(`${BACKEND_URL}?action=group&code=${encodeURIComponent(code)}`);
  return r.group;
}

/** What a customer page shows when a call fails. The backend's own
    customer-facing messages ("that link isn't valid…", "pay your deposit
    first…") come through; anything technical becomes a plain sorry. */
export function customerError(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err ?? "");
  if (/^(that|pay your deposit)\b/i.test(m)) return m.charAt(0).toUpperCase() + m.slice(1) + (/[.!?]$/.test(m) ? "" : ".");
  return `Something went wrong on our end. Email us at ${RANCH_CONTACT.email} and we'll sort it out.`;
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, redirect: "follow" });
  const text = await res.text();
  let json: any;
  try { json = JSON.parse(text); } catch { throw new Error("Backend returned a non-JSON response"); }
  if (!res.ok || json.ok === false) throw new Error(json.error || `Backend error ${res.status}`);
  return json as T;
}

/** `season` comes back once the backend knows about seasons — it
    decides fall vs. winter from what's actually left. */
export async function submitOrder(payload: OrderPayload): Promise<{ ok: true; code: string; season?: SeasonId; depositUrl?: string; status?: "pending-deposit" | "reserved"; depositAmount?: number; promo?: { applied: boolean; charity?: string; reason?: string } }> {
  return call(BACKEND_URL, { method: "POST", body: JSON.stringify({ action: "order", ...payload }) });
}

/** Has the deposit landed? The script asks Stripe, and if so flips the
    order to reserved and sends the confirmation. Safe to call repeatedly. */
export async function checkDeposit(code: string): Promise<{ ok: true; paid: boolean; order: Order | null; depositUrl?: string }> {
  return call(`${BACKEND_URL}?action=deposit&code=${encodeURIComponent(code)}`);
}

/** What the customer's own tracking page is allowed to know about the
    animal behind their order — their numbers only, never the roster. */
export interface PublicPricing {
  hangingWeight: number;
  rate: number;
  readyDate?: string;
  steerId?: string;
  killDate?: string;
}

export async function fetchOrder(code: string): Promise<Order | null> {
  const r = await call<{ ok: boolean; order: Order | null }>(
    `${BACKEND_URL}?action=order&code=${encodeURIComponent(code)}`,
  );
  return r.order;
}

/** The order plus its steer's weight and rate, once it has been
    weighed. `pricing` is absent on a backend that predates this. */
export async function fetchTracking(code: string): Promise<{ order: Order | null; pricing?: PublicPricing }> {
  const r = await call<{ ok: boolean; order: Order | null; pricing?: PublicPricing }>(
    `${BACKEND_URL}?action=order&code=${encodeURIComponent(code)}`,
  );
  return { order: r.order, pricing: r.pricing };
}

export async function fetchOrders(adminKey: string): Promise<Order[]> {
  const r = await call<{ ok: boolean; orders: Order[] }>(
    `${BACKEND_URL}?action=list&key=${encodeURIComponent(adminKey)}`,
  );
  return r.orders;
}

/** Everything the Ranch Office shows. `steers` and `settings` are
    absent until the Apps Script is updated to the steer-tracking version. */
export interface Office {
  orders: Order[];
  steers?: Steer[];
  settings?: SeasonSettings;
  promos?: Promo[];        // absent until the script has promo codes
}

/** A charity promo code as the office sees it: uses are the orders
    placed with it, counted by the script from the Orders sheet. */
export interface Promo {
  code: string;
  charity: string;
  limit: number;
  active: boolean;
  createdAt?: string;
  notes?: string;
  used: number;
  orders: string[];
}

export async function fetchOffice(adminKey: string): Promise<Office> {
  const r = await call<{ ok: boolean } & Office>(
    `${BACKEND_URL}?action=list&key=${encodeURIComponent(adminKey)}`,
  );
  return { orders: r.orders, steers: r.steers, settings: r.settings, promos: r.promos };
}

const admin = (adminKey: string, body: Record<string, unknown>) =>
  call<{ ok: true }>(BACKEND_URL, { method: "POST", body: JSON.stringify({ key: adminKey, ...body }) });

export const pushSteer = (adminKey: string, steer: Steer, originalId?: string) =>
  admin(adminKey, { action: "steer", steer, originalId });

/** Add a promo code, or change its charity, limit, notes or on/off.
    Codes are never deleted — a used one is switched off. */
export const savePromo = (adminKey: string, promo: Pick<Promo, "code" | "charity" | "limit" | "active" | "notes">) =>
  admin(adminKey, { action: "promo-save", promo });

export const removeSteer = (adminKey: string, id: string) =>
  admin(adminKey, { action: "steer-delete", id });

/** Link an order to a steer and/or move it between seasons. */
export const pushAssignment = (adminKey: string, code: string, patch: { steer?: string; season?: SeasonId }) =>
  admin(adminKey, { action: "assign", code, ...patch });

/** Fix a customer's contact details on one or more orders — the sheet's
    columns and the saved order the emails read from, together. */
export interface Contact { name: string; email: string; phone: string; address: string }
export const pushContact = (adminKey: string, codes: string[], contact: Contact) =>
  admin(adminKey, { action: "contact", codes, ...contact });

export const pushSettings = (adminKey: string, settings: SeasonSettings) =>
  admin(adminKey, { action: "settings", ...settings });

/** Email one customer their final invoice: the filled cut sheet (built
    here, attached there), a Stripe link for the exact balance, and the
    confirm button. The backend recomputes the money from the sheet —
    the browser never dictates what to bill. */
export const sendInvoice = (adminKey: string, code: string, pdfBase64: string) =>
  call<{ ok: true; payUrl?: string; warning?: string }>(BACKEND_URL, {
    method: "POST", body: JSON.stringify({ key: adminKey, action: "invoice", code, pdf: pdfBase64 }),
  });

/** Is the Stripe key in Script Properties usable? Never returns the key. */
export const checkStripe = (adminKey: string) =>
  call<{ ok: true; keyType: string; livemode: boolean; ach: "on" | "off" | "unknown" }>(BACKEND_URL, {
    method: "POST", body: JSON.stringify({ key: adminKey, action: "stripe-check" }),
  });

/** "Your beef is ready": the pickup window, the butcher's address and
    hours, the paid invoice attached; the order moves to Ready. Each code
    answers for itself. `paidOutside` = Josh says the balance was paid
    some other way — the script still asks Stripe first. */
export interface PickupResult { code: string; ok: boolean; error?: string; unpaid?: boolean }
export const sendPickupReady = (adminKey: string, codes: string[], paidOutside = false) =>
  call<{ ok: true; results: PickupResult[] }>(BACKEND_URL, {
    method: "POST", body: JSON.stringify({ key: adminKey, action: "pickup-ready", codes, paidOutside }),
  });

/* ---------------- what Stripe shows (Ranch Office, read-only) ---------------- */

export type StripePaymentStatus =
  | "succeeded" | "pending" | "failed" | "refunded" | "partially-refunded" | "reversed" | "disputed" | "uncaptured";

export interface StripePayment {
  id: string;                 // ch_…
  paymentIntent: string;      // pi_… — what the Stripe dashboard links to
  amount: number;
  refunded: number;
  currency: string;
  status: StripePaymentStatus;
  failure: string;
  method: { type: string; brand?: string; last4?: string; wallet?: string };
  email: string;
  name: string;
  created: string;            // ISO
  fee: number | null;
  net: number | null;
  order: string;              // the order it was tied to, "" when none
  orderName: string;
  matchedBy: "code" | "link" | "email" | "";
  kind: "deposit" | "balance" | "other";
}

export interface StripePayout {
  id: string;
  amount: number;
  currency: string;
  status: "paid" | "pending" | "in_transit" | "canceled" | "failed";
  arrival: string;
  created: string;
  type: string;
  method: string;
  destination: { bank: string; last4: string };
  failure: string;
}

export interface StripeActivity {
  livemode: boolean;
  balance: { available: number; pending: number };
  payments: StripePayment[];
  payouts: StripePayout[];
}

/** One row per money movement in Stripe's ledger — payment, refund,
    fee, payout to the bank — tied to its order and the payout it rode. */
export interface LedgerRow {
  id: string;                 // txn_…
  type: string;               // Stripe's balance-transaction type: charge, refund, payout, stripe_fee…
  category: string;           // Stripe's reporting category
  status: "available" | "pending";
  created: string;
  availableOn: string;
  description: string;
  amount: number;             // gross; negative for refunds and payouts
  fee: number;
  net: number;
  currency: string;
  sourceId: string;           // ch_ / re_ / po_ …
  paymentIntent: string;
  order: string;
  customer: string;
  email: string;
  kind: StripePayment["kind"] | "";
  method: StripePayment["method"] | null;
  refundOf: string;
  refundReason: string;
  payout: string;             // the payout that carried it to the bank (or the payout itself)
  payoutArrival: string;
  payoutStatus: string;
  bank: string;               // "FIRST NATIONAL BANK OF OMAHA •••• 1897"
}

export const fetchStripeLedger = (adminKey: string) =>
  call<{ ok: true; livemode: boolean; rows: LedgerRow[] }>(BACKEND_URL, {
    method: "POST", body: JSON.stringify({ key: adminKey, action: "stripe-ledger" }),
  });

export const fetchStripeActivity = (adminKey: string) =>
  call<{ ok: true } & StripeActivity>(BACKEND_URL, {
    method: "POST", body: JSON.stringify({ key: adminKey, action: "stripe-activity" }),
  });

/* ---------------- group invites ----------------
   The ranch sends them — email, and a text when the script has Twilio —
   so the organizer just types addresses and numbers. */
export interface Invite { name?: string; email?: string; phone?: string }
export interface InviteResult { email?: string; phone?: string; emailed: boolean; texted: boolean; note?: string }
export const sendInvites = (code: string, email: string, invites: Invite[]) =>
  call<{ ok: true; results: InviteResult[]; smsConfigured: boolean }>(BACKEND_URL, {
    method: "POST", body: JSON.stringify({ action: "invite", code, email, invites }),
  });

/* ---------------- customer confirmation (token-gated, public) ---------------- */

export interface ConfirmView {
  order: Order;
  pricing?: PublicPricing;
  payUrl?: string;       // bank (ACH), at the balance
  cardUrl?: string;      // card, balance + fee
  cardAmount?: number;
  cardFeePct?: number;
  butcherPhone: string;
  paid: boolean;
}

/** What the "looks good & I've paid" page is allowed to see — only
    with the token that was in the customer's own email. */
export async function fetchConfirm(code: string, token: string): Promise<ConfirmView> {
  const r = await call<{ ok: boolean } & ConfirmView>(
    `${BACKEND_URL}?action=confirm&code=${encodeURIComponent(code)}&t=${encodeURIComponent(token)}`,
  );
  return { order: r.order, pricing: r.pricing, payUrl: r.payUrl, cardUrl: r.cardUrl, cardAmount: r.cardAmount, cardFeePct: r.cardFeePct, butcherPhone: r.butcherPhone, paid: !!r.paid };
}

export const submitConfirm = (code: string, token: string, name: string, pdfBase64: string) =>
  call<{ ok: true; paid: boolean; pending: boolean; sentToButcher: boolean }>(BACKEND_URL, {
    method: "POST", body: JSON.stringify({ action: "sign", code, t: token, name, pdf: pdfBase64 }),
  });

/** Public: how much of the current season is spoken for. Null when
    the backend predates steer tracking. */
export async function fetchAvailability(): Promise<{ capacity: number; reserved: number } | null> {
  const r = await call<{ ok: boolean; capacity?: number; reserved?: number }>(`${BACKEND_URL}?action=availability`);
  return typeof r.capacity === "number" && typeof r.reserved === "number"
    ? { capacity: r.capacity, reserved: r.reserved }
    : null;
}

export async function pushStatus(adminKey: string, code: string, status: string): Promise<void> {
  await call(BACKEND_URL, { method: "POST", body: JSON.stringify({ action: "status", key: adminKey, code, status }) });
}

/* "bad" only when the backend itself rejects the key. Apps Script
   sometimes answers with an HTML error page or stalls, so anything
   else gets one retry before it's reported as "unreachable". */
export async function checkAdminKey(adminKey: string): Promise<"ok" | "bad" | "unreachable"> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await fetchOrders(adminKey);
      return "ok";
    } catch (e) {
      if ((e as Error).message === "bad key") return "bad";
    }
  }
  return "unreachable";
}
