# Bolt Factory v1.1 — Mechanical Quality Update

## Scope
This update builds on the approved v1.0 modular project. It retains its first eight orders, original art, toolbox routing, scoring, five-slot waiting tray, boosters, save keys, and three Workshop machines. No advertising, native packaging, IAP, or new dependencies were added.

## Additional orders
| Order | Name | Plates | Bolts |
|---|---|---:|---:|
| 9 | Forged yokes | 5 | 15 |
| 10 | Drive coupling | 6 | 18 |
| 11 | Precision gearbox | 7 | 21 |
| 12 | Foundry masterwork | 8 | 24 |

Total: 12 orders, 70 plates, 210 bolts. Each has a verified legal removal sequence and a solver-generated solution without boosters. New orders use original yoke, dogbone, octagonal flange, and stepped metal profiles, with 2 fixed guide posts in each order. Existing players with all eight previous orders cleared unlock order 9 automatically when opening the updated build on the same origin.

## Mechanical model
- Original v1.0 screw extraction is retained (rotation, axial lift, visible threaded shaft, then routing). Scoring happens after extraction; input waits for motion to finish.
- The shaped plates use the same concave polygon outline for SVG rendering, bolt coverage, frame constraints and fixed guide-post collision. Bolt access uses the original 10-unit clearance, so a tiny cutout is not automatically accessible. Plate centers of mass are calculated from their outlines; torque uses the offset from the remaining screw to the center of mass. Stops are deterministic and nonpenetrating at the sampled angle.
- A plate fixed by multiple fasteners cannot move. A single remaining fastener acts as a fixed pivot. A guide post or the frame stops its movement. The original rectangular plate geometry is retained for orders 1–8.
- On final extraction, the released plate moves forward into a collection chute. A 120 Hz fixed-step simulation applies gravity, angular motion, damped side-rail contact and exit through the bottom. The frame bounds are enforced at sample points. This replaces the earlier simple falling animation. The rendered plate interpolates between samples. Free plates do not accumulate in the puzzle.
- This is a constrained 2.5D physics model, not a general rigid-body engine. Stacked plates are separate depth planes. Plate-to-plate contacts, realistic frictional threads, material deformation, and full 3D collision are not implemented. Gravity and contact parameters are tuned for game units. The deterministic stop search samples angles; it is not a continuous collision solver. As in v1.0, pendulum playback may be time-compressed. The guide posts are fixed obstacles for pinned plates, not obstacles in the separate falling chute.

## Original music
`assets/audio/precision-loop.ogg` and `.mp3` are the same newly composed 28.8-second instrumental workshop loop. The original composition is generated with `scripts/generate-music.py`, using synthetic tones and percussion (no downloaded samples or recordings). Files are bundled in the standalone preview. Music begins after a player gesture and stops during pause, settings/dialogs, results and backgrounding. The separate Workshop music toggle is stored locally. Original mechanical sound effects are preserved. Generating the audio again is optional and requires Python and FFmpeg; playing/building the shipped preview needs neither.

## Validation
`npm test`: 18 passed (10 earlier regression tests plus 8 additional quality tests). Tests validate all 12 levels, actual polygon cutouts, supported fastening holes, guide-post contacts in every new order, chute side-rail bounds and exit, legacy save compatibility and audio controls. Headless Chromium test in an in-memory harness: all 12 orders solved via UI controls, touch extraction, pivot animation, real audio playback and independent mute, pause/resume, saved-run continuation, and layout widths at 320x568, 390x844, 768x1024 and 932x430. No uncaught errors. Local storage is simulated in the browser harness; Node tests exercise save serialization. Physical Android devices, low-end FPS, real-world audio output, and prolonged gameplay are not verified.

## Run
`npm start` and open http://127.0.0.1:8765. Or open the exported single HTML file. `npm run preview` regenerates the standalone build. No npm install is necessary. Save data is preserved when playing on the same browser origin; changing from an older standalone filename to a new one may use a different local storage origin.
