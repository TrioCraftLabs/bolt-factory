# Rivet & Bolt: Screw Sort — Precision Works | v2.3.0

Modular HTML5 mechanical sorting puzzle with 100 validated campaign orders across five chapters, Standard/Blitz/Expert modes, daily and weekly factory orders, four handcrafted showcase puzzles, 12 Workshop machines, Custom Bench editor, and Capacitor Android integration (`@capacitor-community/admob`).

## Run and test

Use Node.js 22+.

```sh
npm start
# Open http://127.0.0.1:8765
npm test
```

See [LOCAL-BUILD.md](LOCAL-BUILD.md) for local Windows Android APK and signed AAB build steps (`SETUP.bat`, `BUILD-APK.bat`, `BUILD-AAB.bat`, `OPEN-ANDROID.bat`).

## Structure

- `index.html` — game screens, SVG sprite icons, and controls
- `privacy.html` — standalone privacy policy page
- `styles/main.css` — industrial workbench UI and responsive layout
- `src/` — game simulation, contact physics, renderer, audio, i18n, storage, and AdMob adapters
- `assets/` — audio loops and vector marks
- `resources/` & `native/` — Android launcher/splash icons and `BoltSavePlugin` bridge
- `scripts/` — local HTTP server, web bundler (`www/`), and Capacitor APK/AAB helpers
- `tests/` — automated Node.js unit tests (`npm test`)
- `android/` — Capacitor Android project
