# Charity promo codes: $300 off, taken as a free deposit

Date: 2026-12-08 · Status: ready for Max's approval

## Why

Thunderbolt Ranch wants to support charity fundraisers. A charity gets a promo
code to give its supporters (an auction prize, a raffle, a fundraiser night).
Someone ordering with the code pays no deposit up front, and the $300 comes off
what they pay overall. The ranch absorbs the $300, in effect donating it.

## Goals

- A **Promo code** box on the order form, entered before the deposit step.
- A valid code: the order pays **$0 up front**, is **reserved immediately**
  (no Stripe step), and the final invoice **credits $300** exactly as if a
  $300 deposit had been paid. Net: the customer pays $300 less.
- Each code has a **charity name** and a **use limit** set when it's created
  (1 for an auction prize, 25 for an event). A used-up or switched-off code
  stops working.
- Max or Josh create, edit and switch off codes in a new **Promo codes** tab in
  the Ranch Office. No code change or Apps Script redeploy per fundraiser.
- Every order records the code it used; the Ranch Office shows it, so each
  charity's orders can be counted.

## Non-goals (for now)

- A price-discount code (per-lb, % or flat off the beef). Max parked it; don't
  build hooks for it beyond what falls out naturally.
- Codes that cover a $600 group deposit.
- Stripe promotion codes / coupons.

## Anti-goals (would be a failure even if it "works")

- A code the browser can fake: the **Apps Script decides** whether a code is
  valid and what the deposit is, never the page (same rule as deposit kinds
  today, Code.gs `action === "order"`).
- More free-deposit orders than a code's limit allows (each one takes a steer
  spot with no money behind it).
- Promo credits showing up as Stripe money: the Stripe deposit check, the
  "$X in deposits" total and the accountant export must not count them as
  received cash or flag them as missing deposits.
- The two price calculations drifting apart (`finalPrice()` in
  `src/lib/estimate.ts` vs `priceFor_()` in `apps-script/Code.gs`).

## How it works today (relevant parts)

- Order form `src/pages/Order.tsx` computes a deposit kind for display; the
  Apps Script recomputes it from what the sheet can see: `single` $300,
  `group` $600 (organizer covers friends), `covered` $0 (friend of a $600
  organizer). `covered` + organizer paid → row written as `reserved`, the
  customer gets `confirmCustomer_` directly, no Stripe link.
- Only non-`pending-deposit` orders count toward the season's capacity.
- The invoice credits the deposit through `depositCredit_(o)` /
  `depositCredit(o)`: the deposit amount, only when "Deposit paid at" (col AF)
  is filled.
- Orders sheet columns are listed in `HEADERS`; `sheet_()` adds new headings
  when the sheet has fewer columns than `HEADERS`. Last column today is 38
  ("Clearing emailed at").
- Back-office POST actions are gated by `isAdmin_(body.key)` in `doPost_`.

## Approaches considered

- **A. Ranch Office Promo codes tab, stored on a new "Promos" sheet tab** —
  chosen. Most work, but matches how steers and capacity are managed, no
  redeploys per fundraiser, no hand-typed spreadsheet cells.
- B. "Promos" sheet tab edited by hand in Google Sheets. Quicker; risks a typo
  silently killing a code, and means editing the live orders spreadsheet.
- Ruled out: codes hard-coded in Code.gs (redeploy per fundraiser); Stripe
  promotion codes (entered on Stripe's page, after our form; a $0 checkout may
  not produce the charge `syncPayments` lands deposits from).

## Design

### Storage
- New sheet tab **"Promos"** in the orders spreadsheet, created on first use
  like `steerSheet_()`: Code · Charity · Use limit · Active · Created at ·
  Notes. Codes stored upper-case; matching is trimmed and case-insensitive.
- New Orders column 39 **"Promo code"** (appended to `HEADERS`; constant
  `COL_PROMO`).
- **Uses are counted from the Orders sheet** (rows whose Promo code matches),
  not a stored counter, so the number can't drift. There is no cancelled
  status today, so every order placed with a code counts; a use comes back
  only if the row is deleted or the limit is raised.
- **No per-person limit (Max's decision).** The same email can use a code on
  as many orders as the code's limit allows; the use limit is the only guard.
  Don't add a per-customer check. Auction-prize codes should be created with
  a limit of 1.

### Placing an order with a code
- Order form: an optional **Promo code** field beside "Friend's code", with a
  `data-flow="promo-code"` marker. On blur/apply it calls a new public GET
  `action=promo&code=X`, which returns `{ ok, valid, charity }` (never the
  limit or other codes). Valid → the summary shows "Deposit today $0 —
  covered by <Charity>" and the button reads "Reserve — deposit covered by
  <Charity>". Invalid/used up → a plain message, and the order can still go
  through with a normal $300 deposit.
- The code applies only when the order would otherwise pay its **own $300**:
  "Just me", a whole share, an organizer choosing "$300 each", or a friend
  joining a $300-each group. With the $600 group-deposit option selected, the
  form says the code can't cover a group deposit (switch to "$300 each" or
  clear the code). A friend already `covered` by an organizer's $600 doesn't
  need it; the form says so.
- Apps Script `action === "order"`: re-validates the code (exists, active,
  uses < limit) **inside a `LockService` script lock** together with the row
  append, so two people can't both take the last use. Valid and kind would be
  `single` → kind **`promo`**, deposit amount 300, status **`reserved`**,
  "Deposit paid at" left **empty** (no money arrived), Promo code column set,
  no Stripe link made. Invalid → falls back to a normal `single` order and
  the response says the code wasn't applied, so the page can tell them before
  sending them to Stripe.
- Emails: the reserved path (`notifyRanch_` + `confirmCustomer_`), worded
  "Your $300 deposit is covered by <Charity>'s promo code — nothing to pay
  now." The ranch notification names the code and charity.

### Money
- `depositCredit_(o)` / `depositCredit(o)` return **300 for `promo` orders**
  (no "Deposit paid at" required), otherwise unchanged. Everything downstream
  (invoice, Track page, ticket, CSVs) already flows from these.
- Invoice / ticket / Track label the line "Deposit — covered by <Charity>
  (code <CODE>)" instead of "paid".
- `bun run parity` gains a promo case; `bun run payments` gains the promo
  confirmation email.

### Ranch Office
- New **Promo codes** tab: list (code, charity, used / limit, active,
  orders using it), an add form (code, charity, limit, notes), edit limit /
  charity, switch on/off. A used code can't be deleted, only switched off.
  Admin POST actions `promo-list` and `promo-save` behind `isAdmin_`.
- Roster: a chip "promo <CODE> · <Charity>" on those orders.
- Not money received: the "$X in deposits" total excludes promo credits
  (show "$Y covered by promo codes" beside it); `StripePanel`'s deposit check
  and the roster's "no deposit on file" chip skip `promo` orders the same way
  they skip `covered`.

### Demo mode
- The demo backend (no `VITE_BACKEND_URL`) accepts one demo code,
  `DEMO-CHARITY` ("Demo Charity", unlimited), so previews and the order check
  can exercise the path without the real sheet.

## Constraints

- Max's lane end to end (Code.gs, estimate.ts, api.ts, store.ts, Order.tsx
  logic, Ranch Office). Elizabeth's next round rebases onto it; Order.tsx's
  new field must keep its `data-flow` marker.
- **Deploy the backend first** (Claude's call): Max pastes Code.gs and deploys
  a new version (same deployment) *before* the site is pushed. The old site
  never sends a code, so the new script is safe under it; the reverse order
  would let a customer enter a code the old script ignores and get sent to
  Stripe. The Promos tab and column 39 appear on first use.
- Verify in the browser (demo mode) and with `bun run parity`,
  `bun run payments`, `bun run build`, `bun run order-check`.
  `order-check` runs against its own fake backend
  (`scripts/handoff/order-check.ts`), so it gets a promo scenario there;
  `DEMO-CHARITY` is for previews. Until this merges, checking `main` against
  a branch reports that scenario as BLOCKED (main has no promo field).

## Out of scope: a code forgotten at checkout (Claude's call)

If someone with a valid code pays the $300 anyway, Josh refunds the deposit
in Stripe by hand and notes the code on the order. The invoice still credits
$300 (Deposit paid at is filled), so the money is right; the charity's count
misses that order. A Ranch Office "apply code to an existing order" action
can come later if this happens often.

## Left to the builder

- Exact copy and placement of the field and messages (match the page's tone).
- Promo code format rules (letters, digits, dashes; length cap).
- How the GET validation is debounced; whether the code also rides in the URL
  (`/order?promo=CODE`) so a charity can share a link — nice to have, do it
  if cheap.
- Customers/Invoices CSV: add a Promo code column.
