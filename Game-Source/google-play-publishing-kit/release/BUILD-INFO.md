# Bolt Factory — Android Build Information

- **Application ID:** `com.boltfactory.game`
- **Version Name:** `2.2.0`
- **Version Code:** `20200`
- **minSdkVersion:** `24` (Android 7.0)
- **targetSdkVersion:** `36` (Android 16)
- **compileSdkVersion:** `36`
- **Capacitor Stack:** `@capacitor/core@8.6.2`, `@capacitor/android@8.6.2`, `@capacitor/app@8.1.2`, `@capacitor-community/admob@8.4.2`

## Build Outputs Verified
| Artifact | Path | Size (Bytes) | Status |
|---|---|---|---|
| Debug APK | `D:\GameStudio\APK\BoltFactory-v2.2.0-debug.apk` | `20,178,275` | Debug signed (v2), `zipalign -c -P 16 -v 4` PASS |
| Unsigned Release AAB | `D:\GameStudio\Projects\Bolt-Factory\Game-Source\android\app\build\outputs\bundle\release\app-release.aab` | `14,397,617` | `:app:lintVitalRelease` PASS, **UNSIGNED — NOT UPLOAD READY** |

## 16 KB ELF Page-Size Alignment Proof
Verified inside `app-release.aab`:
- `base/lib/arm64-v8a/libnative_ui_png.so`: `PT_LOAD p_align = [16384, 16384, 16384]` (`16KB_OK = True`)
- `base/lib/x86_64/libnative_ui_png.so`: `PT_LOAD p_align = [16384, 16384, 16384]` (`16KB_OK = True`)

## Signing Blocker
`D:\GameStudio\Keystore\` contains no upload keystore and `android/keystore.properties` does not exist. Supply the authorized upload keystore with owner approval before running `npm run android:aab`.
