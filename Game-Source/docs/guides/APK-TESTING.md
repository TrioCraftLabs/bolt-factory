# Bolt Factory 2.2 — Android APK test handoff

Current v2.2.0 test source. No APK or AAB is included. Android SDK and registry access remain unavailable here; compile and test on a separate machine. See [../releases/GUEST-PROFILE-v2.2.md](../releases/GUEST-PROFILE-v2.2.md) for native save and recovery tests.

## Local Windows APK build & verification

Build and verify the debug APK locally inside `Game-Source\` using Microsoft OpenJDK 21 (`D:\GameStudio\JDK21`), Android SDK (`D:\GameStudio\AndroidSDK`), and Gradle 8.14.3 (`D:\GameStudio\Gradle`).

1. Double-click `SETUP.bat` (or run `npm install`, `npm test`, and `npm run android:init` in PowerShell with `JAVA_HOME=D:\GameStudio\JDK21`).
2. Double-click `BUILD-APK.bat` (or run `npm run android:apk`).
3. Verify the generated debug APK metadata and web assets (optional):
   ```powershell
   python scripts/verify-apk.py android/app/build/outputs/apk/debug/app-debug.apk
   ```
4. The debug APK is output at `android\app\build\outputs\apk\debug\app-debug.apk` and copied by `BUILD-APK.bat` to `D:\GameStudio\APK\BoltFactory-v2.2.0-debug.apk`. No release signing keys are needed for debug APK testing.

See [../../LOCAL-BUILD.md](../../LOCAL-BUILD.md) for full Windows setup, offline rebuilds, signed AAB instructions, and troubleshooting.

## Physical phone: manual acceptance

Install the debug APK on a test device through Android Studio/ADB or the Android package installer (only allow installation from a trusted source). Verify the checksum against `apk-verification.json`. For an existing app with another signing key, don't uninstall unless you accept possible loss of local progress. Debug APK signing keys may differ between cloud runs.

| Check | Expected result | Result |
|---|---|---|
| Fresh launch offline | Menu opens, no ad blocks play | Not run |
| First 3 levels | Touch, hints, scores, toolbox sorting correct | Not run |
| Levels 13/14 | Pinned contacts and pivot release behave correctly | Not run |
| Levels 17/18 and showcase | Retaining locks, extraction and component animation correct | Not run |
| Back, Home, force-stop | Pause, save, resume and audio suspend correctly | Not run |
| Guest profile | Generated on first launch; same ID and progress after force-stop/relaunch; no manual backup controls | Not run |
| Native save / device transfer | Native snapshot survives WebView clearing; OS backup or direct device transfer restores on another compatible device | Not run |
| Three free hints then decline bonus ad | No reward, play resumes | Not run |
| Full Google test rewarded ad | Exactly one bonus hint per attempt | Not run |
| Close ad early / no fill / offline | No bonus, normal play available | Not run |
| Standard campaign transitions | Interstitial only at eligible natural break | Not run |
| Expert mode | No ads or boosters | Not run |
| Privacy options | Applicable UMP form and choices work | Not run |
| Low-end device | Inspect frame time, CPU, memory, heat and responsiveness | Not run |
| Android 16 phone/tablet | Insets, buttons, orientation, navigation bars usable | Not run |

Use Google test IDs only. Test ads generate no revenue. Do not proceed to live AdMob or signed production AAB until real device checks pass and audience/privacy declarations are complete. See ANDROID-RELEASE.md for requirements and store preparation.

## Local validation of this handoff

86 Node tests passed, including simulated native saves and the manifest/plugin installation fixture. Offline web build passed. 2 Python fixture tests passed (APK metadata parsing and detecting missing/changed web assets). Workflow YAML parsed and emulator JS passed syntax checking. No actual APK signature, package metadata, emulator run or physical-device test has been verified here. The optional emulator test uses Android WebView debugging, not a production feature.
