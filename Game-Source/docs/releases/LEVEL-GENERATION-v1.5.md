# v1.5 — Generated Mechanical Orders

## Shipped content

30 total orders, 186 plates and 558 screws. Levels 1–18 (including Sealed Transmission and Hydraulic Governor) retain their original geometry, screw IDs, color stream, queue, stage locks and solution path. Twelve newly generated orders are appended at 19–30. The industrial graphics, mechanics, audio, Workshop and scoring rules are unchanged.

The generator has four layout families (parallel banks, twin modules, cross drive and layered housing). Seeded dimensions, mirrored arrangements, component profiles, toolbox order and color mixing create variation. Later tiers introduce additional retaining assemblies and deeper dependency chains. Every order is a three-stage service puzzle: cover, internals, then base. Difficulty is based on dependency depth and storage pressure, not a claim of measured human difficulty. The templates reuse the game's existing original artwork and physics; no new machine-specific art was added for this content update.

## Generate additional orders

```sh
npm run generate:levels -- --count 12
npm run generate:levels -- --count 100 --check-only
npm run generate:levels -- --count 100
npm test
npm run preview
```

`--count` is the number of generated entries after the original 18 (100 means 118 total). `--check-only` validates without modifying the shipped catalog. Default seed: 157031. The CLI accepts 1–500 generated entries and optional `--seed` for dry-run experiments. Existing generated entries cannot be replaced, shortened, or reseeded by the writer; this protects save replay and stable IDs. New entries must append the existing prefix. The validation loop can try up to 80 candidates per order, and fails without writing if no candidate passes. On-device level data is precomputed; the level layout search is not performed on the phone. Color assignment uses the stable model seed at startup.

The generator validates bench boundaries, screw head clearance, same-plane non-overlap, legal removal sequences, mechanical stage locks, sorting and complete solution replay using the same gameplay engine as the game. Both the construction witness and the bounded hint solver must win without boosters. The maximum 10 plates / 30 screws per order is intentional because the model uses a 32-bit removal mask. The catalog can scale in number of levels without increasing the per-level screw limit. No guarantee that every arbitrary player move remains solvable; Undo, Hint and Extra Slot retain their existing behavior.

## Validation

46 automated tests pass, including deterministic catalog reproduction, exact v1.4 level fingerprint, cover/retainer gating, save and restore, and 100 seeded candidates. Separate dry runs validated 112 and 500 generated orders, without modifying the 30-level playable catalog. All existing assets were compared against the previous project ZIP. Existing profile storage key is retained; the old 18-level completed profile unlocks Level 19 automatically. A saved run can continue at the same browser origin, but local storage is not shared automatically between different HTML file paths or hosted origins.

Browser test results are documented in README. Physical Android performance, actual production hosting, human difficulty balance and new custom machinery artwork are not verified by the generator. Advertising and Android packaging remain out of scope.
