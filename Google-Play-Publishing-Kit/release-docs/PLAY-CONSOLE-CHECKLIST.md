# Bolt Factory 2.2.0 — Play Console checklist

Prepared 26 November 2026 using the v2.2 guest-profile release. This is a release-preparation kit, not evidence of publication or a signed build.

## Listing fields
- Name: Bolt Factory (12 characters); confirm name and trademark availability.
- Default language: English (United States).
- App type: Game; suggested category: Puzzle.
- Suggested discovery terms for natural copy, not a keyword dump: screw puzzle, nuts and bolts, mechanical sorting, machinery puzzle, logic puzzle.
- Short and full descriptions: copy from `STORE-LISTING-en-US.txt`. Keep claims aligned with the final APK/AAB. Do not claim real ad monetization or cross-device backup until verified.
- Support email: REQUIRED — operator supplies. Website and privacy URL: operator supplies. Do not invent contact details.
- Proposed app ID: `com.boltfactory.game`. Confirm before creating the Play app. Current source version 2.2.0 / versionCode 20200; increment above any prior upload if necessary.
- Proposed pricing: free download, subject to operator approval. No IAP integrated. Decide before publication; check pricing restrictions.

## Graphic uploads
- `graphics/app-icon-512x512.png`: approved launcher artwork, 512 square RGBA PNG, under 1 MB. Review in Play preview.
- `graphics/feature-graphic-1024x500.png`: RGB PNG, original artwork and typography.
- `phone-screenshots/`: eight native-resolution browser-rendered phone mock-viewport captures (1080 x 2160), using v2.0 UI; no overlays, fabricated progress, or copied commercial graphics. Upload the gameplay shots first. They are candidates, not evidence of actual Android rendering. Compare against the installed release, replace if there are discrepancies, and preferably recapture on device before submitting. The daily date is the capture environment's date. Some scrolling screens show only the initial viewport.
- No tablet-specific captures or promo video supplied. Add tablet screenshots if targeting tablet promotional surfaces. Review all language requirements.

## Required operator decisions and declarations
- Confirm verified Play developer account and operator identity.
- Choose target age groups honestly based on actual audience and presentation. Do not infer an IARC rating or assume no children. Complete the rating questionnaire.
- Ads declaration: answer according to the actual distributed app (including SDK behavior), not the test/source configuration. Live ads require AdMob approval, UMP messages, audience review and real-device testing. No test ads in public production. For an ad-free release, disable requests and evaluate removing the unused SDK/manifest permissions entirely; check actual data flows and disclosures regardless.
- Data safety: inspect resolved native dependencies, merged manifest and behavior; use `DATA-SAFETY-WORKSHEET.md`. Local guest profile only, no remote account registration or app-run analytics in source, but SDKs may collect data.
- Complete `privacy-policy-template.html`, host the approved non-editable page on a public HTTPS URL, and link it in Play Console AND in the app (replace the development notice in `src/ui/controller.js` and `privacy.html`). Verify the link on Android and offline fallback. Do not submit placeholder policy.
- Complete app access, content rating, target audience, Ads, Data safety, and any other account-specific App content declarations. Check advertising ID and sensitive permissions. Check account and package verification requirements in Console.

## Release gates
1. Run the existing APK workflow and device checklist. Confirm 104 puzzle solutions, physical touch, sound, storage, accessibility, ads/consent and low-end Android performance; review crash logs.
2. Finalize privacy, audience, support contact and ads configuration. No real IDs or secrets are included.
3. Build and sign the release AAB according to `SIGNED-AAB.md`; validate final manifest and bundle. Current target API is 36; minimum API configured via native template is expected 24, confirm resolved build.
4. In Play Console create the app, complete listing and declarations, enroll in Play App Signing, and upload the signed AAB to internal testing. Test installation/update via Play; review pre-launch report.
5. If using a personal developer account created after 13 November 2023, current Google policy requires a closed test with at least 12 continuously opted-in testers for 14 days before applying for production access. Internal testing does not replace that requirement. Other account-specific requirements may apply.
6. Apply for production access where necessary, resolve review feedback, then submit for rollout. Do not mark any gate passed until evidence exists.

## Official references (checked 26 Nov 2026)
- https://support.google.com/googleplay/android-developer/answer/9866151 — preview graphics
- https://support.google.com/googleplay/android-developer/answer/9859152 — listing fields
- https://support.google.com/googleplay/android-developer/answer/11926878 — target API
- https://support.google.com/googleplay/android-developer/answer/14151465 — personal-account testing
- https://support.google.com/googleplay/android-developer/answer/9859455 — app content
- https://support.google.com/googleplay/android-developer/answer/10144311 — user data
- https://support.google.com/googleplay/android-developer/answer/9859348 — release tracks
