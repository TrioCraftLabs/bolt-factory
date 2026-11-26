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

## Option B — cloud unsigned bundle, local signing (no Android Studio needed for signing)
The optional `android-release-unsigned.yml` in this kit is a drop-in GitHub Actions workflow. It is already installed in `.github/workflows/android-release-unsigned.yml` inside the included game source repository, after completing configuration above. It builds a release bundle and uploads the unsigned artifact only; no private keys are sent to GitHub. It refuses test ads. The workflow has not run here. Download the unsigned AAB after a successful run. JDK 21 is enough for signing locally. For a new app only, create an upload key:

```sh
keytool -genkeypair -v -keystore bolt-factory-upload.p12 -storetype PKCS12 -alias bolt-factory-upload -keyalg RSA -keysize 2048 -validity 10000
```

Prompts request passwords and certificate information; fill in locally. Save the keystore outside the repository. If a key already exists, do not generate another. Sign a copy with the registered upload key and alias (adjust paths/alias as needed):

```sh
jarsigner -keystore bolt-factory-upload.p12 -signedjar bolt-factory-release.aab app-release.aab bolt-factory-upload
jarsigner -verify -verbose -certs bolt-factory-release.aab
keytool -list -v -keystore bolt-factory-upload.p12 -alias bolt-factory-upload
```

Check the signing result and certificate fingerprint, and compare to the registered Play upload certificate if applicable. Self-signed upload certificate warnings can occur; investigate unexpected signatures, missing entries or failed verification. Do not use apksigner to sign an AAB. Validate with the official bundletool (`java -jar bundletool-all.jar validate --bundle=bolt-factory-release.aab`, substituting the downloaded jar path) and inspect the final package, manifest, API target, permissions, ad config and assets. APK installation still requires APKs generated from the bundle, or Play internal testing; an AAB is not directly installable.

## Upload and test
Enroll in Play App Signing and upload your signed AAB to internal testing in Play Console. Verify installation/update, pre-launch report and device performance. Complete account-specific closed testing requirements and production review. No debug APK or unsigned AAB should be uploaded as the production release.

Official documentation: https://developer.android.com/studio/publish/app-signing ; https://developer.android.com/build/building-cmdline ; https://support.google.com/googleplay/android-developer/answer/9859348
