---
name: send-for-review
description: Send Elizabeth's current Thunderbolt Ranch design round to Max and Josh. It commits her work, updates to the live site, builds and publishes her preview link, and drops the round (her changes plus notes) into the shared Drive folder. Use when she says she's ready for review, wants to share or send her changes, or types /send-for-review. Designer side only (branch `design`).
---

# Send a design round for review

Nothing here changes the live site. Max reviews the round and ships it himself. Run the
steps in order from the repo root and tell her in one line after each step. If a step
fails, explain it in plain English and fix it with her; don't skip ahead.

1. **Check the branch.** `git rev-parse --abbrev-ref HEAD` must print `design`. If it
   doesn't, stop: this command is only for the designer's copy.

2. **Write the notes with her.** Draft `.handoff/notes.md`, then show it to her and edit
   it until she's happy:
   ```markdown
   # Round N — <date>
   ## What changed
   ## Pages touched
   ## Why
   ## Questions for Max and Josh
   ## Requests for Max (anything in his lane: prices, the order backend, emails)
   ```
   (Fill in N after step 5. Keep it short and in her words.)

3. **Commit everything, if anything changed.** If `git status --porcelain` shows
   changes: `git add -A && git commit -m "<plain-English summary>"`. On round 0 there's
   nothing to commit; skip this.

4. **Update to the live site.** `git fetch origin && git rebase origin/main`. If there's
   a conflict, resolve it with her, then check the preview still looks right before
   going on.

5. **Get the round number.** `bun run --silent round next`. This is N. If it also says
   the Drive folder wasn't found, fix that with her before going on (see SETUP.md).

6. **Check the photos.** `bun run round check`. It refuses camera formats (HEIC, TIFF,
   RAW), anything over 2 MB, and any photo with location data anywhere in this round's
   commits. Fix whatever it names, using the photo steps in CLAUDE.md, and run it again
   until it says "Photos OK". This comes before publishing, so a round that can't be
   sent never shows up on her preview link.

   **Then build the preview.** `bun run preview:build "Preview — not the live site · round N"`.

7. **Publish the preview link** with the Artifact tool:
   - `file_path`: `dist-preview/index.html`
   - `root`: `dist-preview`
   - `files`: every other file under `dist-preview` mapped to itself, e.g.
     `{"angus-steer.jpg": "angus-steer.jpg", "photos/herd.jpg": "photos/herd.jpg", …}`.
     List them with `cd dist-preview && find . -type f ! -name index.html`.
   - `description`: "Elizabeth's design preview of thunderboltbeef.com, round N".
   - **The first time** (no `.handoff/state.json`): add `icon: "ranch"`. (The link's name
     comes from the page title, which the preview build sets to the banner label.) Save
     the URL it returns to `.handoff/state.json` as `{"previewUrl": "<url>"}`.
   - **Every round after that:** publish to the saved `previewUrl` so the link never
     changes. In a new conversation, read that artifact first (`action: "read"`). If a
     photo was removed since the last round, pass its path as `null` in `files`.
   - If there's no Artifact tool, tell her to let Max know. Use
     `--preview-url "none"` in step 8, and Max's side will make the preview link instead.

8. **Drop the round in Drive:**
   `bun run round pack --round N --notes .handoff/notes.md --preview-url "<url>"`
   - Add `--no-changes` when `git rev-list --count origin/main..design` prints `0`. That
     happens on round 0, the setup check; its notes can just say
     "Setup check, no design changes yet".
   - If it says the Drive folder wasn't found, it saved the round to her Desktop. Tell her
     to drag that round folder into `Thunderbolt Website/Rounds/` in Google Drive.

9. **Tell her what to send.** Give her the preview link and the Drive folder, and say
   it's ready for Max and Josh.
   - **The link only opens for people it's shared with.** The first time, tell her to
     open the preview link, use its Share menu, and add the email each of them signs in
     to Claude with. (Ask them if she doesn't know it; Josh needs a free claude.ai
     account.) It's the same link every round, so this is a one-time step. If she has the Gmail connector, offer to draft an email
   to them with the link and a two-line summary of the notes. Leave it as a draft; she
   sends it herself.
