# Changelog — Bolt Factory (`2.2.0` Production Upgrade)

## Changed
- Fixed `capacitor.config.json` `plugins.SystemBars.style` from `"LIGHT"` to `"DARK"` for readable light system-bar icons over Bolt Factory's `#1C232C` dark steel UI.
- Removed `@capacitor/assets`'s `16.7%` `<inset>` wrapper in `scripts/configure-android.mjs` so adaptive launcher backgrounds render full-bleed, added Android 13+ `res/drawable/ic_launcher_monochrome.xml`, and configured `#1C232C` `android:windowBackground` / `windowSplashScreenBackground` in `res/values/styles.xml`.
- Rebuilt `resources/` adaptive layers, splashes (`2732x2732`), Play Store `512x512` PNG icon, and `1024x500` feature graphic without edge antialiasing halos.
- Replaced raw Unicode icons (`⚙`, `‹`, `Ⅱ`, `↶`, `◇`, `＋`, `✓`) across `index.html` and `src/ui/controller.js` with an 8-symbol inline SVG sprite (`#bf-*`).
- Standardized compact-viewport controls in `styles/main.css` (`pauseBtn`, `.menu-buttons`, `.assembly-btn`, `.editor-fields`, `#editorChain` checkbox) to `>= 44px` tap targets (`0` `< 44px` failures across 10 viewports).
- Added `window.blur` / `window.focus` WebAudio & music suspend/resume handlers in `src/ui/controller.js`, styled `privacy.html` with a `48px` CTA button, excluded unused `assets/branding/` templates in `scripts/build-web.mjs`, and added configurable `PORT` + `.png`/`.webp` MIME types in `serve.mjs`.
- Added `tests/regression.test.js` (`90 / 90` passing tests) and generated `docs/production-upgrade/` + `google-play-publishing-kit/`.
