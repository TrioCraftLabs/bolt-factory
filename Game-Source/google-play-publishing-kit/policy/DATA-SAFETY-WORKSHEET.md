# Play Console Data Safety Worksheet — Bolt Factory (`com.boltfactory.game`)

*Verified against merged Android manifest (`aapt2 dump badging`), `src/platform/ad-config.js`, and `src/systems/save-store.js`.*

## App Collection & Sharing Assessment
- **Account Creation / Online Sign-In:** **No** (automatic local Guest profile only; no studio server).
- **Direct Studio Analytics / Telemetry Server:** **No**.
- **Third-Party SDKs Present:**
  - `@capacitor-community/admob@8.4.2` (Google Mobile Ads SDK + UMP).
  - Manifest permissions: `INTERNET`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `com.google.android.gms.permission.AD_ID`, `ACCESS_ADSERVICES_AD_ID`, `ACCESS_ADSERVICES_ATTRIBUTION`, `ACCESS_ADSERVICES_TOPICS`, `WAKE_LOCK`, `FOREGROUND_SERVICE`.

## Recommended Data Safety Responses (With Live AdMob Enabled)
> If shipping ad-free with AdMob removed -> declare **Does your app collect or share any of the required user data types? No**.  
> With Google Mobile Ads integrated:
- **Device or other IDs (`AD_ID`):** Processed by Google Mobile Ads SDK for Advertising, Analytics, Fraud prevention (gated by UMP). Note: app-scoped Android ID is used locally on device only for save binding and is not collected/shared off-device (`device-save.test.js`).
- **App interactions & Diagnostics:** Processed by Google Mobile Ads SDK for Advertising, Analytics, and App functionality.
- **Encryption in transit:** Yes (HTTPS/TLS enforced; `allowMixedContent: false`).
- **Data deletion:** N/A for studio servers; users can clear local storage or uninstall app.
