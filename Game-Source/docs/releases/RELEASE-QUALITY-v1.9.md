> Historical v1.9 notes only. Manual file backup/restore and Larger Text have been removed in v2.2. See GUEST-PROFILE-v2.2.md.

# Bolt Factory v1.9 — Release quality

## Scope

All 100 campaign levels, four handcrafted showcases, puzzle rules, score/reward economy, physics modules, music and existing artwork are unchanged. No advertising, native wrapper, account, network service or additional campaign levels were added. Version 1.9 adds an original precision-machined hex-drive brand mark, startup sequence, quality inspection celebration, accessibility options, and local save backups.

## Branding

`assets/images/launcher-mark.svg` is the original scalable emblem, used by the startup screen and home menu and as the browser favicon. `assets/branding/launcher-512.png` and `launcher-1024.png` are raster exports for future release preparation, not an Android adaptive-icon configuration. The older mark and all other original assets remain available. Branding is original vector artwork, not a third-party logo or asset. The startup sequence is skippable, lasts 1.45 seconds, and respects reduced-motion and Performance Mode preferences.

## Accessibility

Settings > High-contrast bolt symbols overlays large white symbols on dark discs, increases the contrast of toolbox/queue labels, and outlines exposed screws. Settings > Larger text increases instructional and status text. Existing keyboard navigation, screen-reader labels, independent sound/music/vibration switches and Performance Mode remain available. These options are cosmetic and do not affect geometry or scoring. Formal WCAG conformance and color-vision testing with real users are not claimed.

## Save backup and restore

1. Open Settings from Home or Pause, then Save backup & restore.
2. Export save (.json) to request a browser download. Keep a copy in your own storage.
3. Import save (.json) and choose a previously exported file. Inspect the number of campaign clears in the confirmation. Cancel to retain existing progress; Replace progress overwrites all local profile, active order and editor draft data, then returns Home.
4. Press Continue to resume an imported unfinished order. Editor draft is restored as well.

The versioned JSON includes settings, ratings, challenge records, cosmetics, campaign progress, active move history and the current editor draft. Imports are size-limited to 1 MiB, normalized by the existing profile reader, and replay-validated before storage writes. Failed writes attempt to restore the previous values. Backups are local, editable files, not authenticated cloud saves or anti-cheat records. Browser download behavior and storage persistence vary; keep an external copy. Import replaces rather than merges progress.

## Validation

- `npm test`: 68 tests passed (63 existing plus 5 release-quality tests). Existing campaign/showcase solvability tests remain in the suite.
- Chromium in-memory standalone-page checks: skip intro, accessibility settings, actual touch extraction, backup JSON export (captured Blob, download intercepted), invalid JSON rejection, cancel confirmation, active-run restore, four viewport sizes, four showcase touch clears, original cosmetic unlocks, normal-motion extraction and pause/resume. Simulated localStorage was used; no uncaught JS errors in these checks.
- Byte-for-byte comparison: all 16 existing asset files and all src/game modules match v1.8. Configuration changes only startup duration; original level definitions are unchanged.
- Physical-device frame rate, memory pressure, real file picker/download UX and native lifecycle are not tested. No Android APK/AAB exists in this release. Test on a low-end Android phone before publishing.

## Start

`npm start`, open http://127.0.0.1:8765. `npm test` runs regressions; `npm run preview` produces the self-contained playable file. No dependency installation is necessary.
