# Charity Promo Codes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A charity promo code on the order form that waives the $300 deposit, reserves the share at once, and takes $300 off the final invoice; codes managed in a new Ranch Office tab.

**Architecture:** The Apps Script owns codes (a new "Promos" sheet tab) and decides every order's deposit; a promo order is a new deposit kind `promo` whose $300 credit flows through the existing `depositCredit` / `depositCredit_` pair, so every invoice, ticket and CSV picks it up. The site only asks the script whether a code is good and shows the result.

**Tech Stack:** Vite + React + TypeScript (bun), Google Apps Script (`apps-script/Code.gs`), harnesses `scripts/parity.ts`, `scripts/payments.ts`, `scripts/handoff/order-check.ts` (Playwright).

**Spec:** `docs/superpowers/specs/2026-12-08-charity-promo-code-design.md`

## Global Constraints

- Work on branch `promo-codes` cut from `main`; commit as Max Fink with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- The Apps Script decides whether a code applies; the browser's claim is never trusted.
- Promo credit = `DEPOSIT` (300). A promo order: deposit kind `promo`, "Deposit amount" 300, status `reserved` at placement, "Deposit paid at" **empty**, no Stripe link.
- A code applies only where the order would otherwise pay its own $300 (kind `single`). Never `group` ($600) or `covered`.
- No per-person limit. The use limit is the only guard; uses are counted from Orders rows, not a stored counter.
- Codes: stored upper-case, matched trimmed + case-insensitive, letters/digits/dashes, 3–24 chars.
- Promo credits are not money received: excluded from the "$X in deposits" total, the Stripe deposit check and the "no deposit on file" chip.
- `finalPrice()` (`src/lib/estimate.ts`) and `priceFor_()` (`Code.gs`) stay in step; `bun run parity` must report 0 mismatches.
- Demo mode (no backend) accepts `DEMO-CHARITY` → charity "Demo Charity", unlimited.
- Customer-facing copy: "Your $300 deposit is covered by <Charity>." / button "Reserve — deposit covered by <Charity>".
- Deploy order: Code.gs pasted + new version deployed **before** the site is pushed.

## Review Focus

1. Two orders racing for a code's last use: exactly one gets `promo`, the other falls back to `single` with a Stripe link (`payments.ts` P-section, sequential calls with limit 1 prove the count; the lock is checked by code review).
2. A valid code typed with the $600 group-deposit option chosen: the script must not waive anything and must not charge $0 (Task 3 test "promo ignored for a group deposit").
3. A code switched off or used up between the form's check and "Reserve": the order still goes through as `single`, and the page sends them to Stripe after saying the code wasn't applied (Task 3 + Task 4).
4. Mixed case / spaces (`" charity-run "`) must match `CHARITY-RUN` (Task 2 test).
5. A promo order on the invoice: credit $300, label names the charity, balance = total − 300 (Task 1 parity + Task 3 receipt check).

---

### Task 1: The money: `promo` deposit kind and its $300 credit

**Files:**
- Modify: `src/lib/store.ts` (Order type), `src/lib/estimate.ts:175-181`, `apps-script/Code.gs:108-116` and `paidLines_` (~1461) and `invoiceCustomer_` (~1654), `src/lib/api.ts` (`OrderPayload.depositKind`)
- Test: `scripts/parity.ts`

**Interfaces:**
- Produces: `Order.depositKind` gains `"promo"`; new optional `Order.promoCode?: string`, `Order.promoCharity?: string`.
- Produces: `depositCredit(o: Pick<Order, "depositPaidAt" | "depositAmount" | "depositKind">): number` → `DEPOSIT` when `depositKind === "promo"`, else unchanged. Same rule in `depositCredit_(o)`.
- Produces: `depositLabel(o): string` (estimate.ts) and `depositLabel_(o)` (Code.gs) → `"Deposit covered by <promoCharity> (code <promoCode>)"` for promo, else today's text (`"Deposit paid"` + date in `paidLines_`, `"Deposit already paid"` elsewhere — keep a `{ paidPrefix }` arg or two call sites; builder's choice as long as non-promo output is byte-identical).

- [ ] **Step 1: Write the failing parity cases** in `scripts/parity.ts`: loop `kind of ["single", "promo"]` alongside `paid`; for `promo` expect `script.deposit === 300` whatever `paid` is, and `site` JSON === `script` JSON. Add a row check: `row[32] = "promo"; row[33] = 300; row[31] = ""` → `orderFromRow_(row).depositCredit === 300`.
- [ ] **Step 2: Run** `bun run parity` → expect mismatches/CREDIT lines for promo.
- [ ] **Step 3: Implement** the type additions, both `depositCredit`s and both `depositLabel`s; use the label in `paidLines_`, `invoiceCustomer_`'s text line, `src/pages/Track.tsx:254-257` and `src/pages/CustomerTicket.tsx:145-146`.
- [ ] **Step 4: Run** `bun run parity` → `… cases, 0 mismatches`; `bun run payments` → `0 failures`; `bun run build` passes.
- [ ] **Step 5: Commit** `Promo deposit kind: $300 credit without a Stripe payment`.

### Task 2: Promo codes in the Apps Script (storage, check, admin)

**Files:**
- Modify: `apps-script/Code.gs` (HEADERS + `COL_PROMO = 39`, `orderFromRow_`, new Promos section, `doGet_`, `doPost_` admin list, `adminPost_`, `list` action)
- Test: `scripts/payments.ts` (new section `// P. promo codes`; add `Promos` to the fake `sheets` only when the script creates it)

**Interfaces:**
- Produces (Code.gs): `PROMO_SHEET = "Promos"`, `PROMO_HEADERS = ["Code", "Charity", "Use limit", "Active", "Created at", "Notes"]`, `promoSheet_()` (create-on-first-use like `steerSheet_()`, column A text format).
- Produces: `normPromo_(s): string` (trim, upper-case); `promos_(): { code, charity, limit, active, createdAt, notes, used, orders: string[] }[]` with `used` counted from Orders col 39.
- Produces: `promoCheck_(code): { valid: boolean, charity?: string, reason?: "unknown" | "off" | "used up" }`.
- Produces: public GET `action=promo&code=X` → `{ ok: true, valid, charity? , reason? }` (no limits, no other codes).
- Produces: admin POST `promo-save` `{ promo: { code, charity, limit, active, notes } }` → creates or updates by code; refuses bad format (`"code: letters, digits and dashes, 3–24"`), empty charity, limit < 1; never deletes. `list` action response gains `promos: promos_()`.
- Produces: `orderFromRow_` sets `o.promoCode` from `r[38]` (charity comes from the order JSON).

- [ ] **Step 1: Write failing checks** in `payments.ts` section P:
  - `post({key:"k", action:"promo-save", promo:{code:"charity-run", charity:"Weld Food Bank", limit:2, active:true}})` → `ok`; Promos sheet exists with code `CHARITY-RUN`.
  - `get({action:"promo", code:" charity-run "})` → `{valid:true, charity:"Weld Food Bank"}`.
  - unknown code → `{valid:false, reason:"unknown"}`; after saving `active:false` → `reason:"off"`; re-activate.
  - `promo-save` with code `"no spaces!"` → `ok:false`; with key `"x"` → `"bad key"`.
  - `get({action:"list", key:"k"}).promos[0]` has `used: 0, limit: 2`.
- [ ] **Step 2: Run** `bun run payments` → the P checks FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** `bun run payments` → `0 failures`; `bun run parity` → 0 mismatches.
- [ ] **Step 5: Commit** `Promo codes: Promos sheet, public check, Ranch Office save`.

### Task 3: Placing an order with a code (Apps Script)

**Files:**
- Modify: `apps-script/Code.gs` `action === "order"` (~466-531), `confirmCustomer_` (~900), `notifyRanch_` (~838)
- Test: `scripts/payments.ts` section P

**Interfaces:**
- Consumes: `promoCheck_`, `normPromo_`, `COL_PROMO` (Task 2); `depositLabel_` (Task 1).
- Produces: order POST accepts `body.promo` (string). Response gains `promo?: { applied: boolean, charity?: string, reason?: "unknown" | "off" | "used up" | "not for this deposit" }`.

Approach: wrap kind decision + `promoCheck_` + `appendRow` in `withLock_` (not re-entrant — call nothing inside that locks). If `body.promo` is set and the computed kind is `single` and the check is valid → kind `promo`, amount 300, `cost.deposit = 0`, `cost.balance = total − 300`, row status `reserved`, col 39 = normalized code, `o.promoCode`/`o.promoCharity` set before `JSON.stringify(o)`, no `makeLink_`. Emails after the lock: `notifyRanch_` + `confirmCustomer_(…, paid=true)` with the covered-by wording. Any other case → today's behavior plus `promo.applied:false` and a reason.

- [ ] **Step 1: Write failing checks** (limit 2 code from Task 2):
  - order A (quarter, single, `promo:"charity-run"`) → `status:"reserved"`, no `depositUrl`, `promo.applied:true`; row: Deposit kind `promo`, Deposit amount 300, Deposit paid at `""`, Promo code `CHARITY-RUN`, Deposit `0`.
  - customer email to A matches `/covered by Weld Food Bank/`; ranch email names `CHARITY-RUN`.
  - order B, same email, same code → also applied (no per-person limit); `list` shows `used: 2`.
  - order C with the code → `status:"pending-deposit"`, has `depositUrl`, `promo:{applied:false, reason:"used up"}`, kind `single`.
  - order D, `depositKind:"group"`, half-target quarter, with a fresh code → kind `group`, amount 600, `promo.reason:"not for this deposit"`.
  - invoice for A on a weighed steer: `paidLines_` row reads `Deposit covered by Weld Food Bank (code CHARITY-RUN)` −$300.
- [ ] **Step 2: Run** `bun run payments` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `bun run payments` → `0 failures`; parity 0.
- [ ] **Step 5: Commit** `Orders with a charity code: reserved, no deposit, $300 off`.

### Task 4: The order form

**Files:**
- Modify: `src/lib/api.ts`, `src/pages/Order.tsx`, `src/pages/Booked.tsx:100-110`, `scripts/handoff/order-scenarios.ts`, `scripts/handoff/order-check.ts` (fake backend)
- Test: `scripts/handoff/order-check.test.ts` (existing suite), new scenario in `order-scenarios.ts`

**Interfaces:**
- Consumes: GET `action=promo`, order response `promo` (Tasks 2–3).
- Produces (api.ts): `checkPromo(code: string): Promise<{ valid: boolean; charity?: string; reason?: string }>`; `OrderPayload.promo?: string`; `submitOrder` result type gains `promo?`.
- Produces: `Scenario.expect.depositKind` accepts `"promo"`; scenario `solo-quarter-promo` (start `#/order?promo=TEST-CHARITY`, steps as `solo-quarter`) expecting `{ depositKind: "promo", deposit: 0, lands: "#/order/confirmed/<CODE>" }`. Fake backend: `action=promo` → valid for `TEST-CHARITY` (charity "Test Charity"); order POST with `promo` → `{status:"reserved", promo:{applied:true}}`.

UI: optional "Promo code" input under "Friend's code" with `data-flow="promo-code"`, prefilled from `?promo=`; checked on blur (and on load if prefilled) via `checkPromo`, or locally for `DEMO-CHARITY` when `!backendConfigured()`. While valid and the computed kind is `single`: `depositKind` shows `promo`, `depositAmount` 0, "Deposit today" sub-line "Covered by <Charity>.", button "Reserve — deposit covered by <Charity>", note under it "No payment now — <Charity> covers your $300 deposit; it comes off your total." With the $600 option on: plain note "A charity code can't cover a group deposit — choose $300 each, or clear the code." Invalid: "That code isn't valid or has been used up — you can still reserve with the $300 deposit." Joining a friend whose $600 covers them: "Your organizer's group deposit already covers you — no code needed." (code ignored). Payload sends `promo` (normalized) and `depositKind`. If the response says `promo.applied:false` but the form had shown it valid (switched off / used up in between), don't auto-redirect: show "Your code couldn't be applied (<reason>). Your order is saved — pay the $300 deposit to hold your share." with a button `data-flow="continue-deposit"` to the `depositUrl`. Booked: promo orders read "Your deposit is covered by <Charity>." and the "Now" line "<Charity> covers your deposit for your <share>." Demo mode: `createOrder` with `depositKind: "promo"`, `promoCode`, `promoCharity`, status `reserved`.

- [ ] **Step 1: Add the scenario + fake-backend replies**, then run `bun run order-check main HEAD` → expect `solo-quarter-promo` BLOCKED on missing hook `promo-code` (and the same scenario BLOCKED on `main`, which is expected).
- [ ] **Step 2: Implement** api.ts, Order.tsx, Booked.tsx.
- [ ] **Step 3: Run** `bun run order-check HEAD HEAD` → all scenarios PASS incl. `solo-quarter-promo`; `bun test scripts/handoff` passes; `bun run build` passes.
- [ ] **Step 4: Browser check (demo):** `preview_start christensen-ranch`, open `/order?promo=DEMO-CHARITY`, quarter → button reads "Reserve — deposit covered by Demo Charity", reserve lands on the confirmed page with the covered wording; with `/order?promo=NOPE` the invalid message shows and the $300 path is unchanged; desktop + phone screenshots.
- [ ] **Step 5: Commit** `Order form: charity promo code`.

### Task 5: Ranch Office

**Files:**
- Create: `src/components/PromoPanel.tsx`
- Modify: `src/lib/api.ts` (`Office.promos`, `savePromo`), `src/pages/Customers.tsx` (tab, roster chip, totals, CSVs, no-deposit chip), `src/components/StripePanel.tsx:134`

**Interfaces:**
- Consumes: `list` → `promos`; POST `promo-save` (Task 2).
- Produces: `interface Promo { code: string; charity: string; limit: number; active: boolean; createdAt?: string; notes?: string; used: number; orders: string[] }`; `Office.promos?: Promo[]`; `savePromo(adminKey: string, p: Omit<Promo, "used" | "orders" | "createdAt">): Promise<void>`.

UI: tab `"promos"` labelled "Promo codes" (live only; in demo mode show it with the one read-only `DEMO-CHARITY` row). Table: Code · Charity · Used / limit · Active toggle · Orders (codes, linking to the ticket). Add form: code, charity, limit (default 1), notes → `savePromo`, refresh. Edit limit/charity inline. No delete. Roster: chip `promo CODE · Charity` on promo orders. Totals: deposits total excludes promo orders; add `· {money(n)} covered by promo codes` when n > 0. `StripePanel` `due` and the roster "no deposit on file" chip skip `depositKind === "promo"` like `covered`. Customers/Invoices CSV: add a "Promo code" column at the end.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Run** `bun run build`; `bun test scripts/handoff`.
- [ ] **Step 3: Browser check (demo):** `/customers` → Promo codes tab shows `DEMO-CHARITY`; place a demo promo order, roster shows the chip and the deposits total doesn't count it; screenshot.
- [ ] **Step 4: Commit** `Ranch Office: Promo codes tab`.

### Task 6: Ship

- [ ] **Step 1:** `bun run parity`, `bun run payments`, `bun run build`, `bun test scripts/handoff`, `bun run order-check main promo-codes` — all pass except `solo-quarter-promo` BLOCKED on `main` (expected; report it).
- [ ] **Step 2:** Update `docs/SETUP-TODAY.md` with a short "Charity promo codes" section (create in Ranch Office → Promo codes; share `thunderboltbeef.com/#/order?promo=CODE`; auction prizes limit 1; forgotten code = refund in Stripe). Commit.
- [ ] **Step 3:** Hand Max the deploy order: `pbcopy < apps-script/Code.gs` → paste → New version **first**; then, on his "push it", merge `promo-codes` into `main` (`--no-ff`), `bun run build`, `git push origin main`, `gh run watch`, confirm `curl -s https://thunderboltbeef.com/ | grep -c promo-code` > 0, and `?action=promo&code=NOPE` on the live script returns `valid:false`.
