# Bolt Factory — Test & QA Report

## 1. Automated Unit, Simulation & Regression Suite (`npm test`)

Command: `npm test` (`node --test tests/*.test.js`)  
Result: **90 / 90 PASS** (`0` failed, `0` skipped, `3918.81 ms`)

- Preserves all **86 / 86** baseline tests covering Android ads/UMP consent, native Android save storage/backup migration/SSAID isolation, 100 generated campaign orders + solvers, daily/weekly orders, level editor validation, rigid-body plate physics, chute contact impulses, showcase puzzles, and audio/gesture rules.
- Adds 4 regression tests in `tests/regression.test.js` verifying `SystemBars.style === 'DARK'`, full-bleed `<adaptive-icon>` XML without `inset="16.7%"`, `ic_launcher_monochrome.xml`, `#1C232C` splash theme background, inline SVG sprite (`#bf-*`), `window.blur`/`focus` WebAudio suspend hooks, and `assets/branding/` bundle exclusion.

## 2. Multi-Viewport Headless Chromium CDP QA (`bf_after_qa.py`)

Verified across **10 viewports**: `320x568`, `360x640`, `360x800`, `375x667`, `390x844`, `412x915`, `430x932`, `768x1024`, `1280x720`, `1920x1080` (`menu` & `game` on all 10 + `levels`, `workshop`, `achievements`, `editor`, `settings`, `privacy`, `pause` on `390x844`):
- **Horizontal Overflow (`overflowX`):** `false` across all viewports/screens.
- **Undersized Touch Targets (`< 44x44` px):** `[]` across all viewports/screens (down from 8 failures on `320x568`).
- **Functional E2E Flow (`390x844`):**
  - Privacy Notice modal (`privacyTitle: "Privacy notice"`) opens inline without leaving `index.html`.
  - Settings persistence: toggling Sound effects Off survives full `Page.reload()` (`soundPersisted: true`), restored cleanly afterward.
  - Real touch disassembly: 3 touch taps extracted exposed bolts (`scoreAfter3Extractions: "20"`, `boltsLeftAfter3: "4"`), visual plate swung cleanly around its remaining pin, `#hintBtn` highlighted a valid fastener (`hintHighlighted: true`), `#undoBtn` reversed the extraction (`boltsLeftAfterUndo: "5"`), and `#pauseBtn` opened Paused modal.
  - Runtime exceptions: `0`.

## 3. Android Build & Binary Verification

- `npm run android:sync`: Exited `0` (synced `@capacitor/app@8.1.2`, `@capacitor-community/admob@8.4.2`).
- `npm run android:apk` -> `D:\GameStudio\APK\BoltFactory-v2.2.0-debug.apk`:
  - Size: `20,178,275` bytes | SHA-256: `54130FB320B8093C379D4476C4A496FB7009C37EBD94322A61B56C7E80EF67AD`
  - `apksigner verify`: Verified (APK Signature Scheme v2)
  - `zipalign -c -P 16 -v 4`: `Verification successful`
  - `aapt2 dump badging`: `package: name='com.boltfactory.game' versionCode='20200' versionName='2.2.0'`, `minSdkVersion:'24'`, `targetSdkVersion:'36'`, `compileSdkVersion='36'`
- `.\gradlew.bat bundleRelease` -> `android\app\build\outputs\bundle\release\app-release.aab`:
  - `:app:lintVitalRelease` & `bundleRelease`: **BUILD SUCCESSFUL**
  - Size: `14,397,617` bytes | SHA-256: `13861CD8B53D1C8477C090FDFC6E1618CBD9754793A1DF03A623770D462EEF3B`
  - ELF 16 KB alignment (`arm64-v8a` & `x86_64` `libnative_ui_png.so`): `p_align = 16384` (`16KB_OK = True`)
- **Not Verified Yet (Hardware/Signing):** No upload keystore in `D:\GameStudio\Keystore\`; no physical Android device or emulator/AVD connected on host.
