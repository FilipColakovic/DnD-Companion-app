# DnD Companion web

Build in PowerShell at the repository root with JDK 25 and Maven. The build reuses cached dependencies when available. Run the preview with Node.js 24.

```powershell
.\scripts\Build-Web.ps1 -JavaHome "$HOME\.jdks\openjdk-25"
node web/preview.cjs
```

Open [the local preview](http://127.0.0.1:4173) in a browser on the same computer. Stop it with Ctrl+C. Opening the HTML directly from disk will block module or catalog loading.

## ChatGPT Sites

Use the existing private Site checkout with its original project ID and D1 binding `DB`. After building the web app, run `node web/stage-site.mjs <path-to-Vinext-checkout>` from the project root. This copies the allowlisted browser files, server routes, schema and Drizzle migrations. Build and publish that checkout with ChatGPT Sites. The static ZIP and local preview run independently with browser-only saves.

Use a separate local Vinext starter for testing. Run the Sites build, apply pending migrations from `drizzle/` to local D1 as described in the starter README, and run `npm start -- --port 8793` there. In the main repository run `node web/test-sync.cjs` against that loopback Worker. The tests simulate two browser profiles and two accounts with disposable data. Keep personal character files and SQLite databases outside the Site checkout.

## Characters

- New web characters start with unassigned abilities. Tap a Standard Array value and then an ability, or type a base score. Clearing the field releases the value. Calculations temporarily use 10 for unset scores. Existing numeric scores are preserved.
- The sheet counts feat choices from the active class progression, subtracting manually equipped feats and their copies. Background, species and class-granted features do not spend these choices. Equip a feat in Feats and finish its specific options in Character choices.
- In Combat display, toggle equipment, dice and the log separately. These preferences stay on this browser. Quick reference shows abilities and grouped skills.
- When concentrating, enter a physical Constitution save total or roll in the prompt before applying damage. Cancelling leaves HP unchanged. End Innate Sorcery in Class resources when its duration expires at the table.

- Export a character in the desktop app and choose **Import JSON** on the web roster. Use **Manage → Export JSON** to go back. Imports create independent characters.
- Open the same private Site with the same ChatGPT account on each device. The header shows **Pending**, **Synced** or an error. Tap it to check immediately. While the app is open, edits queue locally if connectivity drops. Reconnect before closing or clearing browser storage. A fresh launch requires a connection to verify the account.
- If two devices change one character, the version already on the server keeps its identity. The other version appears as **Conflict copy**. Review both and rename the copy via Manage to clear the label. An outdated delete request cannot erase a newer edit.
- **Save options → Lock save** protects a checkpoint. Return to Characters to discard experiments. Unlocking commits the current changes.
- The web interface covers character editing, choices, skills, feats, backgrounds, casting, Metamagic, class resources and combat rolls. Windows-specific windows, print layouts, milestone previews and the full desktop dice tray remain desktop features.

## Verification

Run `scripts/Verify-Web.ps1` with the same JDK arguments and Node.js 24. It uses Brave on Windows by default. Pass `-BrowserPath` with a Chromium browser executable to override it. Use `-Maven` to select a specific mvn.cmd.

The script builds the bundle, creates synthetic desktop exports, runs the compiled browser rules, checks both JSON round trips on the JVM and exercises a new browser profile. Screenshots and temporary fixtures are written under `target/`. Use `scripts/Verify.ps1` separately for the desktop checks.
