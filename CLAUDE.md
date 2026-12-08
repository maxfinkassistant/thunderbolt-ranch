# Thunderbolt Ranch website

The beef-share storefront for Thunderbolt Ranch (thunderboltbeef.com). Built with Vite,
React and TypeScript. GitHub Pages deploys every push to `main`. Orders and payments run
through a Google Apps Script backend (`apps-script/Code.gs`) and Stripe. Two people work
on it with Claude:

- **Elizabeth (design and marketing)** works on the `design` branch on her own Mac and
  sends each round to Max and Josh for review. She never pushes.
- **Max** reviews each round and is the only one who ships to the live site.

## Designer mode: the current branch is `design`

### At the start of every session

1. Run `git status`. If there's uncommitted work, commit it first ("WIP: …").
2. Run `git fetch origin && git rebase origin/main`, so you're designing on the latest
   live site. If there's a conflict, resolve it with her (the design intent is hers),
   then check the result in the preview before going on.
3. Start the preview: `preview_start` with the server name `christensen-ranch`
   (port 5176).

### What she can change

The storefront's look, words and page layout:
- the pages (`src/pages/Landing.tsx`, `src/pages/HowItWorks.tsx`);
- components such as `Layout`, `SteerMap`, `SteerTracker` and `Cow`;
- styles;
- marketing copy in `src/data/config.ts`;
- the `index.html` meta tags;
- images in `public/`.

### Order and checkout pages: look only

`src/pages/Order.tsx`, `src/pages/Booked.tsx`, `src/pages/Confirm.tsx`,
`src/pages/Track.tsx`, `src/components/GroupPanel.tsx`, `src/components/CutDialog.tsx`

Change how these look, never what they do. That means no changes to:
- state, handlers or effects;
- deposit math;
- the order that gets sent, or any API call.

Keep every `data-flow` attribute on the element that does the same job. Max's order
check fills in the order form by those markers, so a missing one blocks the round.

### Max's lane: don't edit

`apps-script/`, `src/lib/estimate.ts`, `src/lib/store.ts`, `src/lib/api.ts`, `src/lib/analytics.ts`,
`src/lib/cutsheetPdf.ts`, `scripts/`, `.github/`, `package.json`, `bun.lock`,
`vite.config.ts`, `tsconfig.json`, `CLAUDE.md`, `.claude/`, `docs/design-handoff/`,
`.env`, `.env.production`, `.env.development`, and the Ranch Office:
`src/pages/Customers.tsx`, `src/pages/CustomerTicket.tsx`,
`src/components/StripePanel.tsx`.

Never create an `.env` file or set `VITE_BACKEND_URL` or `VITE_STRIPE_PAYMENT_LINK`.
Her preview runs on demo data on purpose. Pointing it at the real backend would place
real orders and email real customers. In `src/components/Layout.tsx`, keep the
`PREVIEW_LABEL` banner line: it's what marks every preview as "not the live site".

In `src/data/config.ts`, the prices, rates, deposits, seasons, capacity and weights are
his too: any number that drives what a customer pays. If a design needs one of these
changed, put it under "Requests for Max" in the round's notes instead.

### Styles

`src/styles/global.css` is shared with the Ranch Office (Josh's back office at
`/customers`). Restyle with storefront selectors. Don't change shared base rules (body,
buttons, tables, forms) in a way that would change the Ranch Office. If you have to, say
so in the notes.

### Photos

1. **Originals.** They come from the shared Drive folder `Thunderbolt Website/Photos/`
   (find it with `ls -d ~/Library/CloudStorage/GoogleDrive-*/"My Drive/Thunderbolt Website"`),
   or from her Dropbox through the Dropbox connector. Copy any Dropbox original into Drive
   `Photos/` first, so Max has every original.
2. **Web versions.** Put these in `public/photos/` with lowercase-hyphen names
   (`herd-at-sunset.jpg`):
   - `sips -g pixelWidth -g pixelHeight "<original>"`: check the size first.
   - `sips -s format jpeg -s formatOptions 80 "<original>" --out public/photos/<name>.jpg`,
     adding `-Z 2400` only when the long edge is over 2400 px. `-Z` also enlarges smaller
     photos, which only makes the file bigger.
   - `exiftool -gps:all= -overwrite_original public/photos/<name>.jpg`

   The last command strips location data, because the site is public. Aim for under
   500 KB; if a photo is bigger, drop the quality to 70 or the long edge (`-Z`) to 1800.
3. **Using them.** Reference a photo with `ASSET("photos/<name>.jpg")` (from
   `src/data/config.ts`), always with real alt text. Never commit HEIC, TIFF or RAW
   files: the round won't send. `bun run round check` checks every photo in the round's
   commits, not just the latest version, for format, size and location data. If a photo
   with location data got committed earlier, strip it, then fold the round into one
   clean commit: `git reset --soft origin/main && git add -A && git commit`.

### Sending work

When she's ready for Max and Josh to see a round, run `/send-for-review`. Never commit
to `main`, never `git push`, and never edit `.handoff/` by hand.

## Max's side: any other branch

- Current state, conventions and the backend redeploy steps are in
  `docs/NEXT-SESSION.md` and `docs/SETUP-TODAY.md`.
- Elizabeth's design rounds come in through `/review-round`. Nothing ships without
  Max's "push it".
- Checks: `bun run parity`, `bun run payments`, `bun run build`,
  `bun test scripts/handoff`, `bun run order-check main <branch>`.
- Commit as Max Fink, with the Claude co-author trailer.
