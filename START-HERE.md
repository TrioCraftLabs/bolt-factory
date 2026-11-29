# Bolt Factory v2.2.0 — Complete Source and Google Play Publishing Kit

This archive is organized into four folders. The original 100 campaign levels and 4 showcase puzzles, physics, audio, graphics, and existing AdMob test configuration are preserved.

| Folder | Contents |
|---|---|
| `Game-Source/` | Complete editable game, local Windows Android build system (`SETUP.bat`, `BUILD-APK.bat`, `BUILD-AAB.bat`, `OPEN-ANDROID.bat`), native Java save bridge, backup XML, original assets, Node tests, documentation (`docs/`), and [LOCAL-BUILD.md](Game-Source/LOCAL-BUILD.md) |
| `Google-Play-Publishing-Kit/` | App icon, feature graphic, eight screenshot candidates, updated English listing, privacy template, Data safety worksheet, Play Console and local signing guides |
| `Playable-Web/` | Single offline HTML file (browser-only local saves) |
| `Validation/` | QA evidence (`evidence/`), test output (`reports/`), and Playwright verification scripts (`scripts/`) |

## Build Android Locally on Windows

All Android compilation runs locally on Windows using Node.js 22+, Microsoft OpenJDK 21 (`D:\GameStudio\JDK21`), Android SDK (`D:\GameStudio\AndroidSDK`), Gradle 8.14.3 (`D:\GameStudio\Gradle`), and Capacitor 8.6.2.

Open `Game-Source\` and either double-click the batch files or run the commands in PowerShell:

- **`SETUP.bat`** — installs dependencies (if missing), runs `npm test`, and runs `npm run android:init`.
- **`BUILD-APK.bat`** — runs tests, builds the debug APK (`npm run android:apk`), and copies it to `D:\GameStudio\APK\BoltFactory-v2.2.0-debug.apk`.
- **`BUILD-AAB.bat`** — builds a signed release AAB (`npm run android:aab`) when release signing is configured and copies it to `D:\GameStudio\AAB\BoltFactory-v2.2.0-release.aab`.
- **`OPEN-ANDROID.bat`** — opens `Game-Source\android\` in Android Studio (`npm run android:open`).

PowerShell equivalent (inside `Game-Source\`):

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:ANDROID_HOME = "D:\GameStudio\AndroidSDK"
$env:GRADLE_USER_HOME = "D:\GameStudio\Gradle"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

npm install
npm test
npm run android:init
npm run android:apk
```

Expected debug APK: `Game-Source\android\app\build\outputs\apk\debug\app-debug.apk` (copied by `BUILD-APK.bat` to `D:\GameStudio\APK\BoltFactory-v2.2.0-debug.apk`). Keep package ID `com.boltfactory.game` if already published, and preserve your upload keystore in `D:\GameStudio\Keystore\`. Version `2.2.0` / `versionCode` `20200`. See [Game-Source/LOCAL-BUILD.md](Game-Source/LOCAL-BUILD.md) and [Game-Source/docs/guides/ANDROID-RELEASE.md](Game-Source/docs/guides/ANDROID-RELEASE.md).

## Save behavior

On first launch a random local guest player ID is generated and saved. Open Profile on the main menu to see it and your statistics. No online registration, login, game server or manual backup/restore feature. Existing progress migrates unchanged. Native Android storage retains the app-scoped SSAID binding and automatic system backup eligibility. A new phone can recover the guest profile only if Android restores a previous eligible snapshot or transfers the data. The guest ID and SSAID are not recovery credentials. Previously exported JSON files cannot be imported in this release. See [Game-Source/docs/releases/GUEST-PROFILE-v2.2.md](Game-Source/docs/releases/GUEST-PROFILE-v2.2.md).

## Release blockers

Actual system-backup recovery, live AdMob delivery, and physical Android QA remain to be verified on target devices. AdMob is currently in `test` mode. Complete publisher information, privacy policy, audience/consent review, actual ad configuration, and release signing before publishing to Google Play. No keystore or production credentials are included in source control.
