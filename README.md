> **v2.2.0 current release:** Automatic local guest profile added; manual JSON backup/restore removed. Native automatic saves and Android system backup eligibility retained. Performance Mode and Larger Text remain removed. See [GUEST-PROFILE-v2.2.md](Game-Source/docs/releases/GUEST-PROFILE-v2.2.md), [LOCAL-BUILD.md](Game-Source/LOCAL-BUILD.md), [ANDROID-RELEASE.md](Game-Source/docs/guides/ANDROID-RELEASE.md), and [APK-TESTING.md](Game-Source/docs/guides/APK-TESTING.md). Historical sections and version-specific notes below are retained for development history only.

> **v2.0 Android release preparation:** See [ANDROID-RELEASE.md](docs/guides/ANDROID-RELEASE.md) for native test ads, Android generation, APK workflow, signing and verification limits. Older sections below describe previous web releases.

> **v1.9 release-quality update:** See [RELEASE-QUALITY-v1.9.md](docs/releases/RELEASE-QUALITY-v1.9.md) for the new brand artwork, accessibility controls and local backup/restore, plus test results and limitations. Monetization and Android packaging remain on hold.

> **v1.8 Precision Showcase:** See [POLISH-v1.8.md](docs/releases/POLISH-v1.8.md) for four handcrafted bonus orders, cosmetic workbench finishes, training and performance mode. The 100 campaign levels are unchanged.

# Bolt Factory — Precision Works | v1.7

**Current edition:** v1.7 — 100 validated campaign orders, five chapters, Standard and Expert modes, weekly factory orders, 12 Workshop machines and ten achievements. See [EXPANSION-v1.7.md](docs/releases/EXPANSION-v1.7.md) for rules and validation.

**Previous edition:** v1.6 — 30 campaign orders, 186 plates and 558 screws, plus daily generated orders, efficiency ratings, gold seals, dispatch stamps, seven achievements, eight collectible machines and a visual level editor. See [ENGAGEMENT-v1.6.md](docs/releases/ENGAGEMENT-v1.6.md) for new rules and limitations, and [LEVEL-GENERATION-v1.5.md](docs/releases/LEVEL-GENERATION-v1.5.md) for catalog generation. Advertising and native publishing remain on hold. Earlier documents describe historical releases.


This modular HTML5 edition builds on the approved eight-level Bolt Factory prototype. It preserves the original color-sorting economy, scores, toolbox queue, five-slot waiting tray, boosters, saved progression, and three Workshop unlocks. The main changes are original industrial artwork, a separate visual identity, and physically motivated screw/plate motion.

## Run and test

Use Node.js 18+; no dependency installation or external CDN is required.

```sh
npm start
# Open http://127.0.0.1:8765
npm test
npm run preview
```

For local Windows Android APK and signed AAB builds inside `Game-Source/` (`npm run android:init`, `npm run android:sync`, `npm run android:open`, `npm run android:apk`, `npm run android:aab`, and the one-click `SETUP.bat` / `BUILD-APK.bat` / `BUILD-AAB.bat` / `OPEN-ANDROID.bat` scripts), see [Game-Source/LOCAL-BUILD.md](Game-Source/LOCAL-BUILD.md) and [Game-Source/docs/guides/ANDROID-RELEASE.md](Game-Source/docs/guides/ANDROID-RELEASE.md).

`npm run preview` exports `bolt-factory-preview.html`, an offline, self-contained build for direct browser testing. The modular source remains the editable source of truth. A static HTTP server is required for the ES-module version. Web and standalone previews save to their own browser origin/file storage; copy/migration between origins is not automatic.

## Previous v1.6 validation

54/54 automated tests pass. All 30 campaign orders were completed in Chromium with three-star ratings; daily replay, editor validation, migration, reward isolation and active-run restoration were checked. See [docs/releases/ENGAGEMENT-v1.6.md](docs/releases/ENGAGEMENT-v1.6.md).

## Historical v1.5 validation

46/46 automated tests pass. Chromium completed all 30 levels via reduced-motion keyboard events, verified a normal-motion touch extraction on Level 30, saved and resumed the same order, and checked horizontal overflow at 320×568, 390×844, 768×1024 and 932×430. No uncaught browser errors. Browser checks used in-memory HTML and simulated localStorage, not a physical Android device. The generator also passed a 500-entry dry run; only 12 generated orders ship in this edition.

## Original visual identity

Graphite workbench, amber/brass typography and controls, brushed steel plates, anodized screw heads, recessed drive markings, machined sockets, original Precision Works emblem, and three original machine illustrations. All are local SVG/CSS or generated vector geometry; no commercial game artwork or recordings are copied. Sound effects are synthesized by Web Audio. No third-party engine or asset license is required for these locally authored assets. The original prototype colors and color-blind-friendly symbols are retained because they are part of the sorting mechanic.

## Historical v1.0 physics and interaction (superseded by the quality and contact updates)

- Tap a visible fastener. It turns counterclockwise (2.5 visual turns), rises along a projected screw axis, progressively exposes a threaded shaft, and is then routed to its matching toolbox or the waiting tray. Scoring is committed only after extraction; overlapping inputs are rejected during motion.
- Two or more fasteners hold each plate in its original position. One remaining off-center fastener is a fixed pivot: gravity creates torque around the pin, with moment of inertia and angular damping. The plate rotates toward its lowest reachable center of mass, or stops at the workbench boundary. The remaining fastener does not move. A centered pin produces no gravity torque in the symmetric plate model.
- Final-fastener removal frees the plate; the fall accelerates downwards under gravity and rotates as it exits the disassembly bench. Moving-plate coverage is recalculated from the settled geometry, so a pivot can reveal or cover a lower screw. Inputs wait until the motion finishes to avoid nondeterministic gameplay. Save/restore replays logical moves and reconstructs the same geometry.
- This is a constrained 2.5D model, not a general 3D rigid-body or threaded contact solver. Layer planes are separate; no plate-on-plate collisions, bouncing, material deformation, frictional screw threads or free-body interaction is simulated. Thread depth and turns are illustrative visual dimensions, and swing playback can be time-compressed. A rectangular conservative collision bound stops rotation at the frame. Free plates leave the bench rather than piling up. This was chosen for deterministic, solvable puzzles and efficient mobile rendering.
- Reduced-motion mode skips transitions while preserving game rules. Backgrounding finishes outstanding visual transitions and saves/pauses; if a page closes mid-extraction before the move commits, the original screw is restored on reopening.

## Source structure

- `src/game/rigid-body.js`: detached-body recovery chute collision and impulse physics
- `src/render/assembly.js`: original component artwork and staged Workshop assembly
- `src/render/components.js`: original mechanical carrier artwork and release poses

- `index.html`: all game screens and accessibility labels
- `styles/main.css`: independent industrial UI, responsive layout
- `src/config.js`: level, scoring, color and physics tuning
- `src/game/geometry.js`: plate bounds, fixed-pivot geometry, swing trajectory
- `src/game/contact.js`: same-plane contact and deterministic settling
- `src/render/shipments.js`: toolbox shipping effects
- `src/game/model.js`: sorting rules, level generation, coverage, solver
- `src/render/art.js`: vector drawing helpers and Workshop image selection
- `src/render/bench.js`: plate, bolt and extraction rendering, animation lifecycle
- `src/systems/audio.js`: synthesized mechanical feedback, sound/vibration
- `src/systems/storage.js`: profile, active order, validated replay
- `src/ui/controller.js`: screen flow, inputs, game action coordination
- `src/main.js`: entry point
- `assets/images/`: original emblem and 3 machine SVG files
- `scripts/build-preview.mjs`: standalone export
- `tests/game.test.js`: automated rules, geometry and storage regression tests

## Historical v1.0 validation and release scope

10 Node tests passed. All 8 orders have both an explicit legal solution and a solver-generated solution without boosters. Chromium in-memory browser checks passed for actual touch extraction (score stays unchanged until the screw comes out), pivot movement, all 8 orders, Workshop asset loading/unlocks, pause/resume, hint/extra slot, and four viewport sizes. A second browser check of the final standalone export passed all eight levels. Direct local URL navigation was blocked by the authoring environment; the browser harness used loaded HTML and simulated localStorage. Physical Android/iOS devices, 60 FPS on low-end devices and production hosting are not verified. The current edition contains the original eight levels, not a promised larger level pack. No AdMob, APK, ads, or payment integration has been added in this stage.

Permanent prototype profile uses the same storage key. Active prototype moves that become illegal under the new coverage geometry are rejected rather than corrupting a run; starting a new order remains possible. The old prototype files remain unchanged.

## Quality standard for subsequent games

Give each game its own visual direction, silhouettes, palette, icon set, interaction feel and audio identity. Reuse infrastructure, not art direction. Match the core mechanic to reference gameplay first, then validate actual interactions and mobile performance before expanding levels or monetization.
