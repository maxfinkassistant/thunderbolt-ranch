# Weekly Traffic Email Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Google Analytics on the live storefront, and a Monday email to Max, Josh and Elizabeth with last week's traffic and orders.

**Architecture:** A small `src/lib/analytics.ts` loads GA4 only on the live host and sends a page view per route change. The Apps Script gains a weekly report: it reads GA4 through the AnalyticsData advanced service and the Orders sheet, and mails one summary from a Monday time trigger; GA failing never stops the email.

**Tech Stack:** Vite + React + TS (bun), Google Apps Script (V8, AnalyticsData v1beta advanced service), harness `scripts/payments.ts`.

**Spec:** `docs/superpowers/specs/2026-12-08-weekly-traffic-email-design.md`

## Global Constraints

- Branch `weekly-traffic` from `main`; commits as Max Fink with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- GA loads only when the host is `thunderboltbeef.com` or `www.thunderboltbeef.com`, never on paths starting `/customers`, and never while `GA_MEASUREMENT_ID` is `""`.
- Weekly window: the previous Monday 00:00 – Sunday 23:59 **America/Denver**, compared with the week before; trigger Monday 7 am.
- Recipients and property ID come only from Script Properties `REPORT_EMAILS` and `GA4_PROPERTY_ID` — no personal addresses in the repo (it's public).
- GA error / missing property → the email still goes out with the orders section and one line saying why traffic is missing.
- Business Profile visits = sessions with campaign `business-profile` (from the tagged link `?utm_source=google&utm_medium=organic&utm_campaign=business-profile`).

## Review Focus

1. A brand-new property with zero rows → zeros in the email, no crash (Task 2 test "empty GA week").
2. First week, nothing the week before → "first week", never "+Infinity%" (Task 2 test "no previous week").
3. Trigger firing at Monday 00:30 Denver still reports the previous Mon–Sun (Task 2 test "window at the start of Monday").
4. GA throws (permission, quota) → email still sent, orders intact (Task 2 test "GA down").
5. Ranch Office / preview / localhost never tracked (Task 1 tests on `shouldTrack`).

---

### Task 1: Tracking on the site + Privacy page

**Files:**
- Create: `src/lib/analytics.ts`, `src/pages/Privacy.tsx`, `scripts/analytics.test.ts`
- Modify: `src/main.tsx` (Root + `/privacy` route), `src/components/Layout.tsx` (footer link), `CLAUDE.md` (add `src/lib/analytics.ts` to Max's lane)

**Interfaces:**
- Produces: `export const GA_MEASUREMENT_ID = ""` (Max supplies the `G-…` later); `shouldTrack(host: string, pathname: string, id?: string): boolean`; `trackPage(pathname: string, title: string): void` (no-op unless `shouldTrack(location.hostname, pathname)`; injects `gtag.js` once with `send_page_view: false`, then sends `page_view` with `page_location = origin + pathname + location.search`, `page_path = pathname`).

- [ ] **Step 1: Write failing tests** `scripts/analytics.test.ts`:
  `shouldTrack("thunderboltbeef.com", "/pricing", "G-X") === true`; `("www.thunderboltbeef.com", "/", "G-X") === true`; `("localhost", "/", "G-X") === false`; `("claude.ai", "/", "G-X") === false`; `("thunderboltbeef.com", "/customers", "G-X") === false`; `("thunderboltbeef.com", "/customers/ticket/TR-1", "G-X") === false`; `("thunderboltbeef.com", "/", "") === false`.
- [ ] **Step 2: Run** `bun test scripts/analytics.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** `analytics.ts`; in `Root` a `useEffect` on `useLocation().pathname` calls `trackPage`. Privacy page (plain, site styles): the site counts visits with Google Analytics (pages viewed, rough location, how people found us); no ads, nothing sold; orders go to the ranch and Stripe only; questions → thunderboltbeef@gmail.com. Footer link "Privacy" beside Ranch Office.
- [ ] **Step 4: Run** `bun test scripts/analytics.test.ts` → PASS; `bun run build` passes; `bun run order-check main HEAD` → existing scenarios PASS (no payload change).
- [ ] **Step 5: Browser check (dev):** no request to `googletagmanager.com` on localhost (read_network_requests); `/privacy` renders; footer link present.
- [ ] **Step 6: Commit** `Analytics: GA4 on the live site only, Privacy page`.

### Task 2: Weekly report in the Apps Script

**Files:**
- Modify: `apps-script/Code.gs` (new "weekly report" section + header doc lines), `apps-script/appsscript.json`
- Test: `scripts/payments.ts` (section `// W. weekly report`)

**Interfaces:**
- Produces (Code.gs): `weekWindow_(now: Date) → { start, end, prevStart, prevEnd }` (yyyy-MM-dd, Denver); `gaWeek_(propertyId: string, w) → { users, views, prevUsers, prevViews, sources: {label, users}[], pages: {path, views}[], orderPageUsers, businessProfileUsers }`; `ordersWeek_(w) → { placed, deposits, promos: {code, count}[], reserved, capacity }` (placed = Created in window; deposits = "Deposit paid at" in window; promos = kind `promo` placed in window; reserved/capacity from `availability_()`); `weeklyReport_(now: Date): { to, subject, sent: boolean }`; `sendWeeklyReport()` (trigger entry, calls `weeklyReport_(new Date())`); `installWeeklyReport()` (removes existing `sendWeeklyReport` triggers, adds `onWeekDay(MONDAY).atHour(7)`).
- appsscript.json: add scope `https://www.googleapis.com/auth/analytics.readonly`; `dependencies.enabledAdvancedServices: [{ userSymbol: "AnalyticsData", serviceId: "analyticsdata", version: "v1beta" }]`.
- Email: subject `Thunderbolt Beef · week of Dec 7–13`; sections VISITORS / CAME FROM / TOP PAGES / ORDERS as in the spec sketch; plain text + simple HTML; one `MailApp.sendEmail` to the comma list. `REPORT_EMAILS` empty → send to `RANCH_INBOX` with a first line "Set REPORT_EMAILS…".

- [ ] **Step 1: Write failing checks** in `payments.ts` (fake `AnalyticsData.Properties.runReport(req, "properties/123")` answering by requested dimension; fake `ScriptApp.WeekDay` + trigger builder recording calls; props `GA4_PROPERTY_ID: "123"`, `REPORT_EMAILS: "a@x.com, b@x.com"`):
  - "window": `weekWindow_(new Date("2026-12-14T15:00:00Z"))` → `{start:"2026-12-07", end:"2026-12-13", prevStart:"2026-11-30", prevEnd:"2026-12-06"}`.
  - "window at the start of Monday": `new Date("2026-12-14T07:30:00Z")` (00:30 Denver) → same window.
  - "report sent": `weeklyReport_(…)` → one email to `a@x.com, b@x.com`, subject contains `Dec 7–13`, body has the fake users/views, `+38%` for 412 vs 298, the Business Profile count, top page `Pricing`, and orders placed/deposits/promo code from fixture rows dated in the window (rows outside the window not counted).
  - "no previous week": prevUsers 0 → body says `first week`, not `Infinity`.
  - "empty GA week": runReport returns `{}` → `0 people`, no throw.
  - "GA down": runReport throws → email still sent, body has the orders section and `Google Analytics couldn't be read`.
  - "GA not connected": no `GA4_PROPERTY_ID` → email sent with `Analytics isn't connected yet`.
  - "install": `installWeeklyReport()` twice → exactly one trigger, Monday 7.
- [ ] **Step 2: Run** `bun run payments` → the W checks FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `bun run payments` → `0 failures`; `bun run parity` → 0 mismatches; `bun run payments -- <scratch>` writes `weekly-report.html` to eyeball.
- [ ] **Step 5: Commit** `Weekly traffic + orders email from the order script`.

### Task 3: Setup guide + ship prep

- [ ] **Step 1:** `docs/SETUP-TODAY.md` section "Website analytics + weekly email": create GA4 property (thunderboltbeef@gmail.com, web stream `https://thunderboltbeef.com`), copy Measurement ID + property ID to Claude; Business Profile website link = the tagged URL; after push paste Code.gs + appsscript.json, New version, approve Analytics, set `GA4_PROPERTY_ID` and `REPORT_EMAILS`, run `installWeeklyReport`; optional "Run sendWeeklyReport now" to see one. Commit.
- [ ] **Step 2:** Whole-suite run: parity, payments, build, `bun test scripts/analytics.test.ts`, `bun run order-check main HEAD`. Fresh whole-branch review.
- [ ] **Step 3:** When Max sends the Measurement ID: set `GA_MEASUREMENT_ID`, build, commit; merge/push only on his "push it" (script deployed first or after — order doesn't matter here: old script ignores nothing new, new site only adds GA).
