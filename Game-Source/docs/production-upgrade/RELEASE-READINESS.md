# Bolt Factory (`com.boltfactory.game`) — Release Readiness

**Current Version:** `2.2.0` (`versionCode 20200`)  
**Release Verdict:** **READY EXCEPT FOR UPLOAD KEYSTORE SIGNING, PRODUCTION ADMOB UNIT REVIEW, PUBLIC PRIVACY URL HOSTING & PHYSICAL DEVICE SMOKE TEST**

## Gate Summary

| Area | Status | Notes |
|---|---|---|
| Core Physics, Solver & Regression Tests | **PASS** | `90 / 90` (`npm test`) |
| Multi-Viewport Responsive & Touch Targets | **PASS** | 10 viewports verified, `0` `<44px` targets, `0` overflows |
| Adaptive Icons, Splash & Dark `SystemBars` | **PASS** | Fixed `SystemBars` (`DARK`), full-bleed adaptive XML (`no inset 16.7%`), monochrome XML, `#1C232C` splash background |
| Debug APK Verification | **PASS** | `20,178,275` bytes, v2 signed (`Android Debug`), 16 KB `zipalign` OK, SDK 24–36 |
| Unsigned Release AAB + `lintVitalRelease` | **PASS** | `14,397,617` bytes, 16 KB ELF aligned (`arm64-v8a`, `x86_64`) |
| Signed Upload AAB | **BLOCKED** | Upload keystore missing in `D:\GameStudio\Keystore\` (`npm run android:aab` intentionally aborts cleanly until configured) |
| AdMob / Privacy Policy Readiness | **OWNER ACTION REQUIRED** | Uses Google test IDs (`mode: 'test'`). Host public privacy URL and verify Data Safety + IARC rating before live rollout. |
| Physical Device Smoke Test | **NOT TESTED** | No Android emulator/AVD or USB device connected on host. |
