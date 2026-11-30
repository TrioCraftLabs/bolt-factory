# Bolt Factory — Google Play Publishing Kit (`com.boltfactory.game`)

Prepared release & store package for **Bolt Factory** (`v2.2.0`, `versionCode 20200`).

## Contents
- `release/BUILD-INFO.md` — Verified Android build specs, SDK versions (`24`–`36`), 16 KB alignment proof, and upload keystore blocker status.
- `release/CHECKSUMS.sha256` — SHA-256 digests for `BoltFactory-v2.2.0-debug.apk` and `app-release.aab` (unsigned).
- `store-listing/STORE-LISTING.md` — Google Play Store title, short & full descriptions, category, tags, and asset inventory.
- `store-listing/RELEASE-NOTES.md` — Play Console `"What's new"` notes.
- `store-listing/app-icon-512.png` — `512x512` 32-bit PNG icon (`168,511` bytes).
- `store-listing/feature-graphic-1024x500.png` — `1024x500` PNG feature graphic (`157,175` bytes).
- `store-listing/screenshots/` — 5 real `1170x2532` PNG phone screenshots.
- `policy/` — Draft hostable Privacy Policy, Data Safety worksheet, and App Content worksheet.
- `testing/` — Internal test track guide and Play pre-submission checklist.

## Blocking Items Before Production Rollout
1. **Release Upload Keystore Missing:** Supply authorized keystore & configure `android/keystore.properties` + `signingConfigs.release` before Play upload.
2. **AdMob Audience & Live Units:** Replace Google demo IDs (`mode: 'test'`) after audience & UMP review.
3. **Public Privacy URL & Physical Device QA:** Host `PRIVACY-POLICY.md` publicly and smoke-test on physical Android phones.
