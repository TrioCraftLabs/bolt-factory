# Bolt Factory v1.7 — Factory divisions

## Release scope

- 100 campaign orders (798 plates, 2,394 screws), including the exact original 30 level definitions. The 70 additional orders use the stable seeded generator, existing four layout families and mechanical profiles. Each passed geometry, witness, and hint-solver checks. This is template-based procedural expansion, not 70 individually sculpted machines.
- Five chapters of 20 orders, with original illustrated division cards, named work areas and different bench surface palettes. The grouping is a visual organization of the existing progression, not a new physics system. Only one chapter's tiles are rendered at a time.
- Standard mode retains all existing rules. Expert mode disables Undo, Hint and Extra slot (including keyboard shortcuts and failure recovery); successful Expert campaign clears earn a separate permanent certification. No score multiplier or duplicate parts. The selected difficulty applies when a new campaign order starts; ongoing orders retain their saved difficulty. Daily, weekly and editor runs use Standard rules.
- Weekly dispatch: Monday-based local calendar, separate deterministic puzzle and permanent certificate per week. Replay improves score/rating without duplicate rewards. A saved weekly run retains its original date even after rollover. Weekly certificates are separate from daily stamps and campaign/daily gold seals. No server or network required; device clock changes can affect available dates.
- Twelve Workshop machines: previous eight plus twin rotary pump (260 parts), servo press (380), axial compressor (520), and factory powertrain (700). New machines have distinct original SVG artwork and staggered assembly sequences. All are attainable with campaign parts. Three new achievements recognize 100 campaign clears, four weekly certificates and ten Expert clears.

## Test

Extract, run `npm start`, then open `http://127.0.0.1:8765`. Or open the self-contained playable HTML. Node.js 18+ is required only for the development server/build tools. No dependency installation needed. `npm test` runs the 58 automated tests. `npm run preview` exports the standalone HTML; `npm run generate:levels -- --count 82` regenerates the current validated catalog and refuses to change existing generated definitions.

All 100 orders solved by the automated model; all 100 also have an attainable three-star clear. The generation script validated 82 generated campaign orders, and tests validated 52 weekly dates. Browser checks used Chromium with in-memory HTML and a localStorage test shim: chapter switching and artwork loading, Expert clear and disabled tools, weekly save/resume and completion, 12-machine Workshop, and final campaign order completion. Level 100 was entered with a seeded 99-level completed profile. All seven prior assets and all 30 prior level definitions compared unchanged. Physical Android and performance profiling are still outstanding. No monetization or native packaging is included.

The same storage key is retained. Completed levels, ratings, parts, daily orders and unfinished supported runs survive migration on the same origin. Separate standalone file paths or browser origins may not share localStorage automatically. The puzzle remains constrained 2.5D physics, with free-body effects in the recovery chute.
