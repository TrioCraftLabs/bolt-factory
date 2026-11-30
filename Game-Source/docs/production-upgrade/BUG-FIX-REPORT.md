# Bolt Factory — Bug Fix Report

## Fixed Issues

1. **`BF-01` — Adaptive Icon `inset="16.7%"` Bug, Missing Monochrome Icon & Launch Window Background**
   - Rewrote `scripts/configure-android.mjs` to emit full-bleed `<adaptive-icon>` definitions without `@capacitor/assets`'s `16.7%` `<inset>` shrinkage, and wired `android/app/src/main/res/drawable/ic_launcher_monochrome.xml` (`<monochrome>`) for Android 13+ themed launchers.
   - Set `android:windowBackground="#1C232C"` and `windowSplashScreenBackground="#1C232C"` in `res/values/styles.xml`.

2. **`BF-02` — Inverted Capacitor 8 `SystemBars` Style (`LIGHT` on Dark UI)**
   - Fixed `capacitor.config.json` `plugins.SystemBars.style` to `"DARK"` so Android draws legible light status-bar icons over Bolt Factory's `#1C232C` background.

3. **`BF-03` — Compact Phone Touch Target Collisions**
   - Resolved all `< 44px` hit boxes across `320x568` menu/game (`pauseBtn`, `.menu-buttons`, `.assembly-btn`, `.editor-fields`, `#editorChain`).

4. **`BF-04` — Window Blur Audio Suspend & Unicode Glyphs**
   - Added `window.blur` (`music.update(profile.music, false); suspendAudio();`) and `window.focus` (`syncMusic`) listeners in `src/ui/controller.js`.
   - Replaced UI toolbar/certificate Unicode glyphs with vector SVGs (`#bf-*`).

5. **`BF-05` — Unreferenced Web Assets & Dev Server Support**
   - Updated `scripts/build-web.mjs` to exclude unused launcher PNG templates (`assets/branding/`) and `assets/audio/README.txt` from `www/`.
   - Added configurable `PORT`, `.png`/`.jpg`/`.webp` MIME types, and stream error handling to `serve.mjs`.
