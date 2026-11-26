# Bolt Factory v1.4 — Sealed Machinery Update

## Scope
Preserve the 16 approved orders, their fastener positions, geometry, screw types, color sequences, score, tray, boosters, progression and Workshop. Add two original work orders and tutorial guidance rather than a large level pack. No ads, billing, Android packaging, or external dependencies. All previous asset files remain byte-identical.

| Order | Stages | Plates | Screws |
|---|---|---:|---:|
| 17 — Sealed transmission | Cover → gear/bearing/piston carriers → base | 5 | 15 |
| 18 — Hydraulic governor | Cover → gear carrier retaining piston/spring banks → base | 5 | 15 |
| Total game | 18 orders | 100 | 300 |

The retaining rules in `src/config.js` are part of the actual puzzle model. Every fastener in a retained carrier is inaccessible even if an upper cover swings away before its last screw is removed. The solver, Undo and save replay use the same rules. The stage number and tutorial note follow the state and update when reopening a saved order. Interlocked carriers have dimmed screws and a visible tag. Each new order has a verified legal solution without boosters.

## Original artwork and motion
`src/render/components.js` provides a vented cover, gear teeth and machined hubs, ball bearings, piston assemblies and spring banks. These are original vector illustrations. Removal of the last screw triggers the carrier's gear rotation, bearing rotation, piston stroke, or spring flex before falling into the existing recovery chute. The player interacts with these carriers through their fasteners; there is no separate gear-control or engineering minigame. The internal motion is a visual release effect, not simulated gear meshing, hydraulic pressure or elastic-force transmission. Existing pinned-plate and detached-body physics remain unchanged.

The screw flight now shows the threaded shaft and colored head, takes an arcing path to the specific waiting or toolbox socket calculated from the pre-move state, then reveals the updated contents and plays the shipment effect. Auto-routing of previously waiting screws still updates instantly as in previous editions (no separate per-screw transfer animation). Motion follows reduced-motion and background visibility handling. Gameplay remains input-locked during animation, and the existing score and rewards are unchanged.

## Verification
`npm test` runs the original 33 tests plus six service-order regressions: 39 total. Tests cover all 18 levels, contact regressions for orders 13 and 14, stage access, gear retention, deterministic replay/Undo, component poses, and larger cover rigid-body chute behavior. The first 16 generated levels were compared against the original v1.3 archive and match exactly after excluding the empty new stage metadata. Original asset files compare byte-for-byte.

Chromium in-memory browser checks completed all 18 levels with reduced-motion enabled, then exercised normal-motion touch extraction, threaded flight, cover and internal carrier release. Governor gate, active-run return, and four viewport sizes were checked. Direct file navigation and physical device performance remain unverified. The separate recovery chute continues to use convex body approximations; detached plates do not drive pinned assembly forces. No claim of full 3D engineering simulation or verified 60 FPS on Android.

## How to run
`npm start` and open http://127.0.0.1:8765. `npm run preview` generates the standalone HTML. The supplied standalone HTML can be opened in a browser without installation; browser file-origin storage varies. Existing web save keys are retained. No production monetization is included.
