# Bolt Factory v2.2 — Automatic guest profile

- At first launch the game assigns a cryptographically random 128-bit player ID (BF- followed by 32 hexadecimal characters). The ID is stored with the existing player profile; older saves receive an ID without losing progress. Profile displays the guest name, player ID, best score, completed orders, stars, parts, machines and Expert clears. No registration, email, account server or sign-in.
- The ID persists in browser local storage and native Android snapshots. On Android the existing native bridge binds the snapshot locally to a SHA-256-derived app-scoped Android ID (SSAID) key. Neither the raw SSAID nor the derived key is sent to the UI or included in system backup. The random guest ID is stored in the canonical snapshot and can follow an eligible Android restore. The guest ID is a display identifier, not a security or recovery token.
- Manual Backup & Restore, file import/export and native document-picker methods are removed. Old exported JSON files cannot be imported in v2.2. Performance Mode and Larger Text remain removed; high contrast remains.
- Automatic Android backup and device transfer rules are unchanged. Only the canonical SharedPreferences snapshot is allowed. Android controls scheduling and eligibility. The guest ID alone cannot recover progress from a lost/replaced phone. Browser saves do not sync across devices.
- On native storage failure, browser fallback is retained when available, with an honest save status. No guarantee of recovery without a prior eligible OS backup or direct transfer.

## Required Android device testing
1. Update from v2.1 with the same package and signing identity. Verify existing progress and newly generated guest ID.
2. Fresh launch offline, open Profile, clear a puzzle, force-stop/reopen and verify same ID/progress. Check the profile after a disposable emulator WebView storage reset.
3. Verify manual Backup & Restore controls are absent and Android Back returns from Profile.
4. Test actual Android system backup and device transfer using compatible signing/package ID; verify restored guest ID and progress on the replacement device. Test backup disabled too. Do not assume a successful local write guarantees a cloud backup.
5. Review final privacy policy, SDK data disclosures, and release configuration. Native Java compilation, real backup transport and real ad delivery are unverified.

References: https://developer.android.com/reference/android/provider/Settings.Secure#ANDROID_ID ; https://developer.android.com/identity/data/autobackup ; https://developer.android.com/identity/data/testingbackup .
