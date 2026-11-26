# Bolt Factory v2.2.0 — Complete source and Google Play publishing kit

This archive is organized into four folders. The original 100 campaign levels and 4 showcase puzzles, physics, audio, graphics, and existing AdMob test configuration are preserved.

| Folder | Contents |
|---|---|
| `Game-Source/` | Complete editable game and Android generation source, native Java save bridge, backup XML, original assets, Node tests, APK and AAB workflows, documentation (`docs/`), and release instructions |
| `Google-Play-Publishing-Kit/` | App icon, feature graphic, eight screenshot candidates, updated English listing, privacy template, Data safety worksheet, Play Console and signing guides |
| `Playable-Web/` | Single offline HTML file (browser-only local saves) |
| `Validation/` | QA evidence (`evidence/`), test output (`reports/`), and Playwright verification scripts (`scripts/`) |

## Build Android
Open `Game-Source/` in VS Code. For GitHub, upload that folder's CONTENTS at repository root, including `.github/`. For local compilation use Node 22+, JDK 21, Android SDK 36 and network access.

```sh
npm install
npm test
npm run android:init
npm run android:apk
```

Expected APK: `android/app/build/outputs/apk/debug/app-debug.apk`. APK is not included. `npm run android:init` creates `android/`; generated `www/` is rebuilt by `npm run build`. Keep the source package ID `com.boltfactory.game` if already published, and preserve signing identity. Version 2.2.0 / versionCode 20200; increment above any previous Play upload.

## Save behavior
On first launch a random local guest player ID is generated and saved. Open Profile on the main menu to see it and your statistics. No online registration, login, game server or manual backup/restore feature. Existing progress migrates unchanged. Native Android storage retains the app-scoped SSAID binding and automatic system backup eligibility. A new phone can recover the guest profile only if Android restores a previous eligible snapshot or transfers the data. The guest ID and SSAID are not recovery credentials. Previously exported JSON files cannot be imported in this release. See [Game-Source/docs/releases/GUEST-PROFILE-v2.2.md](Game-Source/docs/releases/GUEST-PROFILE-v2.2.md).

## Release blockers
Actual native compilation, system-backup recovery and physical Android QA remain unverified. AdMob is in test mode. Complete publisher information, privacy policy, audience/consent review, actual ad configuration and signing before publishing. The included unsigned AAB workflow deliberately blocks test ads and draft privacy text. No keystore or production credentials are included.
