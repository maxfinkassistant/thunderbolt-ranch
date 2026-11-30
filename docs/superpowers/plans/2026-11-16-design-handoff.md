# Design Handoff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let Elizabeth redesign thunderboltbeef.com in her own Claude Code and send each round back as a preview link plus a git bundle in a shared Drive folder. Max's Claude checks every round and ships it only on Max's "push it".

**Architecture:** Bun TypeScript scripts in `scripts/handoff/` do the deterministic work: preview build, round packing, intake, order-payload check and screenshots. Two project skills (`/send-for-review`, `/review-round`) and a root `CLAUDE.md` tell each side's Claude when to run them and what to do with the results. Each side publishes its preview as an Artifact, using the Artifact tool directly.

**Tech Stack:** Vite 5 + React 18 + TS (existing), Bun 1.3 (`bun test`), git bundles, Playwright (new dev dependency, Max's side only), pdf-lib (existing), Google Drive for Desktop.

**Spec:** `docs/superpowers/specs/2026-11-16-design-handoff-design.md`

## Global Constraints

- The repo is public. No committed file may contain keys, passcodes (the existing demo `KERSEY` aside), personal email addresses or Drive paths that include an account email. The only address allowed is `design@thunderboltbeef.com`.
- Nothing reaches `main` on GitHub except on Max's explicit "push it". No script runs `git push`.
- Elizabeth's commit identity: `Elizabeth (Thunderbolt design) <design@thunderboltbeef.com>`.
- Preview builds use `VITE_BACKEND_URL=""`, `VITE_STRIPE_PAYMENT_LINK=""`, `VITE_BASE="./"` and output to `dist-preview/`.
- Banner text, exactly: `Preview — not the live site · round N` (Elizabeth) and `Ready to ship · round N` (Max).
- Photos go in `public/photos/` with lowercase-hyphen names, long edge ≤2400 px, JPEG quality ~80, target under 500 KB, GPS stripped (`exiftool -gps:all= -overwrite_original`), alt text on every use, referenced via `ASSET("photos/…")`.
- Drive layout: `Thunderbolt Website/Photos/` and `Thunderbolt Website/Rounds/round-NN YYYY-MM-DD/{round-NN.bundle, NOTES.md, preview-link.txt}`.
- Branches: hers is `design`. Max's are `review/round-NN`. Neither is ever `main`.
- Artifacts: "Thunderbolt Site Preview" (hers) and "Thunderbolt Site — Ready to Ship" (Max's). Each is republished to one stable URL kept in `.handoff/state.json` (gitignored) as `previewUrl` / `readyUrl`.
- Guarded paths, exactly: `apps-script/`, `src/lib/estimate.ts`, `src/lib/store.ts`, `src/lib/api.ts`, `src/lib/cutsheetPdf.ts`, `scripts/`, `.github/`, `package.json`, `bun.lock`, `vite.config.ts`, `tsconfig.json`, `CLAUDE.md`, `.claude/`, `docs/design-handoff/`, `src/pages/Customers.tsx`, `src/pages/CustomerTicket.tsx`, `src/components/StripePanel.tsx`. In `src/data/config.ts`, the price, deposit, season and capacity numbers are also guarded.
- Look-only paths, exactly: `src/pages/Order.tsx`, `src/pages/Booked.tsx`, `src/pages/Confirm.tsx`, `src/pages/Track.tsx`, `src/components/GroupPanel.tsx`, `src/components/CutDialog.tsx`.
- Commits on Max's side are authored by Max Fink and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Work happens on branch `design-handoff`, cut from `main`.
- `bun run parity`, `bun run payments` and `bun run build` must still pass after every task.

## Review Focus

1. **No Drive for Desktop on her Mac, or the shared folder wasn't added to her My Drive.** The round is saved to `~/Desktop/Thunderbolt Website/` with a clear "drag this folder into Drive" message, and is never lost. (Task 2 `resolveRoot`, Task 3.)
2. **Drive hasn't finished syncing the bundle to Max's Mac.** Intake says "wait for Drive to finish syncing" and doesn't fetch a partial file. (Task 4 truncated-bundle test.)
3. **Phone photos arrive as HEIC or at 5–10 MB.** Packing refuses non-web formats under `public/`, and intake warns about files over 500 KB, so oversized images never reach the 15 MB artifact limit or the live site. (Task 2 `photoReport`, Task 3 pack test.)
4. **She renames or removes a `data-flow` marker, or reorders the wizard.** The order check reports `BLOCKED <scenario>: missing hook <name>` and never passes falsely. (Task 5 negative check.)
5. **Two rounds are sent before Drive syncs, or a round number is reused.** Packing refuses to overwrite an existing round folder, and intake picks the round with the highest number, not the one that sorts last alphabetically. (Task 2 `listRounds`, Task 3 test.)

---

### Task 1: Preview build and banner

**Files:**
- Modify: `src/vite-env.d.ts` (add `readonly VITE_PREVIEW_LABEL?: string;`)
- Modify: `src/data/config.ts:586-587` (add `export const PREVIEW_LABEL = import.meta.env.VITE_PREVIEW_LABEL ?? "";` beside `BACKEND_URL`)
- Modify: `src/components/Layout.tsx:11` (render `{PREVIEW_LABEL && <div className="preview-banner" role="status">{PREVIEW_LABEL}</div>}` above `.site-banner`)
- Modify: `src/styles/global.css` (append a `.preview-banner` rule: sticky top bar, high-contrast, small caps; the builder picks the colors from existing tokens)
- Create: `scripts/handoff/preview-build.ts`
- Modify: `package.json` scripts (`"preview:build": "bun scripts/handoff/preview-build.ts"`)
- Modify: `.gitignore` (add `dist-preview/` and `.handoff/`)

**Interfaces:**
- Produces: `bun run preview:build "<label>"`. It runs `vite build --outDir dist-preview` with the Global Constraints preview env plus `VITE_PREVIEW_LABEL=<label>`, and exits non-zero when the build fails. Output is `dist-preview/index.html` plus every `public/` file.

- [ ] **Step 1:** Branch: `git switch -c design-handoff main`.
- [ ] **Step 2:** Make the five source edits above and write `preview-build.ts`, a `Bun.spawn` of `bunx vite build --outDir dist-preview` with the env merged over `process.env`.
- [ ] **Step 3: Verify the preview build.** Run `bun run preview:build "Preview — not the live site · round 0"`, then:
  - `grep -c "Preview — not the live site · round 0" dist-preview/index.html` → `1` or more.
  - `grep -c "script.google.com" dist-preview/index.html` → `0`.
  - `ls dist-preview` → it includes `angus-steer.jpg`, `thunderbolt-mark.png` and `ccmc-cut-sheet.pdf`.
- [ ] **Step 4: Verify production is untouched.** Run `bun run build && grep -c "Preview — not the live site" dist/index.html` → `0`. Then run `bun run parity` and `bun run payments` → `0 mismatches` and `0 failures`.
- [ ] **Step 5: Commit** — `git add -A src scripts/handoff/preview-build.ts package.json .gitignore && git commit -m "Preview build with a banner, for design review rounds"` (plus the trailer).

### Task 2: Handoff library

**Files:**
- Create: `scripts/handoff/lib.ts`
- Test: `scripts/handoff/lib.test.ts`

**Interfaces:**
- Produces, all exported from `scripts/handoff/lib.ts`:
  - `findDriveRoot(home = os.homedir(), env = process.env): string | null`. The `THUNDERBOLT_DRIVE` env var wins if that directory exists. Otherwise it returns the first existing `<home>/Library/CloudStorage/GoogleDrive-*/My Drive/Thunderbolt Website`, or `null`.
  - `resolveRoot(found: string | null, home = os.homedir()): { root: string; fallback: boolean }`. When `found` is null it returns `<home>/Desktop/Thunderbolt Website` with `fallback: true`.
  - `roundFolderName(n: number, date: Date): string` → `"round-03 2026-11-20"` (zero-padded to 2 digits, local date).
  - `listRounds(roundsDir: string): { n: number; name: string; path: string }[]`. Only names matching `/^round-(\d+) \d{4}-\d{2}-\d{2}$/`, sorted by `n`.
  - `nextRound(roundsDir: string): number`. Returns the highest `n` plus 1, or `0` when the folder is missing or empty.
  - `GUARDED: readonly string[]` and `LOOK_ONLY: readonly string[]`, exactly as in Global Constraints. Also `SHARED_CSS = "src/styles/global.css"` and `CONFIG = "src/data/config.ts"`.
  - `classifyChanges(files: { status: string; path: string }[]): { guarded: string[]; lookOnly: string[]; sharedCss: boolean; configTouched: boolean; byArea: Record<string, string[]> }`. A path ending in `/` in `GUARDED` matches as a prefix. The areas are `"Pages"` (`src/pages/`), `"Components"`, `"Styles"`, `"Photos & images"` (`public/`), `"Copy & settings"` (`src/data/`) and `"Other"`.
  - `photoReport(files: { path: string; bytes: number }[]): { count: number; totalMB: number; large: string[]; notWeb: string[] }`. "Large" means more than 512000 bytes. Web formats are jpg, jpeg, png, webp, avif, gif and svg, case-insensitive. `totalMB` is rounded to 0.1.

- [ ] **Step 1: Write the failing tests** in `lib.test.ts`. Use `fs.mkdtempSync` fixtures.
  - `findDriveRoot` picks `THUNDERBOLT_DRIVE` when the dir exists.
  - `findDriveRoot` finds a fake `<home>/Library/CloudStorage/GoogleDrive-a@b.com/My Drive/Thunderbolt Website`, and returns `null` when there's none.
  - `resolveRoot(null, home)` → `{ root: home + "/Desktop/Thunderbolt Website", fallback: true }`.
  - `roundFolderName(3, new Date(2026, 10, 20)) === "round-03 2026-11-20"`.
  - `listRounds` over `round-01 2026-11-17`, `round-10 2026-12-01`, `round-02 2026-11-18`, `notes.txt` and `Round 5` → `n` values `[1, 2, 10]`.
  - `nextRound` on a missing dir → `0`; on `round-00 …` plus `round-01 …` → `2`.
  - `classifyChanges`:
    - `apps-script/Code.gs`, `src/lib/estimate.ts`, `package.json`, `.claude/skills/x/SKILL.md` and `CLAUDE.md` all land in `guarded`.
    - `src/pages/Order.tsx` lands in `lookOnly`.
    - `src/styles/global.css` sets `sharedCss: true`.
    - `src/data/config.ts` sets `configTouched: true`.
    - `src/pages/Landing.tsx` lands only in `byArea.Pages`.
  - `photoReport`:
    - A 600000-byte `public/photos/herd.jpg` lands in `large`.
    - `public/photos/IMG_1.HEIC` lands in `notWeb`.
    - Sizes of 1048576 and 524288 bytes give `totalMB === 1.5`.
  - `CLAUDE.md lists every guarded path`: read the repo `CLAUDE.md` and assert each `GUARDED` and `LOOK_ONLY` entry appears in it. This test fails until Task 7.
- [ ] **Step 2:** `bun test scripts/handoff/lib.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `lib.ts` to the signatures above.
- [ ] **Step 4:** `bun test scripts/handoff/lib.test.ts` → everything passes except the `CLAUDE.md` test. Mark that one `test.todo` until Task 7.
- [ ] **Step 5: Commit** — "Handoff library: Drive folder, rounds, change and photo checks".

### Task 3: Elizabeth's round CLI

**Files:**
- Create: `scripts/handoff/round.ts`, `scripts/handoff/testkit.ts`
- Test: `scripts/handoff/round.test.ts`
- Modify: `package.json` scripts (`"round": "bun scripts/handoff/round.ts"`)

**Interfaces:**
- Consumes: `findDriveRoot`, `resolveRoot`, `roundFolderName`, `nextRound`, `photoReport` (Task 2).
- Produces:
  - `bun run round next` prints just the next round number, read from `<root>/Rounds`.
  - `bun run round pack --round N --notes <file> --preview-url <url> [--no-changes]` prints the created folder path. When `fallback` is true it also prints `Drive folder not found — saved to ~/Desktop/Thunderbolt Website/Rounds/<name>. Drag that folder into the shared Drive folder's Rounds/.`
  - `packRound(opts: { repo: string; root: string; round: number; notesFile: string; previewUrl: string; noChanges: boolean; date?: Date }): string` returns the folder path.
  - Error messages (exact substrings): `not on the design branch`, `uncommitted changes`, `update first: git fetch origin && git rebase origin/main`, `already exists`, `no changes to send`, `--no-changes but there are changes`, `convert these photos to JPEG first:`.
  - `makeRepos(): { origin: string; work: string; other: string; root: string; cleanup(): void }` in `testkit.ts`. It returns a bare origin with one commit on `main`, a clone `work` on branch `design`, a second clone `other` (Max's side), and an empty Drive root with `Rounds/`. All of it lives under `os.tmpdir()`.

- [ ] **Step 1: Write the failing tests** in `round.test.ts`, using `makeRepos()`:
  - **Happy path.** One commit on `design` → the folder `round-01 <date>` exists. `git -C other bundle verify <bundle>` exits 0. `preview-link.txt` equals the URL. `NOTES.md` equals the notes file.
  - **Dirty working tree** → throws `uncommitted changes`.
  - **Behind `origin/main`.** A new commit pushed to origin from `other` after `design` branched → throws `update first`.
  - **Same round twice** → throws `already exists`.
  - **Empty range without `noChanges`** → throws `no changes to send`. With `noChanges` → a folder containing `NOTES.md` and `preview-link.txt`, and no `.bundle`.
  - **Wrong branch** (`main`) → throws `not on the design branch`.
  - **HEIC photo.** A committed `public/photos/a.heic` → throws `convert these photos to JPEG first:`.
- [ ] **Step 2:** `bun test scripts/handoff/round.test.ts` → FAIL.
- [ ] **Step 3:** Implement `packRound` and the CLI.
  - Git checks: `git rev-parse --abbrev-ref HEAD`, `git status --porcelain`, `git merge-base --is-ancestor origin/main design`.
  - The bundle: `git bundle create <dir>/round-NN.bundle origin/main..design`.
  - Photo formats: `git diff --name-only origin/main..design -- public/` through `photoReport`.
- [ ] **Step 4:** `bun test scripts/handoff` → PASS.
- [ ] **Step 5: Commit** — "Round CLI: pack a design round into the shared Drive folder".

### Task 4: Max's intake CLI

**Files:**
- Create: `scripts/handoff/intake.ts`
- Test: `scripts/handoff/intake.test.ts`
- Modify: `package.json` scripts (`"intake": "bun scripts/handoff/intake.ts"`)

**Interfaces:**
- Consumes: Task 2 library and `makeRepos` (Task 3).
- Produces:
  - `bun run intake [round-NN] [--refresh] [--json]`.
  - `intake(opts: { repo: string; root: string; round?: string; refresh?: boolean }): IntakeReport`, where:
    ```ts
    type IntakeReport = { kind: "setup" | "changes"; round: string; folder: string; branch?: string;
      previewUrl: string; notes: string; mainMoved: boolean; commits: string[];
      changes: ReturnType<typeof classifyChanges>; photos: ReturnType<typeof photoReport> };
    ```
  - `branch` is `review/round-NN`, fetched from the bundle's `refs/heads/design`. `mainMoved` is `!isAncestor(main, branch)`.
  - Error messages (exact substrings): `Drive folder not found on this Mac`, `can't be read — wait for Drive to finish syncing, or run git fetch origin`, `already exists — delete it or pass --refresh`, `no rounds yet`.

- [ ] **Step 1: Write the failing tests**, packing rounds with `packRound` in `work` and running intake in `other`:
  - **A round changing `Landing.tsx` and adding a 600 KB `public/photos/herd.jpg`:**
    - `kind === "changes"`
    - `branch === "review/round-01"`, and the branch exists
    - `changes.byArea.Pages` includes `src/pages/Landing.tsx`
    - `photos.large` includes the photo
    - `mainMoved === false`
    - `commits.length === 1`
  - **A round touching `src/lib/estimate.ts`** → `changes.guarded` includes it.
  - **A commit on `other`'s `main` after the round was packed** → `mainMoved === true`.
  - **A `--no-changes` round** → `kind === "setup"`, no branch created.
  - **A bundle truncated to half its size** → throws `can't be read`.
  - **Intake run twice** → the second run throws `already exists`; with `refresh: true` it succeeds.
  - **Named round.** `round: "round-01"` picks that round even when `round-02` exists.
- [ ] **Step 2:** `bun test scripts/handoff/intake.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
  - `git bundle verify`, then `git fetch <bundle> design:review/round-NN`.
  - Changed files: `git diff --name-status main...<branch>`.
  - Photo sizes: `git cat-file -s <branch>:<path>`.
  - Commit subjects: `git log main..<branch> --format=%s`.
  - The CLI prints a readable report, or JSON with `--json`.
- [ ] **Step 4:** `bun test scripts/handoff` → PASS.
- [ ] **Step 5: Commit** — "Intake CLI: fetch a design round onto a review branch and report it".

### Task 5: Order-flow markers and the order-payload check

**Files:**
- Modify: `src/pages/Order.tsx`. Add `data-flow` attributes at these lines:
  - 163: `` `share-${s.id}` ``
  - 207: `organize-no`
  - 210: `organize-yes`
  - 219: `` `target-${t}` ``
  - 229: `group-deposit-yes`
  - 232: `group-deposit-no`
  - 273 and 707: `next`
  - 341: `` `field-${k}` ``
  - 347: `referral`
  - 351: `place`
  - 540: `keep`
  - 544: `grind`
- Create: `scripts/handoff/order-scenarios.ts`, `scripts/handoff/order-check.ts`
- Test: `scripts/handoff/order-check.test.ts`
- Modify: `package.json`. Add the `playwright` devDependency (pin the exact current 1.x version), and the script `"order-check": "bun scripts/handoff/order-check.ts"`.

**Interfaces:**
- Produces:
  - `STAND_IN = "https://stand-in.test/exec"`.
  - `type Step = { click: string } | { fill: string; value: string } | { untilReview: true }`.
  - `type Scenario = { id: string; start: string; steps: Step[]; expect: { depositKind: "single" | "group" | "covered"; deposit: number } }`.
  - `SCENARIOS: Scenario[]`. Every scenario ends with the four contact fills and `{ click: "place" }`. Contact values: `field-name` "Test Buyer", `field-email` "test@example.com", `field-phone` "555-0100", `field-address` "1 Test Rd". The four ids, in order:

    | id | start | steps before contact | expect |
    |---|---|---|---|
    | `solo-quarter` | `#/order` | `share-quarter`, `organize-no`, `next`, untilReview | single / 300 |
    | `half-joins-group` | `#/order?ref=TR-GROUP1` | `share-half`, `next`, untilReview | covered / 0 |
    | `whole` | `#/order` | `share-whole`, `next`, untilReview | single / 300 |
    | `organizer-group-deposit` | `#/order` | `share-quarter`, `organize-yes`, `target-half`, `group-deposit-yes`, `next`, untilReview | group / 600 |

  - `untilReview` repeats until `[data-flow=place]` is visible, for at most 40 passes. Each pass clicks every visible `[data-flow=keep]` that isn't `aria-pressed="true"`, then clicks `[data-flow=next]`.
  - `normalizeRecord(body: any): any` returns a deep copy in which every occurrence of `body.order.code` inside any string becomes `<CODE>`, and `order.createdAt` becomes `<TIME>`.
  - `diffPayloads(a: unknown, b: unknown): string[]` returns lines formatted `"<dot.path>: <a json> → <b json>"`. An empty list means they match.
  - `class MissingHook extends Error { hook: string }`.
  - `runScenario(page: Page, indexHtml: string, s: Scenario): Promise<any>` returns the recorded `action: "order"` POST body. It throws `MissingHook` when a `[data-flow=…]` isn't visible within 5 s.
  - Stand-in replies, served through `page.route("https://stand-in.test/**")` with `access-control-allow-origin: *`:
    - `action=availability` → `{ok:true,season:"winter-2027",capacity:20,reserved:0}`
    - `action=group&code=TR-GROUP1` → `{ok:true,group:{root:"TR-GROUP1",organizer:"Pat Q.",target:"whole",depositKind:"group",depositPaid:true,frac:0.25,members:[{name:"Pat Q.",share:"quarter",paid:true}]}}`
    - The order POST is recorded and answered with `{ok:true,code:<order.code>,status:"pending-deposit",depositUrl:"https://stand-in.test/deposit"}`.
    - `/deposit` gets a 200 HTML response.
    - Anything else gets `{ok:true}`.
  - `buildRef(ref: string, workdir: string): string` runs `git worktree add --detach`, symlinks the repo's `node_modules`, and builds with env `{VITE_BACKEND_URL: STAND_IN, VITE_STRIPE_PAYMENT_LINK: "https://stand-in.test/pay", VITE_BASE: "./"}`. It returns the path to `dist/index.html`. Cleanup runs `git worktree remove --force`.
  - `bun run order-check <base-ref> <head-ref>` loads each build over `file://` in a fresh browser context per scenario and prints one line per scenario:
    - `PASS <id>`
    - `DIFF <id>` followed by the diff lines
    - `BLOCKED <id>: missing hook <name> on <ref>`
    - `WRONG <id>: expected <kind>/<deposit>, got …`, checked on both refs against `expect`

    It exits 0 only when every line is PASS.

- [ ] **Step 1: Write the failing unit tests** in `order-check.test.ts`:
  - `normalizeRecord` turns `{order:{code:"TR-AB12CD",createdAt:"2026-11-16T…"},depositLink:"https://x/pay?client_reference_id=TR-AB12CD"}` into `order.code === "<CODE>"`, `order.createdAt === "<TIME>"` and `depositLink === "https://x/pay?client_reference_id=<CODE>"`.
  - `diffPayloads(x, x)` → `[]`.
  - `diffPayloads({cost:{deposit:300}}, {cost:{deposit:600}})` → `["cost.deposit: 300 → 600"]`.
  - `SCENARIOS.map(s => s.id)` equals the four ids in order.
- [ ] **Step 2:** `bun test scripts/handoff/order-check.test.ts` → FAIL.
- [ ] **Step 3:** Add the markers to `Order.tsx`, then `bun add -d playwright@<exact>` and `bunx playwright install chromium`. Implement the scenarios, the runner and the CLI. If Playwright misbehaves under Bun, run the CLI with `node --experimental-strip-types` (Node 22 is installed) and say so in the script header.
- [ ] **Step 4:** `bun test scripts/handoff` → PASS.
- [ ] **Step 5: Verify it passes against itself.** `bun run order-check main HEAD` → four `PASS` lines, exit 0. This proves the markers didn't change behaviour and that `expect` holds on both builds.
- [ ] **Step 6: Verify it catches a logic change.**
  - On a throwaway branch `oc-neg-1`, change `depositAmount`'s single-deposit fallback in `Order.tsx` from `DEPOSIT` to `250` and commit.
  - `bun run order-check main oc-neg-1` → `DIFF solo-quarter` (and `WRONG`), exit 1.
- [ ] **Step 7: Verify it catches a missing marker.**
  - On a throwaway branch `oc-neg-2`, delete the `data-flow="place"` attribute and commit.
  - `bun run order-check main oc-neg-2` → `BLOCKED … missing hook place`, exit 1.
  - Delete both throwaway branches.
- [ ] **Step 8:** `bun run parity && bun run payments && bun run build` → all pass.
- [ ] **Step 9: Commit** — "Order-payload check: design rounds can't change what an order sends".

### Task 6: Screenshots

**Files:**
- Create: `scripts/handoff/screenshots.ts`
- Modify: `package.json` scripts (`"screenshots": "bun scripts/handoff/screenshots.ts"`)

**Interfaces:**
- Consumes: Playwright (Task 5); pdf-lib (existing).
- Produces: `bun run screenshots <dist-dir> <out-dir> [--pdf <file>]`.
  - Writes full-page PNGs named `<slug>-desktop.png` (1280×800 viewport) and `<slug>-phone.png` (390×844) for these routes:
    - `/` → `home`
    - `/how-it-works` → `how-it-works`
    - `/order` → `order`
    - `/track` → `track`
    - `/customers` → `ranch-office`. Log in by filling the passcode field with the demo passcode and submitting. Find the field by `input[type=password]`.
  - With `--pdf`, writes one PDF with one image per page and the route and viewport printed as a caption.
  - Exits non-zero if any route throws a console error.

- [ ] **Step 1:** Implement, reusing the `file://` loading approach from Task 5.
- [ ] **Step 2: Verify.**
  - `bun run preview:build "Ready to ship · round 0" && bun run screenshots dist-preview .handoff/shots/test --pdf .handoff/shots/test.pdf` → 10 PNGs and a 10-page PDF.
  - Open `home-phone.png` and `ranch-office-desktop.png` with the Read tool. Confirm the banner is visible and the Ranch Office rendered past the passcode screen.
- [ ] **Step 3: Commit** — "Screenshots of every page, desktop and phone, for round reviews".

### Task 7: Designer rules and `/send-for-review`

**Files:**
- Create: `CLAUDE.md`
- Create: `.claude/skills/send-for-review/SKILL.md`
- Modify: `scripts/handoff/lib.test.ts` (turn the `CLAUDE.md` `test.todo` back into a test)

**Interfaces:**
- Consumes: `preview:build` (Task 1), `round next` / `round pack` (Task 3). It also consumes the `data-flow` marker names from Task 5.

- [ ] **Step 1: Write `CLAUDE.md`.** It must cover:
  - A one-paragraph project summary.
  - **Designer mode** applies whenever the current branch is `design`.
  - **At the start of every session:** `git fetch origin`. If there's uncommitted work, commit it as WIP first, then `git rebase origin/main`. Resolve conflicts with her and check the dev server before going on.
  - **Preview:** `preview_start christensen-ranch`.
  - **Photo pipeline**, as in Global Constraints. Originals come from Drive `Photos/` or her Dropbox, via her Dropbox connector, and are copied into Drive `Photos/` first.
  - The full `GUARDED` and `LOOK_ONLY` lists, with the rule for each.
  - "Keep every `data-flow` attribute on the element that does the same job."
  - "Restyle with storefront selectors; `global.css` is shared with the Ranch Office."
  - "Requests for Max go in NOTES.md."
  - Never commit to `main`, never push, never edit `.handoff/` by hand.
  - **Max's side** (branch not `design`): read `docs/NEXT-SESSION.md`. Design rounds come in through `/review-round`.
- [ ] **Step 2: Write `send-for-review/SKILL.md`.** Frontmatter `name: send-for-review` plus a description. The steps, in order:
  1. Confirm the branch is `design`.
  2. Draft `.handoff/notes.md` with her: what changed, pages touched, why, questions for Max and Josh, requests for Max.
  3. Commit everything with a plain-English message.
  4. `git fetch origin && git rebase origin/main`. Resolve conflicts with her if needed.
  5. `N=$(bun run --silent round next)`.
  6. `bun run preview:build "Preview — not the live site · round N"`.
  7. Publish with the Artifact tool:
     - `file_path: dist-preview/index.html`, `root: dist-preview`, `files` mapping every other file in `dist-preview` to itself.
     - The title is "Thunderbolt Site Preview", plus `icon` on the first publish.
     - Reuse `previewUrl` from `.handoff/state.json` (read it first in a new conversation) and save it after the first publish.
  8. `bun run round pack --round N --notes .handoff/notes.md --preview-url <url>`. Add `--no-changes` when `git rev-list --count origin/main..design` is `0`.
  9. Tell her the link to send to Max and Josh, and the Drive folder, including the drag-into-Drive instruction if it fell back to the Desktop.
- [ ] **Step 3:** `bun test scripts/handoff` → PASS, including the `CLAUDE.md` coverage test.
- [ ] **Step 4: Commit** — "Designer rules and /send-for-review".

### Task 8: `/review-round` and the setup prompt

**Files:**
- Create: `.claude/skills/review-round/SKILL.md`
- Modify: `docs/design-handoff/SETUP.md` (already drafted; reconcile it with the final script names)
- Test: `scripts/handoff/lib.test.ts` (add `SETUP.md matches the kit`)

**Interfaces:**
- Consumes: `intake` (Task 4), `order-check` (Task 5), `screenshots` (Task 6) and `preview:build` (Task 1).

- [ ] **Step 1: Write the failing test** `SETUP.md matches the kit`. For every `bun run <name>` in `SETUP.md` and `send-for-review/SKILL.md`, assert that `package.json` has that script. Also assert that `SETUP.md` names the Gmail and Dropbox connectors and contains no `@` address other than `design@thunderboltbeef.com`.
- [ ] **Step 2: Write `review-round/SKILL.md`.** The steps, in order:
  1. `git switch main && git pull --ff-only`.
  2. `bun run intake [round] --json`. For a `setup` round, publish ready-to-ship from `main` (step 7), report, and stop.
  3. If `mainMoved`, rebase the review branch onto `main`. Resolve trivial conflicts with Max; otherwise stop and tell Max to send it back.
  4. **Report:**
     - commits
     - files by area
     - every guarded file, with its `git diff main...<branch> -- <file>`
     - look-only pages
     - shared CSS
     - the `config.ts` diff
     - photos (large / notWeb)
  5. **Checks, each of which must pass:** `bun run parity`, `bun run payments`, `bun run build` and `bun run order-check main <branch>`.
  6. **Look at it:**
     - `git switch <branch>`.
     - `bun run preview:build "Ready to ship · round N"`.
     - `bun run screenshots dist-preview .handoff/shots/round-NN`, then Read every PNG.
     - `preview_start` for a live walk of the order flow to checkout. Don't submit.
     - Check the console.
  7. **Publish the ready-to-ship preview.** "Thunderbolt Site — Ready to Ship", using `readyUrl` in `.handoff/state.json`. If Max says Josh can't open artifacts, run `--pdf` into the round's Drive folder.
  8. **Summarize for Max:** both links, any difference from her preview (moved `main`, Max's own commits), and the check results. Then wait.
  9. **On "push it":**
     - `git switch main && git merge --no-ff <branch> -m "Design round NN from Elizabeth"` with the trailer.
     - `bun run build`, then `git push`.
     - `gh run watch`.
     - Confirm a changed string is live with `curl`.
     - Append `shipped <date> <short sha>` to the round's `NOTES.md`.
  10. **If changes are requested:** feedback goes to Elizabeth. Any fix Max makes himself is a commit on the review branch; list it and re-run steps 5–8.
- [ ] **Step 3:** Reconcile `SETUP.md` with the final script and skill names.
- [ ] **Step 4:** `bun test scripts/handoff` → PASS.
- [ ] **Step 5: Commit** — "/review-round and Elizabeth's setup prompt".

### Task 9: Ship the kit and dry-run both sides

- [ ] **Step 1: Final pre-push gate.** `bun test scripts/handoff && bun run parity && bun run payments && bun run build && bun run order-check HEAD HEAD` → all green (`main` has no `data-flow` markers until this branch merges). Show Max the diff summary and **wait for his "push it"**.
- [ ] **Step 2:** On his go: `git switch main && git merge --no-ff design-handoff`, then `git push`. Watch the deploy (`gh run watch`) and confirm `thunderboltbeef.com` still loads, with no banner.
- [ ] **Step 3: Create the Drive folder.** `mkdir -p` `Thunderbolt Website/Photos` and `Thunderbolt Website/Rounds` under Max's synced `My Drive`. Tell Max to share it with Elizabeth as an editor (he does this by hand in Drive).
- [ ] **Step 4: Simulate her side.**
  - `git clone https://github.com/maxfinkassistant/thunderbolt-ranch.git <scratch>/eliz`.
  - Apply the `SETUP.md` Phase 3 git config, then `git switch -c design origin/main && bun install`.
  - Run the `/send-for-review` steps by hand for round 0 (`--no-changes`), publishing to a test preview artifact.
  - Make a small round 1: one headline word, plus one photo processed through the photo pipeline. Send it.
- [ ] **Step 5: Run `/review-round` on round 0, then round 1.**
  - Every check passes.
  - The ready-to-ship artifact publishes.
  - The summary is complete.
  - Stop before "push it".
- [ ] **Step 6: Clean up the dry run.**
  - Delete `review/round-01`.
  - Move the test `round-01` folder to the Drive trash, so Elizabeth's numbering starts at 1 after her own round 0.
  - Remove the test `round-00` too.
  - Ask Max whether to delete the test preview artifact.
- [ ] **Step 7:** Hand Max the `SETUP.md` link to send to Elizabeth, plus the two by-hand steps that are his: share the Drive folder, and add Josh to her preview link once she sends it.
