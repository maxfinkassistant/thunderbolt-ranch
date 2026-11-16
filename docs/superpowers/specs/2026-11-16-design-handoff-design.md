# Design handoff: Elizabeth designs, Max ships

Date: 2026-11-16 · Status: draft for Max's approval

## Why

Elizabeth (Josh Santo's wife) is taking over marketing and design for Thunderbolt Ranch.
She has a batch of new ranch photos and wants to rework both the words and the page
design. Max keeps control of what goes live: nothing reaches thunderboltbeef.com until
Max and Josh have reviewed it thoroughly and Max pushes it from his machine.

## Goals

- Elizabeth can change the look, the words and the page layout using her own Claude Code
  on the real site code, and see the site running as she works.
- Each round she sends back gives Max and Josh a clickable preview link they can review
  on a phone, and gives Max's Claude her exact changes, photos included, with nothing
  retyped.
- What ships is exactly what was reviewed: her commits, not a re-implementation.
- Every round is checked on Max's side before it can ship: pricing math, payment emails,
  build, and a walk of every page and the order flow.
- Little ceremony for Elizabeth: one command sends a round.

## Non-goals

- Elizabeth publishing to the live site, or a GitHub account / write access for her.
- Changes to pricing, deposits, seasons, the order and payment backend
  (`apps-script/Code.gs`) or the customer emails. Those stay with Max for now; emails
  could be a later round.
- Live co-editing, or a CMS.

## Anti-goals (a failure even if it technically works)

- Any path by which a change reaches the live site without Max's explicit push.
- A preview that differs from what ships.
- A round that quietly changes prices, deposits or the order flow.
- A preview that can create a real order, send a real email or touch Stripe.

## Constraints found in the project

- The code is public on GitHub (`maxfinkassistant/thunderbolt-ranch`), so anyone can
  clone it read-only. Everything committed there is public: nothing this design adds
  may contain keys, passcodes, email addresses or private Drive paths.
- Going live = a push to `main`, which runs the GitHub Pages workflow. Only Max pushes.
- Vite + `vite-plugin-singlefile`: JS/CSS are inlined into one `index.html`; `public/`
  files are copied beside it. Images go through `ASSET()` (BASE_URL-relative), and the
  live build already resolves them as `./file` — so a build works from any folder,
  including an artifact.
- With `VITE_BACKEND_URL` unset, every backend call degrades gracefully
  (`src/lib/api.ts`) and the site runs on browser-only demo data. A preview built that
  way cannot create real orders, send email or reach Stripe.
- The production build uses hash routing, which works inside an artifact.
- Pricing math exists twice (`finalPrice()` in `src/lib/estimate.ts`, `priceFor_()` in
  `Code.gs`); `bun run parity` compares them. `bun run payments` exercises the payment
  emails. Marketing copy and pricing numbers share `src/data/config.ts`.
- Artifacts hold web files only (HTML, CSS, JS, images, JSON, text): ≤16 MB page,
  ≤15 MB per file, ≤64 MB per publish. When Max's Claude reads an artifact someone else
  owns, it may get only a summary, not the raw files.
- Max's Google Drive syncs to his Mac (Drive for Desktop), so a folder in his Drive is
  readable on disk by his Claude.

## Approaches considered

- **A. Preview link + changes file (chosen).** Elizabeth works on a local copy of the
  site. Each round her Claude publishes a preview artifact and drops her changes into
  the shared Drive folder; Max's Claude applies them on a side branch, checks them, and
  Max pushes. Trade-offs: the order form and live steer count run on demo data in the
  preview, so those get checked on Max's side; she must start each round from the latest
  live site.
- **B. Her own GitHub copy + pull requests.** Best history and conflict handling, but she
  needs a GitHub account and reviews happen on GitHub. Not chosen: Max wanted links and
  Drive, and no GitHub for her.
- **C. An editable mockup that Max's Claude rebuilds.** Rejected: page redesigns would be
  re-implemented by hand every round and drift from what she approved.

Max picked A on 2026-11-16.

## The design

### Pieces

1. **Shared Drive folder "Thunderbolt Website"**, owned by Max (in his Drive, so it syncs
   to his Mac) and shared with Elizabeth as editor:

   ```
   Thunderbolt Website/
     Photos/                    full-size originals, any names (her library)
     Rounds/
       round-01 2026-11-20/
         round-01.bundle        her commits, photos included
         NOTES.md               what changed, which pages, why, questions for Max/Josh
         preview-link.txt       the preview artifact's URL
   ```

2. **Her working copy:** a clone of the public repo on her Mac, working on a local branch
   `design`. She never pushes (and can't).
3. **Instructions both Claudes read, committed to the repo:**
   - `CLAUDE.md` at the root: the designer's rules (below) and a pointer for Max's side.
   - Project skill `/send-for-review` in `.claude/skills/send-for-review/` (her side).
   - Project skill `/review-round` in `.claude/skills/review-round/` (Max's side).
   - `docs/design-handoff/SETUP.md`: the one-time setup prompt Max sends her.
4. **The preview link:** one artifact, "Thunderbolt Site Preview", owned by Elizabeth and
   republished to the same URL every round (the artifact keeps version history). She
   shares it with Max and Josh.

### Elizabeth's round

1. **Start fresh:** her Claude fetches from GitHub and rebases `design` onto
   `origin/main`, so she's always designing on the latest live site.
2. **Work:** dev server (`preview_start christensen-ranch`, port 5176), any copy, layout
   or design change.
3. **Photos:** originals go in Drive `Photos/`. Her Claude makes web versions (macOS
   `sips`; long edge ≤2400 px, JPEG quality ~80, aim under 500 KB) into `public/photos/`
   with lowercase descriptive names, referenced through `ASSET("photos/…")`, each with
   alt text. Location data is stripped (`exiftool -gps:all=`) so the public site never
   reveals where a photo was taken.
4. **Guardrails (in `CLAUDE.md`):** don't edit `apps-script/`, `src/lib/estimate.ts`,
   `src/lib/store.ts`, `src/lib/api.ts`, `src/lib/cutsheetPdf.ts` (fills the butcher's
   form), `scripts/`, `.github/`, `package.json`, `bun.lock`, the Ranch Office
   (`src/pages/Customers.tsx`, `src/pages/CustomerTicket.tsx`,
   `src/components/StripePanel.tsx`), or the prices, deposits, season or capacity numbers
   in `src/data/config.ts`. If a design needs one of those changed, write it in NOTES.md
   as a request for Max instead. `src/styles/global.css` is shared with the Ranch Office,
   so restyles should target storefront selectors.
   **Order and checkout pages** (`Order.tsx`, `Booked.tsx`, `Confirm.tsx`, `Track.tsx`,
   `GroupPanel.tsx`, `CutDialog.tsx`) mix layout with the logic that builds the real
   order and deposit. She may redesign how they look but not what they do: no changes to
   their state, handlers, deposit math, the order payload or the API calls. Max's side
   enforces this with the order-payload check (Max's round, step 5).
5. **Conflicts:** her Claude rebases at the start of every round and again before
   sending. A conflict there is resolved by her Claude with her, since she owns the
   design intent, checking the result in the dev server before going on.
6. **Commit identity:** her clone's local git config is set at setup to
   `Elizabeth (Thunderbolt design) <design@thunderboltbeef.com>`. The address needn't
   exist; it keeps her personal email out of the public history.
7. **`/send-for-review`:**
   - commits her work on `design` with a plain-English message;
   - rebases onto the latest `origin/main`; on a conflict, stops and explains rather than
     guessing;
   - builds the preview with no backend URL and no Stripe link, plus a thin banner,
     "Preview — not the live site · round N", driven by a preview-only env flag
     (`VITE_PREVIEW_LABEL`) that the production build never sets;
   - publishes `dist/index.html` with everything else in `dist/` (photos, logo, cut-sheet
     PDF) to her preview artifact, at the same URL each time;
   - writes `round-NN.bundle` (`git bundle create … origin/main..design`), NOTES.md and
     preview-link.txt into a new `Rounds/round-NN <date>/` folder in Drive. If Drive for
     Desktop isn't on her Mac, it saves the folder to her Desktop and tells her to drag it
     into Drive;
   - tells her the link to send Max and Josh.

### Max's round (`/review-round`, optionally `/review-round round-03`)

1. Finds the newest round under the synced Drive path
   (`~/Library/CloudStorage/GoogleDrive-*/My Drive/Thunderbolt Website/Rounds/`).
2. `git bundle verify`, then fetches it into branch `review/round-NN`, never `main`.
3. If `main` has moved since she sent the round, rebases onto it. A trivial conflict is
   resolved with Max and listed in the summary; anything touching her design goes back to
   her for a new round.
4. Reports the files changed, grouped by page. Flags every guarded file she touched and
   shows that diff. Lists photos added, their sizes (warns over 500 KB) and the total MB.
5. Runs `bun run parity`, `bun run payments` and `bun run build`, plus the **order-payload
   check**: run `main` and the review branch against a local stand-in backend that
   records every request and answers with canned replies (an ok, a fake deposit link);
   walk the same fixed scenarios through each (at least: a solo quarter, a half joining a
   group by code, a whole, and a group organizer with the $600 deposit); require the
   recorded order and deposit requests to match, ignoring generated codes and
   timestamps. Any failure blocks the round.
6. Runs the dev server on the branch; takes desktop and phone screenshots of every page,
   including the Ranch Office (local demo passcode) to catch shared-CSS spill-over;
   walks the order flow to checkout without submitting; checks the console for errors and
   that every image loads and has alt text.
7. **Publishes the "ready to ship" preview:** the same preview build, made from the review
   branch exactly as it would go live, to a Max-owned artifact ("Thunderbolt Site — Ready
   to Ship", one stable URL) shared with Josh. This is the link Max and Josh sign off on,
   so what ships is what they saw even if `main` moved or Max added a fix. The summary
   says whether it differs from Elizabeth's preview and how.
8. Gives Max the summary with both links, then waits.
9. On Max's "push it": merges `review/round-NN` into `main` (commit authored as Max Fink
   with the Claude co-author trailer), pushes, watches the Pages deploy, re-checks the
   live site, and appends "shipped <date> <commit>" to that round's NOTES.md in Drive.
10. If Max or Josh want changes, the feedback goes to Elizabeth and she sends another
    round. Max's side never silently edits her work. Any fix Max wants made himself is a
    separate commit on the review branch, listed in the summary and visible in the
    ready-to-ship preview; she picks it up when her next round rebases on `main`.

### One-time setup

- **Max:** create the Drive folder and share it with Elizabeth (editor); send her the
  SETUP.md prompt; once she sends the preview link, make sure Josh has it.
- **Elizabeth:** follows `docs/design-handoff/SETUP.md`: the Claude app signed in to her
  own account (it needs the Artifact tool), Homebrew and the Xcode command-line tools,
  git / node / bun / exiftool, Google Drive for Desktop with the shared folder added to
  her My Drive, a lean set of design and marketing skills and plugins (not a copy of
  Max's setup), and her own Gmail and Dropbox connectors, which she connects herself.
  Her Claude clones the repo, finds the Drive path, and sends a "round 0" with no changes
  so the preview link exists. Photos can come from her Dropbox as well as the Drive
  `Photos/` folder; either way the originals land in Drive `Photos/` so Max has them.
- **Max's side:** run `/review-round` on round 0 to prove the loop end to end, including
  that Elizabeth has the Artifact tool and that Josh can open both links on his phone.
  If her account can't publish artifacts, her round is Drive-only and Max's ready-to-ship
  preview is the only link. If Josh can't open artifacts, `/review-round` also saves page
  screenshots (desktop + phone) as a PDF in the round's Drive folder for him.

Max decided on 2026-11-16 that Elizabeth may redesign the order and checkout pages for
look only, with the order-payload check guarding their behaviour.

## Left to the builder

- Banner wording and styling; commit-message style; how each side finds its Drive path;
  the screenshot set.
- Bundle range: prefer `origin/main..design`; fall back to a full bundle if Max's side
  lacks the base commit.
- How the order-payload check drives the wizard (browser tools or a scripted browser).
  It must not depend on layout or wording, because those are exactly what she'll change.
  (Plan: stable `data-flow` markers on the order page's controls, which her rules say to
  keep.)
- Verify in practice that the preview artifact loads (hash routing, relative assets, demo
  data, localStorage) and that the degraded backend calls show no alarming errors; fix
  inside preview-only code paths if they do.

## Calls made in writing this (Max can override)

- Changes travel through Drive, not inside the artifact: artifacts take web files only,
  and Max's Claude may not get raw files from a link Elizabeth owns.
- A git bundle instead of a text patch: it carries photos and her commit history, and
  merges properly if the live site moved in the meantime.
- Elizabeth owns the preview link, so nobody needs edit rights across accounts.
- The Drive folder lives in Max's Drive, because that's what syncs to his Mac.
- Emails and the backend stay out of her lane for now; so do the Ranch Office and the
  butcher's cut-sheet PDF.
- A second, Max-owned "ready to ship" preview is what Josh signs off on, so what ships
  always matches what was reviewed.
- Her commits go public as `Elizabeth (Thunderbolt design) <design@thunderboltbeef.com>`.
  This can't be changed after the first push.
- Conflicts: she resolves her own when she updates; Max's side resolves only trivial ones
  and sends the rest back to her.
