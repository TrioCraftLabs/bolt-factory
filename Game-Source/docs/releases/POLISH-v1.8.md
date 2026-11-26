# Bolt Factory v1.8 — Precision Showcase

## What's new

- Four individually designed optional service orders: Opposed Piston Compressor (18 bolts), Offset Planetary Reducer (21), Articulated Pick-and-Place Unit (21), Dual-Stage Hydraulic Press (24). These are separate from the 100-level campaign. The original shape vocabulary, fastener physics and sorting rules are reused. Each has an original vector illustration, distinct component arrangement and interlock graph. The reference removal sequence and bounded solver both verify each puzzle without tools.
- Showcase results save separate best scores and maximum star ratings. No campaign parts, unlocks, seals, daily stamps or weekly certificates are awarded. Unfinished showcase orders resume by their stable IDs (100–103 internally).
- Workbench finish library: chapter default, Cobalt (5 campaign clears), Copper (20), Carbon (50), Master Machinist (100). Unlocks derive from existing campaign progress; selection is saved. The finish overrides only bench colors and inspection rails, not geometry or mechanics. Default follows the campaign chapter as before.
- Static radial lighting, measurement marks, original machinery cards, and short screen entrance transitions. No external assets or libraries.
- Contextual training guidance in Standard campaign levels 1–3, toggleable in Settings. It explains sorting, plate release and waiting tray behavior without consuming hints or identifying a solution. Expert mode never receives training guidance.
- Performance mode in Settings: reduces motion, skips visual recovery-chute and screw-flight effects, suppresses decorative lighting and CSS animations. The underlying deterministic contact positions and score are unchanged. Operating system reduced-motion preference is respected independently. Mechanical noise samples are cached per effect type, reducing repeated sample allocation; contact/box sounds have additional filtered metallic texture. Original background music is unchanged.

## Tests and limitations

`npm test`: 63 passing tests, including the existing 58 regression tests. All 100 campaign solutions and 4 showcase solutions validated, including original ratings and weekly/daily checks. Chromium in-memory tests with simulated storage: all four showcase orders via touch, separate saved ratings, finish lock/selection, training, performance mode, responsive widths/heights at 320×568, 390×844, 768×1024 and 932×430. Normal-motion touch extraction, audio-enabled execution and save/resume passed without uncaught JS errors. The 12 original asset files, campaign configurations and contact/geometry/rigid-body modules are byte-identical to v1.7. This is not a native device performance benchmark; 60 FPS on low-end Android is unverified. The four new orders use existing gameplay component profiles, not fully new engineering simulations. No advertising or Android packaging added.

Run `npm start` and open http://127.0.0.1:8765. `npm run preview` creates a self-contained offline HTML file. No dependency installation required.
