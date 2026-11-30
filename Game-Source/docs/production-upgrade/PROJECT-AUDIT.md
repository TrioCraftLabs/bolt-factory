# Bolt Factory (`com.boltfactory.game`) — Project Audit (Baseline `v2.2.0`)

**Package:** `com.boltfactory.game`  
**Version:** `2.2.0` (`versionCode 20200`)  
**Stack:** Vanilla HTML5 SVG + Custom Rigid-Body Physics (`src/game/rigid-body.js`, `contact.js`) + Capacitor `8.6.2` (`@capacitor/app@8.1.2`, `@capacitor-community/admob@8.4.2`)  
**Recovery Checkpoint:** `D:\GameStudio\.backups\Bolt-Factory-baseline-v2.2.0` (Git `HEAD` `c51ddc95975ed71180877b8ce1c79e409d6c21d4`)

---

## 1. Baseline Health Snapshot

| Check | Baseline Observation |
|---|---|
| Unit & Simulation Tests (`npm test`) | **86 / 86 PASS** (`12` `.test.js` suites) |
| `npx cap doctor` | `[success] Android looking great!` (`8.6.2`) |
| Baseline Debug APK | `APK/BoltFactory-v2.2.0-debug.apk` (`18,306,368` bytes) |
| SDK Versions (`aapt2`) | `minSdkVersion 24`, `targetSdkVersion 36`, `compileSdkVersion 36` |
| Merged Permissions | `INTERNET`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `AD_ID`, `ACCESS_ADSERVICES_*`, `WAKE_LOCK`, `FOREGROUND_SERVICE` |
| Headless Chromium Errors | `0` runtime exceptions across `320x568`–`1280x720` |
| Horizontal Overflow (`overflowX`) | `false` across all baseline viewports |
| Frame Pacing (`390x844`) | `60.0 FPS` avg (`16.67 ms` avg, `18.9 ms` max) |
| Touch Targets `< 44px` | Present on `320x568`: `levelsBtn`, `workshopBtn`, `dailyBtn`, `achievementsBtn`, `weeklyBtn`, `editorBtn`, `helpBtn` (`43px` height) and `pauseBtn` (`40x38px`) |

---

## 2. Prioritized Issue Tracker

### High Priority

- **BF-01 — Adaptive Launcher Icon `inset="16.7%"` Bug, Missing Monochrome Icon & Cold-Start Window Background**
  - `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` and `ic_launcher_round.xml` wrap `@mipmap/ic_launcher_background` and `@mipmap/ic_launcher_foreground` in `<inset android:inset="16.7%" />`, shrinking the background layer inside the launcher mask.
  - Missing `<monochrome>` drawable for Android 13+ themed home screen icons.
  - `res/values/styles.xml` lacks `android:windowBackground="#1C232C"` and `windowSplashScreenBackground="#1C232C"`, risked white/default frame flashes before the splash/webview renders.
  - `resources/splash.png` pastes a small rounded square onto flat `#1C232C` without radial lighting or framing tuned for Android 12+ inner safe circle bounds.

- **BF-02 — Inverted Capacitor 8 `SystemBars` Style on Dark Industrial Theme**
  - `capacitor.config.json` sets `"plugins": { "SystemBars": { "insetsHandling": "css", "style": "LIGHT" } }` even though `<meta name="theme-color" content="#1c232c">` and the primary app surface use dark steel navy `#1C232C`–`#272F39`. `"LIGHT"` instructs Android to paint dark status-bar icons against the dark chrome instead of crisp light icons (`"style": "DARK"`).

- **BF-03 — Sub-44dp Touch Targets on Compact Phones & Secondary Controls**
  - On `320x568` (`bf_baseline_qa.json`), `@media (max-height:620px)` / `@media (max-width:350px)` overrides collapse `pauseBtn` to `40x38px` and menu grid / help buttons to `43px` height (`< 44px`).
  - Additional secondary rules in `styles/main.css` (`1427`, `1612`, `1661`, `1685`, `1701`, `1742`) specify `32px`–`42px` heights on UI buttons.

### Medium / Low Priority

- **BF-04 — Raw Unicode UI Glyphs & Missing Window-Blur Audio Suspend**
  - `index.html` and `src/ui/controller.js` rely on raw Unicode characters (`⚙`, `‹`, `Ⅱ`, `↶`, `◇`, `＋`, `✓`) for primary navigation, pause, and gameplay tool icons rather than cohesive precision vector SVGs.
  - `controller.js` suspends WebAudio on `document.hidden` / `appStateChange`, but omits `window.blur`/`focus` handlers for Android WebView focus overlays.

- **BF-05 — Web Bundle Bloat & Local Dev Server Limitations**
  - `scripts/build-web.mjs` copies unreferenced large PNGs (`assets/branding/launcher-1024.png` `316 KB`, `assets/branding/launcher-512.png` `127 KB`) and `assets/audio/README.txt` into `www/assets/`.
  - `serve.mjs` hardcodes port `8765`, omits `.png`/`.webp` MIME types, and lacks read-stream error handling.
  - `google-play-publishing-kit/` (store `512x512` full-bleed PNG icon, `1024x500` feature graphic, store screenshots, signed/release worksheets) is not yet assembled.
