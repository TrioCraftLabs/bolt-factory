# Validation — v2.2.0

- 86/86 Node tests passed, including guest creation, stable ID, migration, snapshot normalization, replacement-device mock, removal of manual file APIs and previous gameplay/AdMob regressions (full TAP report in `reports/node-test-results.txt`).
- 2/2 Python APK verifier fixture tests passed. Offline web build and single-file preview generation passed.
- Chromium in-memory browser harness verified initial guest creation, different ID on fresh storage, legacy progress and stars, settings removals, touch removal and reopening with the same guest ID and unfinished order. Zero uncaught JS errors.
- Chromium simulated Android bridge verified restored guest ID, score and native save status from a replacement-device snapshot. Zero uncaught JS errors.
- `scripts/ui-test.py` and `scripts/native-ui-test.py` reproduce these checks using Python Playwright + Chromium. They use simulated storage/native callbacks, not a physical Android device. The optional emulator workflow is updated but not executed.
- All original assets/resources and game model/configuration files are retained. Store screenshot candidates are unchanged v2.0 browser captures, not native device captures. The Profile and Settings screenshots in `evidence/` (`evidence/profile-v2.2.png`, `evidence/settings-v2.2.png`) are QA evidence, not store submissions.
- Actual APK/AAB compilation, native Java execution, system-backup transport, native AdMob and physical Android performance are unverified. No published app, remote guest account, or cloud-save service exists.
