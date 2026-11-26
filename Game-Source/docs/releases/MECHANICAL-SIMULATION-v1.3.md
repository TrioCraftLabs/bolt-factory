# Bolt Factory 1.3 — Mechanical Simulation Update

## Scope
Preserve the 14 existing work orders, their exact geometry and color sequences, the scoring system, hint solver, Undo, temporary tray, music and saved progression. Two new work orders use 15 fasteners each. The new screw-drive types are visual/mechanical feedback variations only: color and its independent symbol still determine sorting. No ads, native SDKs, or publishing integration.

## Physics
- The existing deterministic fixed-pin contact solver is unchanged. This is important for preserving the legal move set, the hint solver, saved-run replay and previous clears.
- New `src/game/rigid-body.js`: detached scrap bodies in a separate recovery chute. Gravity, fixed 120 Hz integration, convex-hull polygon SAT detection, normal impulses, rotational inertia, restitution, tangential Coulomb friction, positional correction, floor and side-wall contacts. Area-proportional masses, scaled shapes, approximate polygon inertia. The simulation keeps at most three pieces; later arrivals push older scrap out of the display. Significant impacts trigger a brief flash, synthesized metallic sound and haptics.
- The recovery chute opens briefly after a plate leaves the bench, then closes. It is a visual reward and never changes puzzle accessibility, score, or the storage economy. It uses the same plate profile and color; previous scrap is reconstructed from the last two released plates on a screen rebuild. Exact transient velocities are not saved. Reduced-motion mode skips chute playback. No per-frame network or asset requests.
- This is a constrained 2.5D model, not full 3D contact physics. Concave profiles use conservative convex hulls for detached-body collision; the pinned-plate solver still uses its existing concave geometry. Detached bodies do not transfer forces back into the pinned assembly. There is no physical thread friction, material deformation, or hardware driver-selection minigame. Extraction durations and turns are tuned to readable animation, not exact screw engineering.

## Content and art
Level 15: Inline engine, 5 plates / 15 fasteners; recessed fin details, engine profiles, shared contact planes. Level 16: Servo arm assembly, 5 plates / 15 fasteners; structural link profiles and embossed joint details, shared contact planes. Both are original stylized machinery assemblies rather than complete mechanical CAD models. Total: 16 orders, 90 plates, 270 fasteners. Original 14 level layouts and sorting data verified byte-for-byte at the generated model level after excluding new drive metadata.

Four drives (Phillips, hex socket, Torx-style six-lobe, slotted) have individual recessed head geometry, shaft length, pitch, turn counts, extraction time and synthesized feedback. Sorting still uses the existing color and color symbol, which is now a separate marking on the head.

Workshop: five machines. The first three original unlock thresholds remain 5, 18 and 39 parts; Inline engine and Articulated drive unlock at 86 and 90. Existing emblem, original machine SVGs and music files are retained. New `src/render/assembly.js` creates original component-based vector assemblies. New unlocks animate in the completion dialog; unlocked Workshop cards offer Replay assembly. Reduced motion shows the finished state without the animation. Machine parts are still awarded only on first-time clears.

## Run and test
`npm start` opens the modular game on http://127.0.0.1:8765 (open the URL manually). `npm test` runs 33 Node tests. `npm run preview` exports a self-contained HTML file. No dependencies, npm install or internet needed.

Validation: all 16 orders solve using the original witness sequence and the hint solver; first 14 generated orders match the original v1.2 model except drive metadata. Tests include explicit contact paths for levels 13 and 14, impulse momentum transfer, angular response, friction, detached-body collision, chute bounds, and all five assembly illustrations. Browser checks use Chromium with loaded HTML and simulated localStorage rather than direct file navigation. All 16 levels completed in the browser with reduced motion for the full run. Separate normal-motion checks verify extraction, recovery chute cleanup and alternate contact paths. Physical Android devices, low-end 60 FPS performance and end-to-end production hosting are not verified.
