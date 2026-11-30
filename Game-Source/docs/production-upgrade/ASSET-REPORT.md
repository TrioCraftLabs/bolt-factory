# Bolt Factory — Asset & Packaging Report

## Original Gameplay Art Preserved
- Chapter illustrations, workbench SVG machines (`machine-compressor.svg`, `machine-robot.svg`, `machine-turbine.svg`), showcase SVG diagrams (`showcase-1..4.svg`), `bolt-factory-mark.svg`, `launcher-mark.svg`, and precision loop music (`precision-loop.ogg` / `precision-loop.mp3`) — preserved intact.

## Upgraded & Generated Production Assets
| Asset | Purpose | Specs & Verification |
|---|---|---|
| `resources/icon-background.png`, `icon-foreground.png`, `icon-only.png` | Full-bleed dark brushed steel background (`#131A22`–`#2A3643`), isolated circular brass cog + hex bolt adaptive foreground, zero white edge artifacts | `1024x1024` PNGs regenerated into `res/mipmap-*` via `@capacitor/assets`. |
| `resources/splash.png`, `resources/splash-dark.png` | Android splash screens & Android 12 launch mark | `2732x2732` PNG (`606,465` bytes); dark steel radial glow + gold-trimmed precision emblem inside 66% center safe zone. |
| `android/app/src/main/res/drawable/ic_launcher_monochrome.xml` | Android 13+ monochrome launcher icon | `108dp` VectorDrawable 8-tooth precision gear with hex socket (`24..84` safe zone). |
| `google-play-publishing-kit/store-listing/app-icon-512.png` | Google Play Store high-res icon | `512x512` full-bleed steel square PNG (`168,511` bytes, clean zero-fringe corners). |
| `google-play-publishing-kit/store-listing/feature-graphic-1024x500.png` | Google Play Feature Graphic | `1024x500` PNG (`157,175` bytes) featuring brass hazard stripe motif, workbench emblem, and highlight pills. |
| `google-play-publishing-kit/store-listing/screenshots/01..05.png` | Google Play phone screenshots | 5 real `1170x2532` PNG captures (`390x844 @ 3x` DPR) of Main Menu, Active Bench Physics, Orders Grid, Workshop Machines, and Achievements. |

## Build Bundle Hygiene
- Excluded `assets/branding/` (`443 KB` unreferenced source PNGs) and `*.txt` notes from `www/` in `scripts/build-web.mjs` (`APK_BRANDING_LEAK: []` confirmed inside `BoltFactory-v2.2.0-debug.apk`).
