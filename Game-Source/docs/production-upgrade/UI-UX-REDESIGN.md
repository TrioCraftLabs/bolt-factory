# Bolt Factory — UI/UX Redesign Report

## Improvements Implemented

1. **Precision Vector Icon Sprite (`index.html`, `src/ui/controller.js`, `styles/main.css`)**
   - Replaced raw Unicode interface symbols across settings, home back buttons (`[data-home]`), pause button (`#pauseBtn`), gameplay tools (`#undoBtn`, `#hintBtn`, `#drillBtn`), and quality certificates (`✓`, `◇`) with a 8-symbol precision industrial SVG sprite (`#bf-gear`, `#bf-back`, `#bf-pause`, `#bf-undo`, `#bf-hint`, `#bf-slot`, `#bf-check`, `#bf-diamond`).
   - Styled `.ui-icon` cleanly alongside existing graphite, brushed satin steel, and machined brass tokens.

2. **48dp / 44px Minimum Mobile Touch Targets Across Compact & Standard Screens (`styles/main.css`)**
   - Removed `@media (max-height:620px)` size reductions that had dropped `pauseBtn` to `40x38px` and menu grid / help buttons to `43px` height on `320x568`.
   - Standardized `button.icon` to `44x44px` minimum, upgraded `.assembly-btn` from `32px` to `44px`, upgraded `.editor-fields input / select` and `.difficulty-field select` to `>= 44px`, and styled `.editor-check input` with a `44x44px` brushed steel/brass checkbox hit box.
   - Reduced `< 44px` target failures from `8` on `320x568` down to **0** across all `10` verified viewports (`320x568` through `1920x1080`).

3. **Dark Industrial Theme Parity (`capacitor.config.json`, `res/values/styles.xml`, `privacy.html`)**
   - Corrected `plugins.SystemBars.style` from `"LIGHT"` to `"DARK"` so status bar system icons remain white/crisp over the `#1C232C` header.
   - Added dark `#1C232C` `windowBackground` / `windowSplashScreenBackground` and upgraded standalone `privacy.html` with a 48px brass Return CTA.
