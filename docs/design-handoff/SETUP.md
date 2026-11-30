# Elizabeth's Claude setup — Thunderbolt Ranch website

Takes about 30 minutes, mostly waiting on downloads. At the end your Mac can run the
Thunderbolt Ranch website, Claude can redesign it with you, and one command sends your
work to Max and Josh for review. Nothing you do here can change the live site.

## Before you paste the prompt (by hand, ~10 minutes)

1. **Install Claude.** Download the Mac app from <https://claude.ai/download>, drag it to
   Applications, open it and sign in with your own Claude account (Pro or Max plan).
2. **Install Homebrew.** It needs your Mac password, which Claude can't type for you.
   Open **Terminal** (Cmd+Space, type "Terminal"), paste this line and press Return:
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
   Enter your Mac password when asked (nothing shows as you type; that's normal). If a
   window asks to install the "command line developer tools", click **Install** and wait.
   When Homebrew finishes, copy and run the two "Next steps" lines it prints (they start
   with `echo` and `eval`).
3. **Accept Max's shared folder.** Max shares a Google Drive folder called
   **Thunderbolt Website** with you. Open <https://drive.google.com>, go to
   **Shared with me**, right-click **Thunderbolt Website** → **Organize** →
   **Add shortcut** → **My Drive**. (This lets your Mac sync it.)
4. In the Claude app, open the **Code** tab, pick your home folder (the one with your
   name), and paste everything in the box below.

During the run you'll be asked to sign in to Google Drive once and to connect Gmail and
Dropbox yourself. Claude never types your passwords.

---

## The prompt (copy everything between the lines)

````text
Set up this Mac so I can redesign the Thunderbolt Ranch website with you. I do marketing
and design, not engineering, so explain anything you need from me in plain English. Work
through the phases in order, run long installs in the background, and after each phase
tell me in one line what got done. If an optional piece fails, work around it and tell me
rather than stopping.

Rules for the whole setup: never type my passwords, never create accounts for me, never
send an email or message for me, and never push anything to GitHub.

PHASE 0 — Check
- Run: sw_vers; uname -m; echo $HOME; which brew; xcode-select -p
- If brew is missing, stop and tell me to finish the Homebrew step in the instructions.
- If xcode-select -p fails, run xcode-select --install, tell me to click Install in the
  window that appears, and wait for me to say it's done.

PHASE 1 — Tools (Homebrew)
- brew update, then:
  brew install git node oven-sh/bun/bun exiftool
- Make sure ~/.zprofile has the Homebrew shellenv line so new terminals find these tools.
- Verify git, node, npx, bun and exiftool each print a version. (sips, for resizing
  photos, is built into macOS.)
- Google Drive for Desktop needs my password to install, so I do it by hand. If
  /Applications/Google Drive.app is missing, tell me to download it from
  https://www.google.com/drive/download/, open the installer, and sign in with my Google
  account, allowing anything macOS asks for. Wait for me to say done. Then confirm the
  shared folder is there:
  ls -d ~/Library/CloudStorage/GoogleDrive-*/"My Drive/Thunderbolt Website"
  If it isn't, remind me of the "Add shortcut to My Drive" step and check again.

PHASE 2 — Claude design and marketing skills
- If `claude` isn't on PATH, install the command-line tool: npm install -g @anthropic-ai/claude-code
- Design skills (installed for every project):
  npx -y skills add anthropics/skills -g -a claude-code -s frontend-design -y
  npx -y skills add pbakaus/impeccable -g -a claude-code -s '*' -y
  npx -y skills add Leonxlnx/taste-skill -g -a claude-code -s '*' -y
  npx -y skills add jakubkrehel/make-interfaces-feel-better -g -a claude-code -s '*' -y
  npx -y skills add petergyang/no-ai-slop -g -a claude-code -s '*' -y
  If a flag isn't recognized, check `npx skills add --help` and adjust.
- Anthropic's marketing and design plugins:
  claude plugin marketplace add anthropics/knowledge-work-plugins
  claude plugin install marketing@knowledge-work-plugins
  claude plugin install design@knowledge-work-plugins
- Spot-check that these skills exist: frontend-design, impeccable, polish, critique,
  typeset, layout, adapt, design-taste-frontend, no-ai-slop.

PHASE 3 — The Thunderbolt Ranch website
- git clone https://github.com/maxfinkassistant/thunderbolt-ranch.git ~/thunderbolt-ranch
- In ~/thunderbolt-ranch:
  git config user.name "Elizabeth (Thunderbolt design)"
  git config user.email "design@thunderboltbeef.com"
  git switch -c design origin/main
  bun install --frozen-lockfile
- Read ~/thunderbolt-ranch/CLAUDE.md. It has the rules for my design work: what I can
  change, what stays with Max, how photos are handled and how I send work for review.
- If ~/thunderbolt-ranch/.claude/skills/send-for-review/SKILL.md doesn't exist yet, Max
  hasn't finished the review kit: tell me that, skip to PHASE 4, and when I later say
  "continue setup", first get his latest code (cd ~/thunderbolt-ranch && git fetch origin
  && git rebase origin/main), then come back and finish PHASE 3.
- Run: bun run round next. It should print just a number. If it also says the Drive
  folder wasn't found, the shared folder isn't syncing yet: go back to the Google Drive
  step.

PHASE 4 — Connectors I add myself (tell me, don't do)
Give me a short checklist for the Claude app → Settings → Connectors, signed in as me:
- Gmail — so you can draft emails to Max and Josh (drafts only; I send them myself) and
  read their feedback when I ask.
- Dropbox — so you can find and pull my photos from my own Dropbox.
- Google Drive (optional) — so you can search Drive files I point you to.
Wait for me to say they're connected.

PHASE 5 — Move to the website folder
The website's own rules and its /send-for-review command only load in a Code session
opened in the website folder, and the connectors only load in a new session. So tell me
to open a new Code session with the folder ~/thunderbolt-ranch selected, and to paste
this one line:
  Finish my setup: follow PHASE 6 in docs/design-handoff/SETUP.md
That's the end of this session's work.

PHASE 6 — Check everything and show me the site (in the ~/thunderbolt-ranch session)
- Start the site preview (preview_start, server name christensen-ranch) and show me the
  home page.
- Check that you have the Artifact tool (try listing my artifacts). It's how my previews
  get shared. If you don't have it, tell me to let Max know; that's fine, but he needs
  to know.
- Check that the Gmail and Dropbox connectors respond (search my Gmail for one recent
  email; list my Dropbox's top folder). Read only; don't change anything.
- Run /send-for-review as "round 0", a setup check with no design changes. It creates my
  preview link and tells me to send it to Max and Josh.
- Give me a ✅/❌ table: Homebrew, Xcode tools, git, node, bun, exiftool, Google Drive
  plus the shared folder, the skills above, the marketing and design plugins, the website
  folder on the design branch, the site preview running, the Artifact tool, Gmail,
  Dropbox, round 0 sent. Fix any ❌ you can.
- End with how I use this day to day, in five short lines:
  1. Open the Code tab in the thunderbolt-ranch folder.
  2. Say what you want changed; the site preview updates as we work.
  3. New photos: put them in the Drive "Thunderbolt Website/Photos" folder, or tell
     Claude which Dropbox folder they're in.
  4. When a round is ready, say /send-for-review.
  5. Send the link it gives you to Max and Josh. Nothing goes live until Max pushes it.
````
