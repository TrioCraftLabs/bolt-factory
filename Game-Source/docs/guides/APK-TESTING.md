# Bolt Factory 2.2 — Android APK test handoff

Current v2.2.0 test source. No APK or AAB is included. Android SDK and registry access remain unavailable here; compile and test on a separate machine. See [../releases/GUEST-PROFILE-v2.2.md](../releases/GUEST-PROFILE-v2.2.md) for native save and recovery tests.

## Fastest route: GitHub Actions

1. Create a private GitHub repository `bolt-factory`. Extract the ZIP and upload the CONTENTS of the `Game-Source` folder at repository root (not an extra nested folder). Include `.github/workflows/android-debug.yml`. With Git installed, from the extracted directory: `git init`, `git add .`, `git commit -m "Bolt Factory Android QA"`, `git branch -M main`, `git remote add origin https://github.com/YOUR-USERNAME/bolt-factory.git`, `git push -u origin main`. Use your own repository URL and normal Git authentication; do not store credentials in the source. Use a new empty repository or handle existing Git history normally.
2. Actions > Bolt Factory Android test APK > Run workflow. Select the main branch. Leave `emulator_test` unchecked for the first APK build, or check it for the optional offline emulator smoke test. The emulator test uses a disposable emulator and clears that emulator's Bolt Factory app data. Never use it on a personal device.
3. The workflow installs dependencies, runs regression and verification unit tests, creates the Android project and generates the debug APK. It checks the signature, debug flag, package ID, version, SDK levels and byte-for-byte web asset contents. Download `bolt-factory-v2.2-android-debug-apk` and `apk-verification` from the run's Artifacts section. Extract the artifact ZIP to get `app-debug.apk`. The verification artifact includes SHA-256, badging, signature details and the npm lockfile. Retain the lockfile for future reproducible builds. No credentials or release signing keys are required.
4. If selected, the emulator stage installs the APK and checks offline startup, first screw removal via touch, Android Back, force-stop/relaunch and save restoration. The workflow uploads screenshots, logcat and a JSON report under `android-emulator-evidence`. It requires KVM and a debuggable WebView; failure means inspect the logs, not that a test passed. APK and verification artifacts are uploaded before the optional emulator stage. It does not exercise actual ads, performance, or every device.
5. If the build fails, open the first failed step in Actions and share its error text. If `npm install` fails due to a version issue, review the actual registry versions and compatibility; don't bypass dependencies using `--force`. A downloaded artifact is not automatically a Play-ready release.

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
