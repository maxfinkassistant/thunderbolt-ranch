/* Payments check: runs apps-script/Code.gs against a fake sheet, fake Stripe
   and a captured outbox — deposits and balances land once, receipts go out
   once, the pickup email is gated. Run with `bun run payments` after any
   change to the payment or pickup code. `bun run payments -- out/` also
   writes the customer emails and the paid invoice as HTML to look at. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const outDir = process.argv[2];
const code = readFileSync(new URL("../apps-script/Code.gs", import.meta.url), "utf8");

/* ---------- fake sheet ---------- */
type Grid = any[][];
function makeSheet(name: string, grid: Grid) {
  const sh: any = {
    name, grid,
    maxCols: 0,           // 0 = no limit; set it to act like a real sheet that's only so wide
    getMaxColumns: () => sh.maxCols || 1000,
    insertColumnsAfter: (_after: number, n: number) => { if (sh.maxCols) sh.maxCols += n; },
    getLastRow: () => grid.length,
    getLastColumn: () => Math.max(...grid.map((r) => r.length)),
    appendRow: (r: any[]) => { grid.push([...r]); },
    deleteRow: (i: number) => { grid.splice(i - 1, 1); },
    setFrozenRows: () => {},
    getRange: (a: any, b?: number, c = 1, d = 1) => {
      if (typeof a === "string") return { setNumberFormat: () => ({}), setFontWeight: () => ({}) };
      const r0 = a - 1, c0 = (b as number) - 1;
      if (sh.maxCols && c0 + d > sh.maxCols) throw new Error("The coordinates of the range are outside the dimensions of the sheet.");
      const rng: any = {
        getValues: () => Array.from({ length: c }, (_, i) => Array.from({ length: d }, (_, j) => grid[r0 + i]?.[c0 + j] ?? "")),
        getValue: () => grid[r0]?.[c0] ?? "",
        setValue: (v: any) => { while (grid.length <= r0) grid.push([]); grid[r0][c0] = v; return rng; },
        setValues: (vs: any[][]) => { vs.forEach((row, i) => row.forEach((v, j) => { while (grid.length <= r0 + i) grid.push([]); grid[r0 + i][c0 + j] = v; })); return rng; },
        setNumberFormat: () => rng, setFontWeight: () => rng,
      };
      return rng;
    },
  };
  return sh;
}

/* ---------- fake Stripe ---------- */
const sessions: Record<string, any[]> = {};   // payment link id -> checkout sessions
/* the ledger fixture: a deposit, its refund, a second deposit, Stripe's
   fees, and the payout that swept them to the bank */
const ledger = {
  charges: [
    { id: "ch_dep", payment_intent: "pi_dep", amount: 30000, amount_refunded: 0, currency: "usd", status: "succeeded", captured: true, refunded: false, created: 1791500000,
      billing_details: { email: "dana@example.com", name: "Dana Dep" }, payment_method_details: { type: "card", card: { brand: "visa", last4: "4242" } },
      balance_transaction: { fee: 900, net: 29100 } },
    { id: "ch_dup", payment_intent: "pi_dup", amount: 25000, amount_refunded: 25000, currency: "usd", status: "succeeded", captured: true, refunded: true, created: 1791500600,
      billing_details: { email: "bo@example.com", name: "Bo Bal" }, payment_method_details: { type: "link" }, balance_transaction: { fee: 755, net: 24245 } },
  ],
  sessionsAll: [{ payment_intent: "pi_dep", client_reference_id: "TR-DEP001", payment_link: "plink_dep1", customer_details: { email: "dana@example.com" } }],
  payouts: [{ id: "po_1", amount: 29100, currency: "usd", status: "paid", arrival_date: 1791590400, created: 1791550000, type: "bank_account", method: "standard",
    destination: { object: "bank_account", bank_name: "FIRST NATIONAL BANK OF OMAHA", last4: "1897" } }],
  txns: [
    { id: "txn_dep", type: "charge", reporting_category: "charge", status: "available", created: 1791500000, available_on: 1791540000, amount: 30000, fee: 900, net: 29100, currency: "usd", description: "Deposit", source: { id: "ch_dep", object: "charge" } },
    { id: "txn_dup", type: "charge", reporting_category: "charge", status: "available", created: 1791500600, available_on: 1791540000, amount: 25000, fee: 755, net: 24245, currency: "usd", description: "Deposit", source: { id: "ch_dup", object: "charge" } },
    { id: "txn_ref", type: "refund", reporting_category: "refund", status: "available", created: 1791520000, available_on: 1791520000, amount: -25000, fee: 0, net: -25000, currency: "usd", description: "REFUND FOR CHARGE", source: { id: "re_1", object: "refund", charge: "ch_dup", reason: "duplicate" } },
    { id: "txn_po", type: "payout", reporting_category: "payout", status: "available", created: 1791550000, available_on: 1791550000, amount: -29100, fee: 0, net: -29100, currency: "usd", description: "STRIPE PAYOUT", source: { id: "po_1", object: "payout" } },
    { id: "txn_new", type: "charge", reporting_category: "charge", status: "pending", created: 1791600000, available_on: 1791700000, amount: 30000, fee: 900, net: 29100, currency: "usd", description: "Not paid out yet", source: { id: "ch_none", object: "charge" } },
  ],
  sweptBy: { po_1: ["txn_dep", "txn_dup", "txn_ref", "txn_po"] } as Record<string, string[]>,
};
let stripeCalls = 0;
const UrlFetchApp: any = {
  fetch: (url: string) => {
    stripeCalls++;
    const u = new URL(url);
    let body: any = {};
    const list = (data: any[]) => ({ data, has_more: false });
    if (u.pathname.endsWith("/checkout/sessions")) {
      const link = u.searchParams.get("payment_link");
      body = link ? list(sessions[link] || []) : list(ledger.sessionsAll);
    } else if (u.pathname.endsWith("/charges")) body = list(ledger.charges);
    else if (u.pathname.endsWith("/payouts")) body = list(ledger.payouts);
    else if (u.pathname.endsWith("/balance")) body = { livemode: true, available: [{ currency: "usd", amount: 0 }], pending: [{ currency: "usd", amount: 29100 }] };
    else if (u.pathname.endsWith("/balance_transactions")) {
      const po = u.searchParams.get("payout");
      body = list(po ? ledger.txns.filter((t) => (ledger.sweptBy[po] || []).includes(t.id)) : ledger.txns);
    }
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify(body) };
  },
};
const card = (amount: number, brand = "visa", last4 = "4242", t = 1791600000) => ({
  payment_status: "paid", status: "complete", amount_total: amount * 100, created: t,
  payment_intent: { id: "pi_x", latest_charge: { created: t, receipt_url: "https://pay.stripe.com/receipts/x", payment_method_details: { type: "card", card: { brand, last4 } } } },
});
const achPending = (amount: number) => ({ payment_status: "unpaid", status: "complete", amount_total: amount * 100, created: 1791600000, payment_intent: { id: "pi_y", latest_charge: null } });

/* ---------- outbox + services ---------- */
const outbox: any[] = [];
const blobs: any[] = [];
const fmt = (d: Date, _tz: string, f: string) => {
  const p = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", ...o }).format(d);
  if (f === "yyyy-MM-dd") return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver" }).format(d);
  if (f === "MMMM d, yyyy") return p({ month: "long", day: "numeric", year: "numeric" });
  if (f === "EEEE, MMMM d") return p({ weekday: "long", month: "long", day: "numeric" });
  if (f === "MMMM d, yyyy 'at' h:mm a") return p({ month: "long", day: "numeric", year: "numeric" }) + " at " + p({ hour: "numeric", minute: "2-digit" });
  throw new Error("fmt " + f);
};
const blob = (data: any, mime: string, name: string): any => {
  const b: any = { data, mime, name, getAs: (m: string) => { const x = blob(data, m, name); blobs.push(x); return x; }, setName: (n: string) => { b.name = n; return b; } };
  return b;
};
const props: Record<string, string> = { SHEET_ID: "x", STRIPE_SECRET_KEY: "sk_test_x", ADMIN_KEY: "k" };
let lockHeld = false;
/* fake Google Analytics: answers runReport by the dimension asked for */
let gaMode: "ok" | "empty" | "throw" = "ok";
let gaPrevUsers = 298;
const gaRows = (pairs: [string, ...number[]][]) => ({ rows: pairs.map(([d, ...m]) => ({ dimensionValues: [{ value: d }], metricValues: m.map((v) => ({ value: String(v) })) })) });
const AnalyticsData = { Properties: { runReport: (req: any, prop: string) => {
  if (gaMode === "throw") throw new Error("User does not have sufficient permissions for this property.");
  if (gaMode === "empty" || prop !== "properties/123") return {};
  const dim = req.dimensions?.[0]?.name;
  if (!dim) return gaRows(req.dateRanges.map((r: any) => (r.name === "prev" ? [r.name, gaPrevUsers, 700] : [r.name, 412, 1036])) as any);
  if (dim === "sessionDefaultChannelGroup") return gaRows([["Organic Search", 180], ["Organic Social", 96], ["Direct", 70], ["Referral", 25]]);
  if (dim === "pagePath") return gaRows([["/", 380, 300], ["/pricing", 160, 120], ["/how-it-works", 120, 90], ["/order", 110, 95], ["/customers", 40, 2]]);
  if (dim === "sessionCampaignName") return gaRows([["(not set)", 371], ["business-profile", 41]]);
  return {};
} } };
/* fake triggers */
const triggers: any[] = [];
const ScriptApp = {
  WeekDay: { MONDAY: "MONDAY" },
  getProjectTriggers: () => triggers.map((t) => ({ getHandlerFunction: () => t.fn, t })),
  deleteTrigger: (h: any) => { const i = triggers.indexOf(h.t); if (i >= 0) triggers.splice(i, 1); },
  newTrigger: (fn: string) => {
    const t: any = { fn };
    const b: any = { timeBased: () => b, onWeekDay: (d: string) => ((t.day = d), b), atHour: (h: number) => ((t.hour = h), b), everyMinutes: (m: number) => ((t.every = m), b), create: () => (triggers.push(t), t) };
    return b;
  },
};
const lockEvents: string[] = [];
const env = {
  SpreadsheetApp: { openById: () => book, flush: () => { lockEvents.push("flush"); } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: () => {}, setProperties: () => {} }) },
  MailApp: { sendEmail: (m: any) => { outbox.push(m); } },
  UrlFetchApp,
  LockService: { getScriptLock: () => ({ waitLock: () => { if (lockHeld) throw new Error("re-entrant lock"); lockHeld = true; }, releaseLock: () => { lockHeld = false; lockEvents.push("release"); } }) },
  Utilities: { formatDate: fmt, newBlob: blob, base64Decode: (s: string) => s },
  Session: { getScriptTimeZone: () => "America/Denver" },
  ContentService: { createTextOutput: (t: string) => ({ text: t, setMimeType() { return this; } }), MimeType: { JSON: "json" } },
  ScriptApp,
  AnalyticsData,
  Logger: { log: () => {} },
};

const gs = new Function(...Object.keys(env), code + "\n;return { doGet, doPost, syncPayments, HEADERS, STEER_HEADERS, orderFromRow_, priceFor_, paidLines_, weekWindow_, weeklyReport_, installWeeklyReport };")(...Object.values(env)) as any;
const H: string[] = gs.HEADERS;
const col = (name: string) => { const i = H.indexOf(name); if (i < 0) throw new Error("no col " + name); return i; };

function orderRow(o: Record<string, any>) {
  const r = new Array(H.length).fill("");
  const json = { code: o.Code, name: o.Name, email: o.Email, phone: "555", share: o.Share, season: o.Season, cutSheet: {} };
  for (const [k, v] of Object.entries(o)) r[col(k)] = v;
  r[col("Order JSON")] = JSON.stringify(json);
  return r;
}
const ordersGrid: Grid = [H.slice()];
const steersGrid: Grid = [gs.STEER_HEADERS.slice()];
const sheets: Record<string, any> = { Orders: makeSheet("Orders", ordersGrid), Steers: makeSheet("Steers", steersGrid) };
const book = { getSheetByName: (n: string) => sheets[n] ?? null, insertSheet: (n: string) => (sheets[n] = makeSheet(n, [])) };

/* ---------- fixtures ---------- */
steersGrid.push(["S1", "winter-2027", 1000, "2027-01-08", "", "2026-12-20", "", ""]);                      // no pickup window yet
steersGrid.push(["S2", "fall-2026", 800, "", "", "", "2026-10-17", "2026-10-24"]);                        // window set
const base = { Created: new Date("2026-10-08T16:00:00Z"), Phone: "555", Address: "x", Summary: "cuts", Notes: "" };
ordersGrid.push(orderRow({ ...base, Code: "TR-DEP001", Status: "pending-deposit", Name: "Dana Dep", Email: "dana@example.com", Share: "quarter", Total: 1550, Deposit: 300, Balance: 1250, Season: "winter-2027", "Deposit link id": "plink_dep1", "Deposit link URL": "https://buy.stripe.com/d", "Deposit kind": "single", "Deposit amount": 300 }));
ordersGrid.push(orderRow({ ...base, Code: "TR-BAL001", Status: "processing", Name: "Bo Bal", Email: "bo@example.com", Share: "quarter", Total: 1350, Deposit: 250, Balance: 1100, Season: "fall-2026", Steer: "S2", "Invoiced at": "2026-10-09T15:00:00Z", "Pay link id": "plink_ach1", "Card link id": "plink_card1", "Confirm token": "TOKENTOKENTOKEN12345", "Deposit paid at": new Date("2026-10-04T15:25:00Z") }));
ordersGrid.push(orderRow({ ...base, Code: "TR-ACH001", Status: "processing", Name: "Ash Ach", Email: "ash@example.com", Share: "half", Total: 2700, Deposit: 250, Balance: 2450, Season: "fall-2026", Steer: "S2", "Invoiced at": "2026-10-09T15:00:00Z", "Pay link id": "plink_ach2", "Card link id": "plink_card2", "Confirm token": "TOKENTOKENTOKEN22222", "Deposit paid at": new Date("2026-10-04T16:00:00Z") }));
ordersGrid.push(orderRow({ ...base, Code: "TR-SIGN01", Status: "processing", Name: "Sig Ner", Email: "sig@example.com", Share: "quarter", Total: 1350, Deposit: 250, Balance: 1100, Season: "fall-2026", Steer: "S2", "Invoiced at": "2026-10-09T15:00:00Z", "Pay link id": "plink_ach3", "Card link id": "plink_card3", "Confirm token": "TOKENTOKENTOKEN33333", "Deposit paid at": new Date("2026-10-04T17:00:00Z") }));
ordersGrid.push(orderRow({ ...base, Code: "TR-FALL01", Status: "processing", Name: "Fay Fall", Email: "fay@example.com", Share: "quarter", Total: 1350, Deposit: 250, Balance: 1100, Season: "fall-2026", Steer: "S1" }));
ordersGrid.push(orderRow({ ...base, Code: "TR-CASH01", Status: "processing", Name: "Cass Cash", Email: "cass@example.com", Share: "quarter", Total: 1350, Deposit: 250, Balance: 1100, Season: "fall-2026", Steer: "S2", "Deposit paid at": new Date("2026-10-05T17:00:00Z") }));

sessions.plink_dep1 = [card(300, "mastercard", "8090")];
sessions.plink_card1 = [card(Math.round(1150 * 1.03))];
sessions.plink_ach2 = [achPending(2450)];

/* ---------- checks ---------- */
let bad = 0;
const ok = (cond: any, msg: string) => { if (!cond) { bad++; console.log("FAIL", msg); } else console.log("ok  ", msg); };
const cell = (codeId: string, name: string) => ordersGrid.find((r) => r[0] === codeId)![col(name)];
const mails = (to: string, re?: RegExp) => outbox.filter((m) => m.to === to && (!re || re.test(m.subject)));
const post = (b: any) => JSON.parse(gs.doPost({ postData: { contents: JSON.stringify(b) } }).text);
const get = (q: any) => JSON.parse(gs.doGet({ parameter: q }).text);

// A. deposit lands once, whoever asks
let r = get({ action: "deposit", code: "TR-DEP001" });
ok(r.paid === true, "deposit action sees the paid deposit");
get({ action: "deposit", code: "TR-DEP001" });
gs.syncPayments();
ok(cell("TR-DEP001", "Status") === "reserved", "order flips to reserved");
ok(!!cell("TR-DEP001", "Deposit paid at"), "deposit paid at recorded");
ok(mails("dana@example.com").length === 1, "exactly one email to the depositor (" + mails("dana@example.com").length + ")");
ok(/^Deposit received/.test(mails("dana@example.com")[0]?.subject), "subject says deposit received: " + mails("dana@example.com")[0]?.subject);
ok(/Mastercard •••• 8090/.test(mails("dana@example.com")[0]?.body), "receipt names the card");
ok(/\$300/.test(mails("dana@example.com")[0]?.body), "receipt names the amount");

// B. balance found by the timer: once, with the paid invoice attached, ranch told
gs.syncPayments(); gs.syncPayments();
const bo = mails("bo@example.com");
ok(bo.length === 1, "exactly one receipt to the balance payer (" + bo.length + ")");
ok(/^Payment received/.test(bo[0]?.subject), "subject: " + bo[0]?.subject);
ok(bo[0]?.attachments?.[0]?.mime === "application/pdf", "paid invoice PDF attached");
ok(/paid/.test(bo[0]?.attachments?.[0]?.name), "attachment named as paid: " + bo[0]?.attachments?.[0]?.name);
ok(/sign off/i.test(bo[0]?.body), "unsigned customer is asked to sign");
ok(String(cell("TR-BAL001", "Paid with")).startsWith("Visa •••• 4242"), "paid-with recorded: " + cell("TR-BAL001", "Paid with"));
ok(outbox.filter((m) => /Balance paid — TR-BAL001/.test(m.subject)).length === 1, "ranch told once");

// C. ACH still clearing: pending, nobody emailed
ok(cell("TR-ACH001", "Payment state") === "pending", "ACH marked pending");
ok(mails("ash@example.com").length === 1 && /^Bank payment received/.test(mails("ash@example.com")[0].subject), "one clearing notice while ACH clears: " + mails("ash@example.com")[0]?.subject);
ok(/nothing more to pay/.test(mails("ash@example.com")[0]?.body) && /four business days/.test(mails("ash@example.com")[0]?.body), "clearing notice says no need to pay again, and how long");
gs.syncPayments(); gs.syncPayments();
ok(mails("ash@example.com").length === 1, "clearing notice not repeated by the timer");
ok(!!cell("TR-ACH001", "Clearing emailed at"), "clearing notice dated on the sheet");
sessions.plink_ach2 = [{ ...achPending(2450), payment_status: "paid", payment_intent: { id: "pi_y", latest_charge: { created: 1791700000, receipt_url: "", payment_method_details: { type: "us_bank_account", us_bank_account: { bank_name: "CHASE", last4: "6789" } } } } }];
gs.syncPayments();
const ashPaid = mails("ash@example.com", /^Payment received/);
ok(mails("ash@example.com").length === 2 && ashPaid.length === 1 && /CHASE •••• 6789/.test(ashPaid[0].body), "paid-in-full receipt once ACH clears, names the bank");

// D. sign while paid (they paid, came back, signed before the timer looked)
// receipt yes, 💵 ranch email no (the signed-sheet email covers it), butcher gets it
sessions.plink_card3 = [card(Math.round(1150 * 1.03), "amex", "1009")];
const before = outbox.length;
r = post({ action: "sign", code: "TR-SIGN01", t: "TOKENTOKENTOKEN33333", name: "Sig Ner", pdf: "JVBERi0=" });
ok(r.ok && r.paid && r.sentToButcher, "sign: paid and sent to butcher");
const after = outbox.slice(before);
ok(after.filter((m) => m.to === "sig@example.com").length === 1, "sign: one receipt to customer");
ok(!/sign off/i.test(after.find((m) => m.to === "sig@example.com")?.body || ""), "sign: receipt doesn't ask them to sign again");
ok(after.filter((m) => /Balance paid/.test(m.subject)).length === 0, "sign: no duplicate ranch payment email");
gs.syncPayments();
ok(mails("sig@example.com").length === 1, "timer doesn't re-send after sign");

// E. fall order with no links: the timer leaves it alone
ok(mails("fay@example.com").length === 0, "fall order without links untouched");

// F. ready for pickup gates
r = post({ key: "k", action: "pickup-ready", codes: ["TR-FALL01"] });
ok(!r.results[0].ok && /pickup window/.test(r.results[0].error), "no window → refused: " + r.results[0].error);
r = post({ key: "k", action: "pickup-ready", codes: ["TR-CASH01"] });
ok(!r.results[0].ok && r.results[0].unpaid, "unpaid, no override → refused: " + r.results[0].error);
r = post({ key: "k", action: "pickup-ready", codes: ["TR-CASH01"], paidOutside: true });
ok(r.results[0].ok, "unpaid with override → sent");
ok(cell("TR-CASH01", "Payment state") === "outside" && !!cell("TR-CASH01", "Paid at"), "override marks paid outside Stripe");
r = post({ key: "k", action: "pickup-ready", codes: ["TR-BAL001", "TR-SIGN01"] });
ok(r.results.every((x: any) => x.ok), "paid orders on the steer → sent");
const ready = outbox.filter((m) => /ready for pickup/.test(m.subject));
ok(ready.length === 3, "three pickup emails (" + ready.length + ")");
ok(ready.every((m) => m.attachments?.[0]?.mime === "application/pdf"), "each carries the invoice PDF");
ok(ready.every((m) => /443 4th Street/.test(m.body) && /970-356-2333/.test(m.body) && /closed 11–noon/.test(m.body)), "address, phone, hours in every pickup email");
ok(/Saturday, October 17 – Saturday, October 24, 2026/.test(ready[0].body), "window has weekdays: " + (ready[0].body.match(/PICK UP: .*/) || [""])[0]);
ok(cell("TR-BAL001", "Status") === "ready" && !!cell("TR-BAL001", "Ready emailed at"), "order moves to ready, dated");
r = post({ key: "x", action: "pickup-ready", codes: ["TR-BAL001"] });
ok(r.ok === false && r.error === "bad key", "admin key required");

// G. the accountant's ledger: every movement, tied to customer, order and payout
r = post({ key: "k", action: "stripe-ledger" });
const L = (id: string) => r.rows.find((x: any) => x.id === id);
ok(r.ok && r.rows.length === 5, "ledger has every transaction (" + (r.rows && r.rows.length) + ")");
ok(L("txn_dep")?.order === "TR-DEP001" && L("txn_dep")?.customer === "Dana Dep", "payment tied to its order and customer");
ok(L("txn_dep")?.payout === "po_1" && /OMAHA •••• 1897/.test(L("txn_dep")?.bank), "payment shows the payout and bank it went to: " + L("txn_dep")?.bank);
ok(L("txn_dep")?.fee === 9 && L("txn_dep")?.net === 291, "fee and net in dollars");
ok(L("txn_ref")?.refundOf === "ch_dup" && L("txn_ref")?.refundReason === "duplicate" && L("txn_ref")?.email === "bo@example.com", "refund tied to the charge it reversed and its customer");
ok(L("txn_ref")?.amount === -250, "refund is negative");
ok(L("txn_po")?.payout === "po_1" && /FIRST NATIONAL BANK OF OMAHA/.test(L("txn_po")?.bank) && L("txn_po")?.payoutStatus === "paid", "payout row names the bank");
ok(L("txn_new")?.payout === "" && L("txn_new")?.status === "pending", "not-yet-paid-out money has no payout");
r = post({ key: "x", action: "stripe-ledger" });
ok(r.ok === false && r.error === "bad key", "ledger needs the admin key");

// H. contact edits: the sheet's columns and the saved order, together; nobody else touched
ordersGrid.push(orderRow({ ...base, Code: "TR-SHARE1", Status: "processing", Name: "Josh Ranch", Email: "josh@example.com", Phone: "4025550000", Share: "quarter", Total: 1350, Deposit: 250, Balance: 1100, Season: "fall-2026" }));
ordersGrid.push(orderRow({ ...base, Code: "TR-SHARE2", Status: "processing", Name: "Con Friend", Email: "josh@example.com", Phone: "4025550000", Share: "quarter", Total: 1350, Deposit: 250, Balance: 1100, Season: "fall-2026" }));
r = post({ key: "k", action: "contact", codes: ["TR-SHARE2"], name: "Connor Friend", email: "connor@example.com", phone: "1 775 846 0889", address: "1 Elm St" });
ok(r.ok && r.updated === 1, "contact edit saved: " + JSON.stringify(r));
ok(cell("TR-SHARE2", "Name") === "Connor Friend" && cell("TR-SHARE2", "Email") === "connor@example.com" && cell("TR-SHARE2", "Phone") === "1 775 846 0889" && cell("TR-SHARE2", "Address") === "1 Elm St", "sheet columns updated");
const saved = JSON.parse(cell("TR-SHARE2", "Order JSON"));
ok(saved.name === "Connor Friend" && saved.email === "connor@example.com" && saved.phone === "1 775 846 0889" && saved.address === "1 Elm St" && saved.share === "quarter", "saved order updated, rest of it kept");
ok(cell("TR-SHARE1", "Email") === "josh@example.com" && JSON.parse(cell("TR-SHARE1", "Order JSON")).name === "Josh Ranch", "the other order under the old email untouched");
const before2 = outbox.length;
sessions.plink_ach9 = [card(1000)];
ordersGrid.find((x) => x[0] === "TR-SHARE2")![col("Pay link id")] = "plink_ach9";
gs.syncPayments();
ok(outbox.slice(before2).some((m) => m.to === "connor@example.com") && !outbox.slice(before2).some((m) => m.to === "josh@example.com"), "next email goes to the new address");
r = post({ key: "k", action: "contact", codes: ["TR-SHARE1"], name: "", email: "josh@example.com", phone: "", address: "" });
ok(r.ok === false && /name/.test(r.error), "empty name refused");
r = post({ key: "k", action: "contact", codes: ["TR-SHARE1"], name: "Josh", email: "not-an-email", phone: "", address: "" });
ok(r.ok === false && /email/.test(r.error), "bad email refused");
r = post({ key: "k", action: "contact", codes: ["TR-NOPE"], name: "X", email: "x@example.com", phone: "", address: "" });
ok(r.ok === false && /not found/.test(r.error), "unknown order refused");
r = post({ key: "x", action: "contact", codes: ["TR-SHARE1"], name: "X", email: "x@example.com" });
ok(r.ok === false && r.error === "bad key", "contact edit needs the admin key");

// P. charity promo codes: saved from the Ranch Office, checked by the order form
const savePromo = (promo: any, key = "k") => post({ key, action: "promo-save", promo });
r = savePromo({ code: "charity-run", charity: "Weld Food Bank", limit: 2, active: true });
ok(r.ok, "promo saved: " + JSON.stringify(r));
ok(sheets.Promos?.grid.some((x: any[]) => x[0] === "CHARITY-RUN"), "Promos tab made, code stored upper-case");
r = get({ action: "promo", code: " charity-run " });
ok(r.ok && r.valid === true && r.charity === "Weld Food Bank", "code matches trimmed, any case: " + JSON.stringify(r));
ok(!("limit" in r) && !("used" in r) && !("promos" in r), "public check shows no limit, uses or other codes");
r = get({ action: "promo", code: "NOPE-NOPE" });
ok(r.ok && r.valid === false && r.reason === "unknown", "unknown code: " + JSON.stringify(r));
savePromo({ code: "CHARITY-RUN", charity: "Weld Food Bank", limit: 2, active: false });
r = get({ action: "promo", code: "charity-run" });
ok(r.valid === false && r.reason === "off", "switched-off code: " + JSON.stringify(r));
ok(sheets.Promos.grid.filter((x: any[]) => x[0] === "CHARITY-RUN").length === 1, "saving again updates the code, no duplicate row");
savePromo({ code: "CHARITY-RUN", charity: "Weld Food Bank", limit: 2, active: true });
r = savePromo({ code: "no spaces!", charity: "X", limit: 1, active: true });
ok(r.ok === false && /letters, digits and dashes/.test(r.error), "bad code format refused: " + r.error);
r = savePromo({ code: "GOOD-ONE", charity: " ", limit: 1, active: true });
ok(r.ok === false && /charity/.test(r.error), "empty charity refused: " + r.error);
r = savePromo({ code: "GOOD-ONE", charity: "X", limit: 0, active: true });
ok(r.ok === false && /limit/.test(r.error), "limit under 1 refused: " + r.error);
r = savePromo({ code: "GOOD-ONE", charity: "X", limit: 1, active: true }, "x");
ok(r.ok === false && r.error === "bad key", "saving a promo needs the admin key");
r = get({ action: "list", key: "k" });
const listed = (r.promos || []).find((x: any) => x.code === "CHARITY-RUN");
ok(listed && listed.used === 0 && listed.limit === 2 && listed.active === true && listed.charity === "Weld Food Bank" && Array.isArray(listed.orders), "office list shows the code, its limit and uses: " + JSON.stringify(listed));

// P2. ordering with a charity code: reserved at once, no Stripe link, $300 off the bill
props.NOTIFY_EMAILS = "ranch@example.com";
const promoOrder = (code: string, email: string, extra: any = {}) => post({
  action: "order",
  order: { code, name: "Pat Promo", email, phone: "555", address: "1 Elm", share: "quarter", cutSheet: {}, createdAt: "2026-12-08T18:00:00Z" },
  summary: [{ name: "Steaks", detail: "1 inch" }], cost: { total: 1550, deposit: 300, balance: 1250 }, depositLink: "", depositKind: "single", ...extra,
});
r = promoOrder("TR-PRO001", "pat@example.com", { promo: " charity-run" });
ok(r.ok && r.status === "reserved" && !r.depositUrl && r.promo?.applied === true && r.promo?.charity === "Weld Food Bank", "promo order reserved, no Stripe link: " + JSON.stringify(r));
ok(cell("TR-PRO001", "Status") === "reserved" && cell("TR-PRO001", "Deposit kind") === "promo" && cell("TR-PRO001", "Deposit amount") === 300
  && cell("TR-PRO001", "Deposit paid at") === "" && cell("TR-PRO001", "Promo code") === "CHARITY-RUN" && cell("TR-PRO001", "Deposit") === 0 && cell("TR-PRO001", "Balance") === 1250,
  "promo row: kind promo, $300 credit, nothing paid, code recorded");
ok(JSON.parse(cell("TR-PRO001", "Order JSON")).promoCharity === "Weld Food Bank", "the order keeps the charity's name");
ok(mails("pat@example.com").some((m) => /covered by Weld Food Bank/.test(m.body)) && !mails("pat@example.com").some((m) => /PAY YOUR/.test(m.body)), "customer told the charity covers the deposit, no pay link");
ok(outbox.some((m) => m.to === "ranch@example.com" && /CHARITY-RUN/.test(m.body) && /Weld Food Bank/.test(m.body)), "ranch email names the code and the charity");
r = promoOrder("TR-PRO002", "pat@example.com", { promo: "CHARITY-RUN" });
ok(r.promo?.applied === true, "same email uses the code again: no per-person limit");
ok(get({ action: "list", key: "k" }).promos.find((x: any) => x.code === "CHARITY-RUN")?.used === 2, "office list counts both uses");
r = promoOrder("TR-PRO003", "lee@example.com", { promo: "charity-run" });
ok(r.status === "pending-deposit" && !!r.depositUrl && r.promo?.applied === false && r.promo?.reason === "used up"
  && cell("TR-PRO003", "Deposit kind") === "single" && !cell("TR-PRO003", "Promo code"), "used-up code: a normal $300 order with a Stripe link: " + JSON.stringify(r));
r = promoOrder("TR-PRO004", "nope@example.com", { promo: "NOPE-NOPE" });
ok(r.status === "pending-deposit" && r.promo?.applied === false && r.promo?.reason === "unknown", "unknown code: a normal $300 order");
savePromo({ code: "FUN-RUN", charity: "Kersey 4-H", limit: 5, active: true });
r = promoOrder("TR-PRO005", "gus@example.com", { promo: "fun-run", depositKind: "group", groupTarget: "half" });
ok(cell("TR-PRO005", "Deposit kind") === "group" && cell("TR-PRO005", "Deposit amount") === 600 && r.promo?.applied === false && r.promo?.reason === "not for this deposit",
  "promo ignored for a $600 group deposit: " + JSON.stringify(r.promo));
r = promoOrder("TR-PRO006", "kim@example.com");
ok(r.status === "pending-deposit" && r.promo === undefined, "no code: today's order, no promo field");
const proRow = ordersGrid.find((x) => x[0] === "TR-PRO001")!;
const proOrder = gs.orderFromRow_(proRow);
const proPrice = gs.priceFor_(proOrder, { hangingWeight: 1000 }, 0.25);
const proLines: string[][] = gs.paidLines_(proOrder, proPrice, proRow);
ok(proPrice.deposit === 300 && proPrice.balance === proPrice.total - 300, "invoice takes $300 off: " + proPrice.total + " → " + proPrice.balance);
ok(proLines.some((l) => l[0] === "Deposit covered by Weld Food Bank (code CHARITY-RUN)" && /300/.test(l[1])), "invoice line names the charity: " + JSON.stringify(proLines));

// P3. fields the script owns are never taken from the browser's order
const pageOrder = (code: string, email: string, order: any, extra: any = {}) => post({
  action: "order",
  order: { code, name: "Pat Page", email, phone: "555", address: "1 Elm", share: "quarter", cutSheet: {}, createdAt: "2026-12-08T18:00:00Z", ...order },
  summary: [], cost: { total: 1550, deposit: 0, balance: 1250 }, depositLink: "", ...extra,
});
/* what Order.tsx really sends when the form showed the code as good but it's since been used up */
r = pageOrder("TR-PRO007", "late@example.com", { promoCode: "CHARITY-RUN", promoCharity: "Weld Food Bank", depositKind: "promo", depositPaidAt: "2026-12-01" }, { promo: "CHARITY-RUN", depositKind: "promo" });
ok(r.promo?.applied === false && r.promo?.reason === "used up" && r.status === "pending-deposit", "used-up code refused for the page's payload: " + JSON.stringify(r.promo));
ok(!cell("TR-PRO007", "Promo code") && !JSON.parse(cell("TR-PRO007", "Order JSON")).promoCode, "a refused code isn't recorded on the order: " + cell("TR-PRO007", "Promo code"));
ok(get({ action: "list", key: "k" }).promos.find((x: any) => x.code === "CHARITY-RUN")?.used === 2, "a refused order doesn't use up the code");
ok(gs.orderFromRow_(ordersGrid.find((x) => x[0] === "TR-PRO007")).depositCredit === 0, "a browser-sent 'deposit paid' date credits nothing");
/* a code smuggled in the order alone, with no promo field */
r = pageOrder("TR-PRO008", "sneak@example.com", { promoCode: "FUN-RUN" });
ok(!cell("TR-PRO008", "Promo code") && get({ action: "list", key: "k" }).promos.find((x: any) => x.code === "FUN-RUN")?.used === 0, "a code in the order data alone counts for nothing");
// P4. a code's use is on the sheet before the lock lets the next order in
lockEvents.length = 0;
r = promoOrder("TR-PRO009", "fay@example.com", { promo: "fun-run" });
const lastRelease = lockEvents.lastIndexOf("release");
ok(r.promo?.applied === true && lastRelease > 0 && lockEvents[lastRelease - 1] === "flush", "sheet flushed before the lock is released: " + lockEvents.join(","));
// P5. an Orders tab only as wide as before the Promo code column still works
sheets.Orders.maxCols = H.length - 1;
r = get({ action: "availability" });
ok(r.ok === true && sheets.Orders.maxCols >= H.length, "a too-narrow Orders tab gets the new column: " + JSON.stringify(r));
sheets.Orders.maxCols = 0;

// W. weekly traffic + orders email (a March 2027 week, clear of the other fixtures)
let w = gs.weekWindow_(new Date("2027-03-15T15:00:00Z"));
ok(JSON.stringify(w) === JSON.stringify({ start: "2027-03-08", end: "2027-03-14", prevStart: "2027-03-01", prevEnd: "2027-03-07" }), "window is last Monday–Sunday: " + JSON.stringify(w));
w = gs.weekWindow_(new Date("2027-03-15T06:30:00Z"));   // 00:30 Monday in Denver (MDT)
ok(w.start === "2027-03-08" && w.end === "2027-03-14", "window at the very start of Monday is still last week: " + JSON.stringify(w));
w = gs.weekWindow_(new Date("2026-12-14T15:00:00Z"));
ok(w.start === "2026-12-07" && w.end === "2026-12-13" && w.prevStart === "2026-11-30", "a December window too: " + JSON.stringify(w));
const spring = { ...base, Season: "spring-2027", Share: "quarter", Total: 1550, Phone: "555" };
ordersGrid.push(orderRow({ ...spring, Code: "TR-WK0001", Status: "reserved", Name: "Wes Week", Email: "wes@example.com", Created: new Date("2027-03-09T17:00:00Z"), "Deposit kind": "promo", "Deposit amount": 300, "Promo code": "SPRING-RUN" }));
ordersGrid.push(orderRow({ ...spring, Code: "TR-WK0002", Status: "reserved", Name: "Dee Week", Email: "dee@example.com", Created: new Date("2027-03-10T16:00:00Z"), "Deposit kind": "single", "Deposit amount": 300, "Deposit paid at": new Date("2027-03-10T17:00:00Z") }));
ordersGrid.push(orderRow({ ...spring, Code: "TR-WK0003", Status: "pending-deposit", Name: "Pen Week", Email: "pen@example.com", Created: new Date("2027-03-14T22:00:00Z") }));   // Sunday evening in Denver
ordersGrid.push(orderRow({ ...spring, Code: "TR-WK0004", Status: "reserved", Name: "Old Week", Email: "old@example.com", Created: new Date("2027-03-01T17:00:00Z"), "Deposit paid at": new Date("2027-03-15T17:00:00Z") }));   // both outside
/* a friend the organizer's $600 covers gets a "Deposit paid at" stamp too, but paid nothing */
ordersGrid.push(orderRow({ ...spring, Code: "TR-WK0005", Status: "reserved", Name: "Cov Week", Email: "cov@example.com", Created: new Date("2026-12-01T17:00:00Z"), "Deposit kind": "covered", "Deposit amount": 0, "Deposit paid at": new Date("2027-03-11T17:00:00Z") }));
props.GA4_PROPERTY_ID = "123"; props.REPORT_EMAILS = "a@x.com,  b@x.com";
const report = (when = "2027-03-15T15:00:00Z") => { const n = outbox.length; const res = gs.weeklyReport_(new Date(when)); return { res, mail: outbox.slice(n) }; };
let wk = report();
let m = wk.mail[0];
ok(wk.mail.length === 1 && m.to === "a@x.com, b@x.com" && wk.res.sent === true, "one email to the report list: " + m?.to);
ok(/Mar 8–14/.test(m?.subject), "subject names the week: " + m?.subject);
ok(/412 people/.test(m?.body) && /1,036 page views/.test(m?.body) && /\+38%/.test(m?.body), "visitors, views and change on last week");
ok(/Business Profile 41/.test(m?.body) && /Search engines 180/.test(m?.body), "where they came from, Business Profile on its own");
ok(/Pricing/.test(m?.body) && !/customers/i.test(m?.body.split("ORDERS")[0]), "top pages, Ranch Office left out");
ok(/95 reached the order page/.test(m?.body), "how many reached the order page");
ok(/3 orders/.test(m?.body) && /1 deposit paid/.test(m?.body) && /SPRING-RUN/.test(m?.body), "orders, deposits and promo codes from the sheet, this week only: " + (m?.body.split("ORDERS")[1] || "").slice(0, 200));
ok(!!m?.htmlBody && /412/.test(m.htmlBody), "an HTML version too");
ok(/Winter 2027: \d+(\.\d+)? of 20 steers reserved/.test(m?.body), "season named with its year");
gaPrevUsers = 0;
m = report().mail[0];
ok(/first week/.test(m?.body) && !/Infinity|NaN/.test(m?.body), "no week before: says first week");
gaPrevUsers = 298; gaMode = "empty";
m = report().mail[0];
ok(/0 people/.test(m?.body) && !/NaN|undefined/.test(m?.body), "a brand-new property with no data: zeros");
gaMode = "throw";
m = report().mail[0];
ok(/Google Analytics couldn't be read/.test(m?.body) && /3 orders/.test(m?.body), "GA down: the email still goes, with the orders");
gaMode = "ok"; delete props.GA4_PROPERTY_ID;
m = report().mail[0];
ok(/Analytics isn't connected yet/.test(m?.body) && /3 orders/.test(m?.body), "GA not set up: says so, orders still there");
props.GA4_PROPERTY_ID = "123"; delete props.REPORT_EMAILS;
m = report().mail[0];
ok(m?.to === "thunderboltbeef@gmail.com" && /REPORT_EMAILS/.test(m?.body), "no list set: goes to the ranch inbox and says how to fix it");
gs.installWeeklyReport(); gs.installWeeklyReport();
const weekly = triggers.filter((t) => t.fn === "sendWeeklyReport");
ok(weekly.length === 1 && weekly[0].day === "MONDAY" && weekly[0].hour === 7, "one Monday 7 am trigger, however often it's installed: " + JSON.stringify(weekly));

console.log(`\n${bad} failures · ${outbox.length} emails · ${stripeCalls} Stripe calls`);

/* write the customer-facing HTML out for a look */
if (!outDir) process.exit(bad ? 1 : 0);
mkdirSync(outDir, { recursive: true });
const M = "<meta charset=\"utf-8\">";
const pick = (re: RegExp, to?: string) => outbox.find((m) => re.test(m.subject) && (!to || m.to === to));
writeFileSync(`${outDir}/deposit-receipt.html`, M + pick(/^Deposit received/).htmlBody);
writeFileSync(`${outDir}/balance-receipt.html`, M + pick(/^Payment received/, "bo@example.com").htmlBody);
writeFileSync(`${outDir}/pickup-email.html`, M + pick(/ready for pickup/, "bo@example.com").htmlBody);
writeFileSync(`${outDir}/invoice-paid.html`, pick(/ready for pickup/, "bo@example.com").attachments[0].data);
writeFileSync(`${outDir}/invoice-outside.html`, pick(/ready for pickup/, "cass@example.com").attachments[0].data);
writeFileSync(`${outDir}/promo-confirmation.html`, M + pick(/is reserved/, "pat@example.com").htmlBody);
writeFileSync(`${outDir}/promo-confirmation.txt`, pick(/is reserved/, "pat@example.com").body);
props.REPORT_EMAILS = "a@x.com"; writeFileSync(`${outDir}/weekly-report.html`, M + (gs.weeklyReport_(new Date("2027-03-15T15:00:00Z")), outbox[outbox.length - 1].htmlBody));
writeFileSync(`${outDir}/weekly-report.txt`, outbox[outbox.length - 1].body);
writeFileSync(`${outDir}/pickup-email.txt`, pick(/ready for pickup/, "bo@example.com").body);
process.exit(bad ? 1 : 0);
