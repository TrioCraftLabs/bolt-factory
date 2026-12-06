# Bolt Factory — Local Windows Android Build Guide

This guide describes the local Windows 10 Pro (64-bit) Capacitor + Gradle build pipeline for **Bolt Factory** (`com.boltfactory.game`, version `2.3.0`).

## 1. Local Toolchain & Directories

- **Node.js / npm:** Node.js `22+` (verified on `26.1.0`, npm `11.13.0`)
- **Java:** Microsoft OpenJDK 21 (`D:\GameStudio\JDK21`) — **required for Gradle 8.14.3** (do not use Java 25)
- **Android Studio:** `D:\GameStudio\AndroidStudio`
- **Android SDK:** `D:\GameStudio\AndroidSDK` (API 36 / 37, Build-Tools 35.0.0 / 36.0.0 / 37.0.0)
- **Capacitor:** `8.6.2` (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`), `@capacitor/app` `8.1.2`, `@capacitor/assets` `4.0.0`, `@capacitor-community/admob` `8.4.2`
- **Gradle:** `8.14.3` (`D:\GameStudio\Gradle`, distribution `D:\GameStudio\Gradle\Distributions\gradle-8.14.3-bin.zip`)
- **Output & Keystore folders:**
  - Debug APKs: `D:\GameStudio\APK\BoltFactory-v2.3.0-debug.apk`
  - Signed Release AABs: `D:\GameStudio\AAB\BoltFactory-v2.3.0-release.aab`
  - Upload Keystores: `D:\GameStudio\Keystore\`

## 2. Local Java & SDK Environment (Per-Session PowerShell)

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:ANDROID_HOME = "D:\GameStudio\AndroidSDK"
$env:GRADLE_USER_HOME = "D:\GameStudio\Gradle"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
```

The provided `.bat` files configure these variables automatically for their own process without altering permanent Windows environment variables.

## 3. One-Click Batch Scripts (`Bolt-Factory\`)

- **`SETUP.bat`** — Installs npm dependencies if `node_modules` is missing, runs `npm test`, and initializes `android/` (`npm run android:init`).
- **`BUILD-APK.bat`** — Runs `npm test`, runs `npm run android:apk`, verifies `android\app\build\outputs\apk\debug\app-debug.apk`, and copies it to `D:\GameStudio\APK\BoltFactory-v2.3.0-debug.apk` and `APK\`.
- **`BUILD-AAB.bat`** — Validates release signing configuration (`android\keystore.properties` + `signingConfigs.release`), runs `npm run android:aab`, verifies the `.aab` signature, and copies it to `D:\GameStudio\AAB\BoltFactory-v2.3.0-release.aab`. Stops with instructions if release signing is not configured.
- **`OPEN-ANDROID.bat`** — Opens `android\` in Android Studio (`npm run android:open`).

## 4. npm Commands (`Bolt-Factory\`)

- `npm install` — Install Capacitor and AdMob dependencies (first-time setup).
- `npm test` — Run all automated Node.js unit tests (`tests/*.test.js`).
- `npm run build` — Copy `src/`, `styles/`, `assets/`, `index.html`, and `privacy.html` into `www/`.
- `npm run android:init` — Build `www/`, initialize `android/` (only if absent), configure local Gradle 8.14.3 wrapper, apply manifest/AdMob/version/BoltSavePlugin configuration, generate icons/splashes from `resources/`, and run `npx cap sync android`.
- `npm run android:sync` — Rebuild `www/`, apply `scripts/configure-android.mjs`, and run `npx cap sync android`.
- `npm run android:open` — Open `android/` in Android Studio.
- `npm run android:apk` — Run `npm run android:sync`, verify Java 21 + Android SDK, and compile `android\app\build\outputs\apk\debug\app-debug.apk`.
- `npm run android:aab` — Run `npm run android:sync` and compile a verified signed release AAB (only when release signing is configured).

## 5. Offline Rebuilds After Dependency Caching

Once `npm install` and the first Gradle build have populated `node_modules\` and `D:\GameStudio\Gradle\caches\`, subsequent runs of `npm run android:apk` or `BUILD-APK.bat` use the local Gradle ZIP (`file:///D:/GameStudio/Gradle/Distributions/gradle-8.14.3-bin.zip`) and cached dependencies offline. Pass `--offline` to `gradlew.bat` if you need strict offline Gradle verification.

## 6. Generating a Signed Release AAB & Keystore Backup

1. **Before releasing:** Switch `src/platform/ad-config.js` from `test` to `off` or approved `live`, update `privacy.html`, and bump `version` in `package.json` if needed (`npm run android:sync` updates `versionCode` / `versionName`).
2. **Android Studio (recommended):** Run `OPEN-ANDROID.bat` (or `npm run android:open`), confirm **Gradle JDK** is `D:\GameStudio\JDK21`, then select **Build > Generate Signed Bundle / APK... > Android App Bundle**, select or create your upload keystore inside `D:\GameStudio\Keystore\`, choose **release**, and save to `D:\GameStudio\AAB\BoltFactory-v2.3.0-release.aab`.
3. **CLI alternative (`jarsigner`):** Build an unsigned bundle (`cd android && .\gradlew.bat bundleRelease`), sign a copy with `D:\GameStudio\JDK21\bin\jarsigner.exe`, verify with `jarsigner -verify -verbose -certs`, and save to `D:\GameStudio\AAB\BoltFactory-v2.3.0-release.aab`.
4. **Backup:** Store encrypted offline backups of your `.jks`/`.p12` upload keystore and passwords. Never commit keystores, passwords, or `keystore.properties` to Git.

## 7. Physical Android Phone Testing

1. Enable **Developer options** and **USB debugging** on your Android device and connect via USB.
2. Install the debug APK:
   ```powershell
   & "D:\GameStudio\AndroidSDK\platform-tools\adb.exe" install -r "D:\GameStudio\APK\BoltFactory-v2.3.0-debug.apk"
   ```
   Or copy `BoltFactory-v2.3.0-debug.apk` to the phone and install it manually (allow **Install unknown apps** if prompted).
3. Test offline launch, touch extraction, back-button pause, guest profile persistence across force-stop, audio/vibration toggles, and test-mode AdMob behavior.

## 8. Troubleshooting Common Windows Errors

- **Gradle fails with `Unsupported class file major version` or Java 25 error:** Your shell is using Android Studio's embedded JBR (`Java 25`). Set `$env:JAVA_HOME = "D:\GameStudio\JDK21"` and prepend `%JAVA_HOME%\bin` to `PATH` (or use the `.bat` scripts).
- **`'C:\Program' is not recognized as an internal or external command`:** Fixed in `scripts/android-helpers.mjs` and `scripts/android-init.mjs` by executing `process.execPath` directly with `shell: false`.
- **`ANDROID_HOME` not found:** Set `$env:ANDROID_HOME = "D:\GameStudio\AndroidSDK"`.
- **Gradle tries to download distribution from internet:** Verify `D:\GameStudio\Gradle\Distributions\gradle-8.14.3-bin.zip` exists and matches SHA-256 `bd71102213493060956ec229d946beee57158dbd89d0e62b91bca0fa2c5f3531`.
- **Signature mismatch on `adb install`:** Uninstall the previous differently-signed debug build first (`adb uninstall com.boltfactory.game`) — note that uninstalling clears local app data.
