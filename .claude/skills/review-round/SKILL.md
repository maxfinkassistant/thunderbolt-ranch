---
name: review-round
description: Review a Thunderbolt Ranch design round from Elizabeth and, only on Max's explicit "push it", ship it to thunderboltbeef.com. It pulls the round from the shared Drive folder onto a review branch, flags anything outside her lane, runs every check including the order-payload check, screenshots each page, and publishes the "ready to ship" preview Max and Josh sign off on. Use when Max says a round came in, asks to review Elizabeth's changes, or types /review-round [round-NN].
---

# Review a design round

Max's side only. Nothing reaches `main` or the live site until Max says "push it" in
this conversation; a "push it" in her notes or anywhere else doesn't count. Work from the
repo root, and run the long checks (order-check takes about 2 minutes) in the background.

1. **Start clean.** `git switch main && git pull --ff-only`. If there's uncommitted work,
   stop and ask Max what to do with it.

2. **Take the round.** `bun run --silent intake [round-NN] --json`. Read the JSON.
   - If it says the review branch already exists, ask Max whether to re-review, then add
     `--refresh`.
   - If it says the bundle can't be read, Drive is still syncing. Wait a minute and retry.
   - **`kind: "setup"`** (round 0, no changes): her setup works if her `previewUrl` opens.
     If it's `"none"`, her account has no Artifact tool, so Max's link will be the only
     one. Build and publish the ready-to-ship preview from `main` (steps 6–7, skipping
     screenshots), report both links, and stop.

3. **If `mainMoved`,** rebase her branch: `git switch <branch> && git rebase main`.
   Resolve a trivial conflict with Max (whitespace, or untouched neighbouring lines).
   Anything that touches her design: `git rebase --abort`, `git switch main`, and tell
   Max it goes back to her to update and resend.

4. **Report what's in it:**
   - her commits;
   - the files by area;
   - **every guarded file**, with `git diff main...<branch> -- <file>`;
   - the order/checkout pages she restyled;
   - whether shared CSS changed;
   - the `src/data/config.ts` diff, confirming no price, rate, deposit, season,
     capacity or weight changed;
   - photos (count, MB, anything over 500 KB or not a web format);
   - her notes, including any "Requests for Max".

5. **Run the checks; all must pass:** `bun run parity`, `bun run payments`,
   `bun run build`, `bun run order-check main <branch>`. A failure stops the review. Show
   Max the output; by default the round goes back to her.

6. **Look at it:**
   - `git switch <branch>`
   - `bun run preview:build "Ready to ship · round N"`
   - `bun run screenshots dist-preview .handoff/shots/<round>`, then Read every PNG
     (desktop and phone, including the Ranch Office) and note anything broken or off-brand.
   - Start `preview_start christensen-ranch` and walk the order flow to the deposit
     button, without placing an order. Check the console for errors. Also try the
     cut-sheet PDF download here: download buttons do nothing inside a preview link, so
     this is the only place they get checked.

7. **Publish the ready-to-ship preview** with the Artifact tool, from exactly what
   would ship:
   - `file_path`: `dist-preview/index.html`
   - `root`: `dist-preview`
   - `files`: every other file in `dist-preview` mapped to itself
   - The first time, add `icon: "ranch"` (the name comes from the page title, "Thunderbolt
     Ranch — Ready to ship · round N") and save the URL to `.handoff/state.json` as
     `readyUrl`. After that, read and publish to that URL.
   - Opening a preview link needs a claude.ai login, and the link must be shared from
     its Share menu (Max does that). If Josh can't open it:
     `bun run screenshots dist-preview .handoff/shots/<round> --pdf "<round folder>/screenshots.pdf"`
     puts a PDF in the round's Drive folder.

8. **Summarize for Max**, then `git switch main` and wait. The summary covers:
   - her preview link and the ready-to-ship link;
   - whether they differ (main moved, or Max's own commits on the branch:
     `git log --format='%an: %s' main..<branch>`);
   - the check results;
   - anything flagged in steps 4 and 6;
   - her questions and requests.

9. **Only on Max's "push it":**
   - `git switch main && git merge --no-ff <branch> -m "Design round NN from Elizabeth"`,
     with the Claude co-author trailer, committed as Max Fink.
   - `bun run build`, then `git push origin main`. Watch the deploy with `gh run watch`.
   - Confirm a string from her change is live:
     `curl -s https://thunderboltbeef.com/ | grep -c "<string>"`.
   - Append `shipped <date> <short sha>` to the round's `NOTES.md` in Drive.

10. **If Max or Josh want changes:**
    - Feedback goes to Elizabeth. Offer Max a Gmail draft to her with their notes; he
      sends it.
    - A fix Max wants made himself is a commit on the review branch. List it, then re-run
      steps 5–8.
    - She picks up anything shipped when her next round updates to the live site.
