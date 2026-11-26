# Bolt Factory v1.6 — Factory Dispatch and Design Bench

This update preserves all 30 campaign orders, 186 plates, 558 screws, existing art/audio files, physics, scoring, and the procedural catalog generator. Advertising, Android packaging and further campaign expansion are out of scope.

## Daily orders

Open **Daily order** from Home. The local calendar date seeds one repeatable generated puzzle. The generator verifies the construction sequence and bounded solver before displaying it. A date stays attached to an active saved order, so an unfinished puzzle can continue after midnight. A first successful clear records one permanent dispatch stamp; replays can improve the best score and rating, but never duplicate the stamp. Daily results do not modify the campaign best score, unlocked levels, or recovered parts. No server clock, leaderboards, anti-clock-tampering or network rewards are implemented.

## Efficiency and achievements

Every completed puzzle is rated from one to three stars, without altering its existing score:

- Three stars: no Undo, Hint or Extra Slot used, and peak waiting-tray occupancy is at or below the displayed reference target. The target is measured from that level's verified construction witness (so a three-star clear is attainable for every shipped campaign and daily order).
- Two stars: no Extra Slot used and peak occupancy no greater than the reference target plus one, capped at four.
- One star: any other successful clear.

Only the highest earned rating is saved. Each campaign level or daily date can earn one gold seal for a perfect clear. Gold seals and dispatch stamps are permanent collectibles, not spendable currency. Seven achievements track campaign completion, perfect clears, campaign stars, daily participation and recovered parts. Older v1.5 clears remain complete but unrated until replayed; historical booster usage was not stored, so no retroactive ratings are invented.

## Three additional Workshop machines

The original five remain intact. New original SVG assembly components are added for the Hydraulic power unit (115 campaign parts), Industrial generator (145), and Planetary gearbox (180). They assemble at the existing cumulative recovered-part thresholds and can be replayed from the Workshop. All eight machines are reachable from the existing 186 campaign parts.

## Visual level editor

Open **Level editor**. Drag a visible plate on the schematic or select its layer and change X/Y, length, width, angle, and profile. Choose the toolbox color at each sequence position (not the individual bolt colors); the existing deterministic color-mixing system assigns screw colors. Add/remove plates (2–10), choose a target storage pressure, or enable sequential retaining locks. Validate checks the allowed schema, bench boundaries, and a complete booster-free solution using the existing model and bounded solver (12,000 nodes). A failure means no solution was found within that limit, not proof of impossibility. The editor does not expose arbitrary same-plane collision IDs, individual screw positions, custom artwork, or a full interlock graph. The editor preview is a schematic; the test uses the actual game renderer and physics.

Use **Save draft** to store one local editable layout and **Test play** to open a validated puzzle. Custom runs are separate in reward logic: no campaign unlocks, best-score changes, parts, stars or stamps are granted permanently. Test runs show a transient rating. The game has one active run slot shared by campaign, daily and custom mode; starting another order asks before replacing a playing run. The draft is stored separately. No cloud editor or publication/sharing feature is provided.

## Files and testing

- `src/game/challenges.js`: deterministic daily construction, safe editor schema and validation.
- `src/systems/progression.js`: rating rules, rewards and achievements.
- `src/ui/editor.js`: visual editor and local draft.
- `src/ui/controller.js`, `src/systems/storage.js`, `index.html`, `styles/main.css`: screens, isolated reward paths and save migration.
- `src/render/assembly.js`, `src/config.js`: three new original animated machine designs.
- `tests/engagement.test.js`: daily generation, all campaign perfect-clear targets, old profile migration, duplicate rewards, editor validation, special run saves and achievements.

54 automated tests passed, all 30 campaign orders completed in a Chromium browser harness with three-star clears, and 30 daily dates validated in automated tests. Browser checks included daily replay, persistence, custom puzzle validation and reward isolation, machine replay, 320×568/390×844/768×1024/932×430 horizontal overflow checks, and a normal-motion touch extraction on Level 30. The browser harness used in-memory HTML with simulated localStorage; actual physical Android performance remains unverified. File/host origins store their progress separately. No third-party assets or libraries were added.
