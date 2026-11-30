# Closed / Internal Testing Instructions — Bolt Factory (`v2.2.0`)

## Installation
- Sideload `BoltFactory-v2.2.0-debug.apk` onto Android 7.0+ (`API 24+`) phones or tablets, or upload a signed AAB to Google Play **Internal testing**.

## Verification Scenarios
1. **Launch, System Bars & Themed Icon:** Check light white status-bar clock/battery icons against the dark steel header, dark `#1C232C` cold-launch window background (zero white flash), full-bleed square adaptive icon, and Android 13+ themed monochrome icon.
2. **Core Disassembly & Physics:** Launch **Level 01**, unscrew matching bolts to fill toolboxes, watch released plates swing cleanly and drop into the recovery chute, and test **Undo**, **Hint**, and **Extra slot**.
3. **Offline Behavior & High Contrast:** Turn on Airplane Mode, verify Campaign/Workshop/Daily/Weekly/Showcase/Editor work without errors, toggle **High-contrast bolt symbols** in Settings, and verify symbol badges update immediately.
4. **Pause, Back Button & Focus Audio:** Press Android hardware back button during gameplay (opens Paused dialog), in Settings/Privacy Notice (steps cleanly back), on Menu (opens Exit prompt), and switch apps mid-run to confirm workshop music/SFX suspend cleanly.
