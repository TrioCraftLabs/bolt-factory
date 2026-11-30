# Privacy Policy — Bolt Factory (`com.boltfactory.game`)

*Template draft for studio review and hosting at a public HTTPS URL before Play Console production upload.*

## 1. Local Storage & Guest Profile
Bolt Factory requires no online login or player account. A locally generated Guest Operator identifier, campaign progress, star ratings, recovered parts, unfinished orders, editor drafts, and accessibility preferences are stored on your device via `localStorage` and Capacitor Android Preferences (`bolt_backup_rules.xml` portable snapshot).

On Android devices, a key derived from the app-scoped Android ID (`SSAID`) is used strictly to bind local device saves; it is excluded from system-backup snapshots and is not transmitted to any studio backend.

## 2. Advertising & Consent (Google Mobile Ads & UMP)
- **Current Build Configuration (`v2.2.0`):** Uses Google Mobile Ads test configuration (`mode: 'test'`) with Google's public Android demo unit IDs. No live revenue ads are served in this build.
- **When Advertising SDK Initializes (Online & UMP Permitted):** Google Mobile Ads (`@capacitor-community/admob`) and User Messaging Platform (UMP) may process Advertising ID (`AD_ID`), IP address, app interaction telemetry, and crash/performance diagnostics strictly to serve and measure ads in compliance with consent choices. Players can manage consent anytime under **Settings -> Ad privacy options** when available.

## 3. Contact
Add verified publisher legal name and support email before publishing on Google Play.
