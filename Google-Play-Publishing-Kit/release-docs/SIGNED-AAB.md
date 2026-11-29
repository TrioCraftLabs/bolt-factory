# Signed AAB — release build instructions

Use the sibling `Game-Source/` directory in the complete v2.2 package. This kit does not contain a compiled APK/AAB or a keystore. Do not share passwords or private signing keys in chat, Git, or build logs. Current project dependencies: Capacitor 8.6.2, community AdMob 8.4.2. Native compilation remains unverified.

## Before building
- Pass the debug APK and device checks in `Game-Source/docs/guides/APK-TESTING.md`. Confirm package ID, version, and final release audience.
- For a production candidate, change `src/platform/ad-config.js` from `test` to either `off` (no app-initiated ad requests; assess SDK removal and actual data collection) or correctly configured `live` after AdMob approval, consent and audience verification. Do not submit Google sample ads as production monetization. Prefer off until real-device ad QA is complete. Do not change the live audience guard merely to pass validation.
- Complete the privacy policy, include the final in-app link, verify support details, and update Play declarations. Ensure the code and policy match. VersionCode must exceed any previous upload; this project's configure script derives it from package.json.

## Option A — Android Studio (recommended)
Install Node 22+, JDK 21, Android Studio and Android SDK platform/build-tools 36. Network is needed for npm/Gradle. Extract the source, then from its root:

```sh
npm install
npm test
npm run android:init
npm run android:sync
npm run android:open
```

Commit the generated package-lock.json after verifying dependency resolution. In Android Studio, wait for Gradle sync. Choose Build > Generate Signed App Bundle or APK > Android App Bundle. Select or create your upload keystore, choose release, then build. Use a strong unique password and keep an encrypted offline backup of the keystore and credentials. For an existing Play app, use its registered upload key (or approved replacement). Expected output: `android/app/build/outputs/bundle/release/app-release.aab` (check the actual Studio output).

## Option B — Local Gradle CLI bundle + `jarsigner` (Windows PowerShell)

Use Java 21 (`D:\GameStudio\JDK21`) to build the release bundle locally and sign a copy with your upload keystore stored in `D:\GameStudio\Keystore\`. Never save keystores or passwords inside the repository.

For a new app only, create an upload key once:

```powershell
& "D:\GameStudio\JDK21\bin\keytool.exe" -genkeypair -v `
  -keystore "D:\GameStudio\Keystore\bolt-factory-upload.p12" `
  -storetype PKCS12 -alias bolt-factory-upload -keyalg RSA -keysize 2048 -validity 10000
```

If a key already exists, do not generate another. Build the release bundle and sign a copy in `D:\GameStudio\AAB\`:

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:ANDROID_HOME = "D:\GameStudio\AndroidSDK"
$env:GRADLE_USER_HOME = "D:\GameStudio\Gradle"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

npm run android:sync
Push-Location android
.\gradlew.bat bundleRelease
Pop-Location

& "D:\GameStudio\JDK21\bin\jarsigner.exe" `
  -keystore "D:\GameStudio\Keystore\bolt-factory-upload.p12" `
  -signedjar "D:\GameStudio\AAB\BoltFactory-v2.2.0-release.aab" `
  "android\app\build\outputs\bundle\release\app-release.aab" bolt-factory-upload
& "D:\GameStudio\JDK21\bin\jarsigner.exe" -verify -verbose -certs "D:\GameStudio\AAB\BoltFactory-v2.2.0-release.aab"
& "D:\GameStudio\JDK21\bin\keytool.exe" -list -v -keystore "D:\GameStudio\Keystore\bolt-factory-upload.p12" -alias bolt-factory-upload
```

Alternatively, configure `android\keystore.properties` (gitignored) and `signingConfigs.release` in `android\app\build.gradle`, then run `BUILD-AAB.bat` (or `npm run android:aab`).

Check the signing result and certificate fingerprint, and compare to the registered Play upload certificate if applicable. Self-signed upload certificate warnings can occur; investigate unexpected signatures, missing entries or failed verification. Do not use apksigner to sign an AAB. Validate with the official bundletool (`java -jar bundletool-all.jar validate --bundle=bolt-factory-release.aab`, substituting the downloaded jar path) and inspect the final package, manifest, API target, permissions, ad config and assets. APK installation still requires APKs generated from the bundle, or Play internal testing; an AAB is not directly installable.

## Upload and test
Enroll in Play App Signing and upload your signed AAB to internal testing in Play Console. Verify installation/update, pre-launch report and device performance. Complete account-specific closed testing requirements and production review. No debug APK or unsigned AAB should be uploaded as the production release.

Official documentation: https://developer.android.com/studio/publish/app-signing ; https://developer.android.com/build/building-cmdline ; https://support.google.com/googleplay/android-developer/answer/9859348
