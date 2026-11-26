# Data safety preparation — Bolt Factory

NOT a completed Play Console declaration. Review the final release build and all SDK settings with the operator. Default source uses test AdMob IDs; mode `off` blocks app-level ad requests but does not by itself remove native SDK code or manifest auto-initialization. No production data-flow verification has been performed.

| Area | Source observation | Final release checks |
|---|---|---|
| Guest player ID, game progress, scores, settings, custom draft | WebView/local browser storage plus native Android SharedPreferences; random local guest ID shown in Profile; no game server or login | Android backup allowlist includes only the portable snapshot; verify actual system backup, transfer and restore |
| System backup | Manual JSON import/export removed. Android may back up the canonical snapshot including random guest ID under system settings | Verify system backup and transfer on device, and describe applicable data handling |
| Advertising | Google Mobile Ads + UMP declared; optional hint and level-break interstitials | Inspect exact resolved SDK versions, consent, advertising ID, mediation, settings and traffic |
| Approximate location | SDK can derive general location from network address | Determine collection/sharing, purposes and required/optional based on actual configuration |
| App interactions | SDK may process launches, taps, ad/video views | Review analytics/advertising/fraud-prevention purposes and consent |
| Diagnostics | SDK may collect performance and stability information | Review crash/diagnostic behavior and resolved SDK |
| Device or account identifiers | Local save binding uses a SHA-256-derived Android ID key excluded from system backups. The random guest ID is included in system snapshots; not an authentication credential. Separately, ad SDK may process ad ID, app-set ID and other identifiers | Verify no game device binding identifier is sent off-device; inspect SDK separately, ad-ID controls and device-specific behavior |
| Support communications | Operator contact not supplied | Document contact channels, processing and retention |
| Security / retention / deletion | Local progress can be cleared; Google SDK documentation describes encrypted transmission | Verify all actual transfers, third-party retention, privacy choices and deletion requests; do not promise universal deletion |

Google's current guide describes the latest SDK, not necessarily the version resolved by this project's plugin. After building, capture the release dependency tree with `cd android && ./gradlew :app:dependencies --configuration releaseRuntimeClasspath` (Windows: `gradlew.bat`). Inspect merged manifest in Android Studio. Use the exact SDK documentation and device checks to complete the Play Data safety form, including collected/shared status, purposes, optional/required status and security practices. Test ads are not evidence that no data is collected. If children are included, review Families policy and appropriate age handling before enabling ads.

References checked 26 Nov 2026:
- https://developers.google.com/admob/android/privacy/play-data-disclosure
- https://developers.google.com/admob/android/privacy
- https://support.google.com/googleplay/android-developer/answer/10144311
- https://support.google.com/googleplay/android-developer/answer/9893335
