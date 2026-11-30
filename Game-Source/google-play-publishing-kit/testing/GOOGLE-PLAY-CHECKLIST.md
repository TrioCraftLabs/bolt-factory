# Google Play Pre-Submission Checklist — Bolt Factory (`v2.2.0` / `20200`)

- [x] Application ID unique (`com.boltfactory.game`).
- [x] `minSdkVersion 24`, `targetSdkVersion 36`, `compileSdkVersion 36`.
- [x] 16 KB ELF page-size alignment verified (`libnative_ui_png.so` `arm64-v8a` & `x86_64`: `16384`).
- [x] `:app:lintVitalRelease` and `:app:bundleRelease` succeed with 0 errors.
- [x] Fixed `SystemBars` (`DARK`), full-bleed adaptive icons (removed `16.7%` `<inset>`), Android 13+ `<monochrome>`, and `#1C232C` splash background.
- [x] Store assets generated (`512x512` PNG icon, `1024x500` feature graphic, `5` phone screenshots `1170x2532`).
- [x] Automated unit, physics, solver & regression suite (`90 / 90`) and 10-viewport CDP QA passed.
- [ ] **[BLOCKED]** Supply authorized upload keystore (`D:\GameStudio\Keystore\`), configure `keystore.properties` + `signingConfigs.release`, and sign release AAB.
- [ ] **[OWNER ACTION]** Replace Google AdMob demo IDs with reviewed production IDs and host public Privacy Policy URL.
- [ ] **[NOT TESTED]** Verify `BoltFactory-v2.2.0-debug.apk` on physical Android device(s).
