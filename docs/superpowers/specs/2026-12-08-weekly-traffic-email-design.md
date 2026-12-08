# Weekly traffic email (Google Analytics + orders)

Date: 2026-12-08 · Status: draft for Max's approval

## Why

Max, Josh and Elizabeth want to see each week how many people visit
thunderboltbeef.com, where they come from (including the new Google Business
Profile), and whether visits turn into orders. The site has no analytics today.

## Approaches

- **A. Google Analytics (GA4) on the site + our own weekly email from the Apps
  Script** — chosen by Max. Free; one email with traffic *and* orders; nobody
  needs an Analytics login.
- B. GA4's built-in scheduled email — no build, but generic PDF, every recipient
  needs GA access, no order numbers, expires after 12 months.
- Dropped: Plausible ($9/mo, outside Google); a home-made visit counter (Max wants
  real analytics).

## What gets built

**Tracking (site, Max's lane: new `src/lib/analytics.ts`, called from `main.tsx`)**
- GA4 loads only on `thunderboltbeef.com` — never in dev, demo, previews or the
  order-check builds — and never on the Ranch Office (`/customers…`).
- A page view is sent on every route change with the real page path (the live
  site uses `/#/pricing`-style links; GA should see `/pricing`).
- Measurement ID (`G-…`) is a constant in `analytics.ts`, not an env var.
- A short **Privacy** note (footer link → small page): the site uses Google
  Analytics to count visits; no ads, nothing sold. Google's terms require
  telling visitors. (Claude's call; Elizabeth can restyle it later.)

**Google Business Profile**
- Now: Max sets the profile's website link to
  `https://thunderboltbeef.com/?utm_source=google&utm_medium=organic&utm_campaign=business-profile`,
  so GA counts those visits as "Google Business Profile".
- Later (not in this build): the profile's own searches / calls / directions via
  Google's Performance API. Apply once the profile is 60+ days verified (≈ early
  Feb 2027); Google reviews in ≤14 days. Then add a section to the email.

**Weekly email (Apps Script, `apps-script/Code.gs`)**
- Every **Monday ~7 am Mountain**, covering the previous Monday–Sunday, compared
  with the week before. Sent by a time trigger installed once with
  `installWeeklyReport()`.
- Recipients from Script Property `REPORT_EMAILS` (comma-separated): Max, Josh
  and Elizabeth. Addresses live only in that property, never in this public repo.
- GA numbers via the **AnalyticsData** advanced service (declared in
  `appsscript.json`, which also adds the Analytics read-only permission); GA4
  property ID from Script Property `GA4_PROPERTY_ID`.
- If GA isn't set up or fails, the email still goes out with the order section
  and a one-line note — it never silently stops.

What it looks like:

```
Thunderbolt Beef · week of Dec 7–13

VISITORS        412 people · 1,036 page views   (last week 298 · +38%)
CAME FROM       Google search 180 · Instagram 96 · Business Profile 41
                · typed it in / texted link 70 · other 25
TOP PAGES       Home 380 · Pricing 160 · How it works 120 · Order 95
ORDERS          95 reached the order page → 6 orders → 5 deposits paid
                1 with a promo code (WELD-FOOD-BANK)
                Winter 2027: 4.25 of 20 steers reserved
```

## Max's setup (Claude walks him through it; account creation is his)

1. Create a GA4 property for thunderboltbeef.com under the Google account the
   Apps Script runs as (assumed thunderboltbeef@gmail.com), and send Claude the
   Measurement ID (`G-…`) and property ID.
2. Set the Business Profile's website link to the tagged URL above.
3. After the push: paste Code.gs **and** appsscript.json, New version, approve the
   new Analytics permission, set the two Script Properties, run
   `installWeeklyReport` once.

## Checks

- `bun run payments` gains a weekly-report section (fake AnalyticsData + fake
  sheet): right week window, numbers, recipients, and the GA-down fallback.
- Build; browser check that GA does **not** load on localhost/previews and the
  page path mapping is right (unit test on the path helper).

## Left to the builder

Exact email wording and HTML; how "where they came from" groups GA's channels;
whether to include a 1-line Ranch Office link for Josh.
