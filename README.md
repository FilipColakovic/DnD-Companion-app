# DnD Companion App

PHB 2024 companion for **Sorcerers** and **Fighters / Champion (levels 1–20)**. The Windows app uses Java 25, Swing and SQLite. The responsive browser version uses the same Java rules through TeaVM.

- **Characters:** create, open, rename, copy, search, campaigns, archive/restore, delete and JSON import/export.
- **Dashboard:** casting, class resources/actions, dice, equipment, Metamagic, spells, feats, backgrounds and character-choice reminders.
- Reversible feat benefits, protected saves, a cream Bauhaus theme and adjustable text size.

## Phone and browser

The private ChatGPT Site syncs your characters across browsers signed in to the same account. Wait for **Synced** before switching devices. Use JSON export/import to transfer Windows characters. Run `node web/preview.cjs` after building for a [local preview](http://127.0.0.1:4173) with browser-only saves. See [build, hosting and checks](web/README.md).

## Run in VS Code

1. Install **JDK 25** and the **Extension Pack for Java**.
2. Open this folder and let Maven finish importing.
3. Open `src/main/java/dndcompanion/Main.java` and click **Run**, or use **F5 → DnD Companion App**.

Main class: `dndcompanion.Main`. SQLite needs `--enable-native-access=ALL-UNNAMED` (included in the launch configuration).

## Verify / run from PowerShell

With JDK 25 on PATH or in `JAVA_HOME`:

```powershell
.\scripts\Verify.ps1
java --enable-native-access=ALL-UNNAMED -cp 'target/verification/classes;target/dependency/*' dndcompanion.Main
```

Verification resolves pinned SQLite/Jackson dependencies and uses disposable databases. Logs/previews stay under `target/`. Pass `-JavaHome 'C:\path\to\jdk-25'` to choose a JDK, or `-Headless` to explicitly skip desktop checks.

## Windows executable

Build on Windows with JDK 25:

```powershell
.\scripts\Package-Windows.ps1 -JavaHome 'C:\path\to\jdk-25'
```

Run `target/dist/DnD Companion/DnD Companion.exe`. Java is bundled; keep the whole folder together. Share `target/dist/DnD-Companion-1.0.0-windows.zip` and extract it before running. This creates a portable app, not an installer.

Packaged saves live in `%LOCALAPPDATA%\DnDCompanion\data`; use JSON export/import to transfer characters from the development version. Personal saves are not included in the ZIP.

## Saves

The app opens on **Characters**. Independent saves live in `data/characters.db`; an existing `data/character.db` is imported once and left untouched. Unlocked characters save when switching, exiting or committing. **Lock saved character** protects a checkpoint; locked experiments are discarded on exit or **Back to characters**. **Restore saved** returns to that checkpoint.

Copies and JSON imports receive new identities and start unlocked/unarchived. Text size is a global preference. JSON files use this app's format; D&D Beyond sync, accounts, other Fighter subclasses/classes and multiclass gameplay remain deferred. Combat triggers remain player-confirmed.

## Project details

`src/main/` contains code/resources; `src/test/` contains checks; `target/` is generated output.

[Project review (HR)](PROJECT_REVIEW.md) · [Architecture](ARCHITECTURE.md) · [Character choices](CHARACTER_CHOICES.md) · [Feat automation](FEAT_AUTOMATION.md) · [Spell audit](SPELL_RULES_AUDIT.md) · [Data licensing](SPELL_DATA_LICENSE.md)
