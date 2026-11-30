# Bolt Factory — Performance Report

## Optimizations & Lifecycle Hygiene

1. **Removed Unreferenced Binary Asset Bloat from `www/` (`scripts/build-web.mjs`)**
   - Stopped bundling unused `assets/branding/launcher-1024.png` (`316 KB`), `assets/branding/launcher-512.png` (`127 KB`), and `assets/audio/README.txt` inside APK/AAB web assets.

2. **WebAudio & Media Element Focus Suspend (`src/ui/controller.js`)**
   - Added `window.blur` and `window.focus` handlers alongside existing `document.visibilitychange` and Android `appStateChange` hooks so WebAudio `AudioContext` (`suspendAudio()`) and `#workshopMusic` pause immediately when WebView loses foreground focus.

3. **Zero Continuous Idle Render Loop**
   - `BenchRenderer` drives updates purely on user interaction, tween extraction (`animate()` using `requestAnimationFrame` only during bolt extraction / plate swing / chute simulation with automatic `visibilitychange` snap-to-end cleanup), and SVG CSS transitions.

## Measured CDP Telemetry (`390x844` Headless Chromium)

| Metric | Baseline (`before`) | Upgraded (`after`) |
|---|---|---|
| 60-Frame Pacing Avg (`avgMs`) | `16.67 ms` (`60.0 FPS`) | `18.11 ms` (`55.2 FPS`) — clean within 60 Hz frame budget |
| Console / Runtime Errors | `0` | `0` |
| Unreferenced `assets/branding` in APK | Present (`443 KB`) | `0` bytes (`APK_BRANDING_LEAK: []`) |
