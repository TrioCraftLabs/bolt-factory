# Bolt Factory 2.2.0 — Android test release preparation

This update preserves all 100 campaign and four showcase puzzles, Workshop, custom editor, accessibility, audio and local save format. Android-only AdMob uses Google public test IDs by default. Browser gameplay remains ad-free. Native dependencies are declared, not vendored. The Android project is generated on the build machine; no compiled APK or signed AAB is supplied. No iOS integration.

## Requirements and build

Node.js 22+, JDK 21, Android Studio 2025.2.1 or newer, Android SDK platform 36 and build-tools 36.0.0, network access for npm and Gradle. Capacitor 8.6.2 (MIT), App 8.1.2, Assets 4.0.0, community AdMob 8.4.2 (MIT); Google SDK subject to its own terms. Versions checked 2026-11-25. Capacitor 8 supports Android API 24+; check generated Gradle and manifest. Google Play requires target API 36 for new apps and updates at this date. Test edge-to-edge layouts on Android 16, particularly tablets where OS may ignore orientation requests.

1. Extract the ZIP, open terminal in `Game-Source`.
2. `npm install` (first install creates package-lock.json; commit it for reproducibility).
3. `npm test`
4. `npm run android:init` — copies web assets, generates Android project, adds manifest metadata, version, portrait request, VIBRATE/INTERNET permissions, icons and splash resources, then syncs plugins.
5. `npm run android:apk` — syncs the project and runs assembleDebug. APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
6. Use `npm run android:open` to open Android Studio or `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` to install. A different debug signing key may require uninstalling the old build; that deletes local data. The APK is not a signed Play release.

Package ID: `com.boltfactory.game` (proposed; confirm it is available and permanent before publication). App version 2.2.0; versionCode 20200. If already published under a different package ID, preserve that ID before generating Android. Increment versionCode above any existing Play release. Original launcher artwork is used to generate adaptive icons and splash resources. API 36 may override portrait restrictions on large screens; the game is responsive.

### Local Windows build toolchain

Configure Java 21, Android SDK, and the local Gradle 8.14.3 cache in PowerShell (or run `SETUP.bat` / `BUILD-APK.bat` / `BUILD-AAB.bat` / `OPEN-ANDROID.bat` directly from `Game-Source/`):

```powershell
$env:JAVA_HOME = "D:\GameStudio\JDK21"
$env:ANDROID_HOME = "D:\GameStudio\AndroidSDK"
$env:GRADLE_USER_HOME = "D:\GameStudio\Gradle"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
```

- Debug APK output: `android\app\build\outputs\apk\debug\app-debug.apk` (copied by `BUILD-APK.bat` to `D:\GameStudio\APK\BoltFactory-v2.2.0-debug.apk`).
- Signed AAB output (when release signing is configured): `D:\GameStudio\AAB\BoltFactory-v2.2.0-release.aab`.
- See [../../LOCAL-BUILD.md](../../LOCAL-BUILD.md) for offline rebuilds, keystore backup, and Windows troubleshooting.

## AdMob test behavior

`src/platform/ad-config.js`: mode `test`, sample application ID `ca-app-pub-3940256099942544~3347511713`, rewarded `ca-app-pub-3940256099942544/5224354917`, interstitial `ca-app-pub-3940256099942544/1033173712`. Test ads pay no revenue. `off` disables ad requests. No web ads, banners, app-open ads or ads on exit. Only standard orders (not custom editor tests) can request one optional bonus hint per attempt after all three free hints are consumed. Reward grants a highlighted recommended bolt only; no score, currency, Workshop parts or perfect-star bypass. If no legal solution exists, no ad is requested. Expert mode has no ads or tools. Interstitial opportunities only on Next level / Play again after a standard campaign win, at least 3 standard campaign completions and 120 seconds from launch/last interstitial and last rewarded ad. No fill/decline leaves normal gameplay available. Successful hint use survives save and backup; an already-used hint does not reappear after reload. The ad count resets on app restart (conservative session gating). The UMP consent update is initiated on entering the main menu, before native SDK initialization; if offline, an explicit later hint or privacy request can retry. Settings exposes the privacy form when required. Native show callbacks must settle before UI resumes; no fabricated reward if SDK fails. If a native callback never arrives, collect logcat and restart the app; no arbitrary timer is used to resume under a visible ad.

## Before live ads

1. Create the separate Android app in AdMob and create a rewarded and interstitial ad unit. Verify app readiness and store linking, app-ads.txt if required, and the actual target audience. Default live-mode guard requires explicit non-child-directed and non-under-age-of-consent review. For mixed/child audiences do not enable live mode until appropriate age screening, SDK eligibility and Families compliance are implemented and reviewed. A General ad-content rating alone is not child-policy compliance.
2. Publish regional UMP privacy messages in AdMob Privacy & messaging. Test consent grant, denial, withdrawal and geography on real devices. Use designated test devices for testing your own ad units; never click live ads. The default uses sample IDs only. Once approved, set actual IDs, audienceReviewed true and mode live in `src/platform/ad-config.js`; the manifest is synchronized from that file. No private credentials belong in source. `npm run android:sync` and rebuild.
3. Publish an accurate privacy policy on a public HTTPS URL, with the operator identity/contact, actual data processing and retention. The included privacy.html and in-game notice are development drafts, not a complete production policy. Complete Play Data safety (including SDK disclosures), target audience, Ads and IARC content rating; check permission/AD_ID declarations. No analytics or IAP integrations are added.
4. Android Studio → Build → Generate Signed App Bundle or APK → Android App Bundle → create/select upload keystore and release variant. Back up the keystore and passwords securely, enroll in Play App Signing, keep secrets outside Git. Output normally `android/app/build/outputs/bundle/release/app-release.aab`. Upload to an internal test track and review Play pre-launch reports. Complete any account-specific closed testing requirements before production. Verify that the signed bundle uses the final ID, target API and approved production ad configuration (or disable ads). Do not publish the debug APK or sample ads as a monetized release.

## Physical Android acceptance checklist

- Fresh install and launch with and without internet; no crashes, usable consent UI and offline game. Verify sample Ad label, no revenue.
- Check all controls around cutouts/navigation bars; portrait phone and tablet, 320px-width viewport, gesture navigation and system back. Test backgrounding mid-extraction and at results; verify saved state and audio pause, resume only by user where paused.
- Consume 3 hints, decline optional ad, cancel before completion, complete one test reward; no reward on failure and only one bonus per attempt. Try no fill, airplane mode, rapid tapping and loss of connectivity. Play 3+ orders, wait minimum interval and verify natural-break interstitial; no ads in Expert. Test native UMP privacy choices.
- Check normal gameplay with Android Studio profiler and real low-end devices: sustained frame times, CPU, memory, temperatures, startup, audio and device vibration. Target 60 FPS; not measured here. Verify automatic guest identity, persisted progress and native save recovery. Browser data does not automatically migrate into Android. Manual save import/export is removed.
- Review icons and Android 12+ splash appearance on real device. Store listing graphics and complete publisher policy must be reviewed before release.

## Validation in this package

77 automated tests passed (68 existing plus nine Android adapter/lifecycle/save tests). Existing solver checks cover the 104 puzzles. Chromium in-memory harness with a simulated native bridge checked reward cancellation/completion, one-use guard, pause/back, first-level completion and next-level navigation. Browser without bridge stays ad-free. Original game asset files and level definitions unchanged. Native XML fixture checked twice for ordinary and self-closing activity tags. Web build and standalone exporter succeed. Native SDK install, actual ad requests/consent dialogs, cloud build, compiled APK/AAB, actual Android file export and physical performance not verified: npm registry DNS and Android SDK unavailable in this environment.

## Official references
https://capacitorjs.com/docs/getting-started/environment-setup
https://github.com/capacitor-community/admob/releases
https://developers.google.com/admob/android/test-ads
https://developers.google.com/admob/android/privacy
https://developers.google.com/admob/android/privacy/play-data-disclosure
https://support.google.com/googleplay/android-developer/answer/11926878
https://support.google.com/googleplay/android-developer/answer/9893335

## Account-free save update
See [../releases/GUEST-PROFILE-v2.2.md](../releases/GUEST-PROFILE-v2.2.md) for native save migration, SSAID binding, automatic guest identity, Android system backup and required cross-device testing. Native Java compilation and actual device restore are still unverified.
