# Bolt Factory v2.3.0 Implementation Plan

> **For agentic workers:** Follow TDD (`test-driven-development`), preserve all existing 91 automated tests (`device-save`, `regression`, `android`, `engagement`, `expansion`, `polish`, `rigid-body`), and keep raw Unicode UI glyphs out of `index.html` and UI templates (`bf-*` SVG sprite symbols only).

**Goal:** Transform [Bolt-Factory](d:/GameStudio/Projects/Bolt-Factory/Game-Source) into a modern Play Store arcade puzzle showcase featuring a Bounce Bash–inspired Industrial Lobby, Precision Tokens economy, Factory Blitz 90s time-attack mode, Precision Combo Streak multiplier, Salvage & 2x Tokens rewarded ad hooks, Share Order card, `EN / GU / HI` language switcher, and fluid `clamp()` responsive sizing across `320x568` to `412x924`.

---

### Task 1: Failing Tests First (TDD Red)
1. Update `tests/regression.test.js` to also verify new SVG symbols in `index.html` (`bf-play`, `bf-bolt`, `bf-coin`, `bf-share`, `bf-star`, `bf-clock`, `bf-tools`, `bf-help`).
2. Add `tests/v23-features.test.js` covering:
   - `sanitizeProfile` migration & validation for `tokens` (default 50, non-negative safe int), `blitzBest`, `blitzClears`, `dailyClaimDate`, `shiftStreak`, `language` (`en | gu | hi`), while keeping all legacy save/difficulty checks passing.
   - New pure module `src/systems/shift-economy.js`:
     - `calculateWinTokens(stars, kind, isBlitz)` (`15..35` Precision Tokens earned cleanly per clear).
     - `getToolRefillCost(tool)` (`undo: 25`, `hint: 30`, `drill: 45`, `salvage: 35`).
     - `canSpendTokens(profile, amount)` & `spendTokens(profile, amount)`.
     - `canClaimShiftCheckin(profile, dateStr)` & `claimShiftCheckin(profile, doubleBonus, dateStr)` (`+25` base + streak bonus up to `+50`, `2x` on rewarded ad, strictly once per local date).
     - `nextPrecisionCombo(currentCombo, directToBox)` (`directToBox ? currentCombo + 1 : 0`, bonus points `(combo - 1) * 5` capped nicely).
     - `blitzTimeBonus(remainingMs)` (`Math.max(0, Math.floor(remainingMs / 1000)) * 10`).
   - New localization module `src/systems/i18n.js` with `SUPPORTED_LANGUAGES` (`en`, `gu`, `hi`) and symmetric non-empty keys across English, Gujarati, and Hindi.
   - Structural assertions checking `index.html`, `src/ui/controller.js`, and `styles/main.css` for the Play Store Lobby (`.bf-lobby`, `.bf-stage`, `.bf-rails`, `.bf-mode-pill`, `#blitzTimer`, `#streakPill`, `#tokenPill`, `#shareResultBtn`, `#langSelect`, and fluid `clamp()` CSS).
3. Run `npm test` to confirm TDD Red before writing implementation modules.

### Task 2: Core Economy, Blitz, Streak, Save & I18n Modules
- **`src/systems/shift-economy.js`**: Implement pure, deterministic functions for Precision Tokens, Daily Shift Check-in + 2x Ad multiplier, Tool/Salvage token refills, Precision Combo Streak scoring, and Factory Blitz timer scoring.
- **`src/systems/storage.js`**: Update `sanitizeProfile(v)` for `tokens`, `blitzBest`, `blitzClears`, `dailyClaimDate`, `shiftStreak`, and `language`.
- **`src/systems/i18n.js`**: Lightweight ES-module translation service supporting `en`, `gu`, and `hi` with parameter formatting (`{n}`, `{name}`, etc.).

### Task 3: UI Controller & Play Store Lobby + Fluid CSS
- **`index.html`**:
  - Add SVG sprite symbols `#bf-play`, `#bf-bolt`, `#bf-coin`, `#bf-share`, `#bf-star`, `#bf-clock`, `#bf-tools`, `#bf-help` without any raw Unicode emojis.
  - Redesign `#menu` into a clean Play Store Industrial Lobby (`bf-lobby`):
    - **Top bar:** `[Profile] [?] [Settings]` left; `[Best] [Tokens +]` right.
    - **Centerpiece Stage (`bf-stage`):** Active Workshop machine centerpiece + current order/progress badge, flanked by compact Left Rail (`Levels`, `Daily`, `Weekly`) and Right Rail (`Workshop`, `Showcase`, `Awards`), plus slim secondary row (`Finishes` + `Level Editor`). Preserves every existing button ID (`profileBtn`, `settingsBtn`, `helpBtn`, `playBtn`, `levelsBtn`, `workshopBtn`, `dailyBtn`, `achievementsBtn`, `weeklyBtn`, `editorBtn`, `showcaseBtn`, `finishesBtn`, `difficultySelect`).
    - **Bottom Control Dock (`bf-dock`):** 3-segment Mode Pill `[ STANDARD | BLITZ | EXPERT ]`, contextual strip (Chapter & Next Machine OR 90s Blitz Best OR Expert badge), and chunky 3D gradient Play CTA (plus `Continue` + `New Order` flex row when a run is paused in progress).
  - Add `#blitzTimer` and `#streakPill` badges in `#game` HUD without disturbing board sizing.
- **`src/ui/controller.js`**:
  - Wire Mode Pill (`standard | blitz | expert`) cleanly to `#difficultySelect` and `run`.
  - Track live **Precision Combo Streak** on direct toolbox placements and update `#streakPill` + HUD bonus points.
  - Manage **Factory Blitz** 90s countdown timer (pauses accurately during modals/ads/backgrounding and triggers clean Blitz summary on timeout or win).
  - Allow buying extra **Undo / Hint / Extra Slot** with Precision Tokens when free charges hit `0` (in Standard/Blitz modes; Expert stays tool-free!), plus **Tray Salvage Undo** on loss (`35 Tokens` or `Watch Ad` when `ads.enabled`).
  - Add **Daily Shift Check-in** (`+Tokens` / `Watch Ad 2x`) inside `#daily` screen.
  - Add **Share Result Card** (`navigator.share` / clipboard copy) and **`Watch Ad · 2x Tokens`** on `showResult(win)` modal, and **Language Picker** (`EN / GU / HI`) inside Settings.
- **`styles/main.css`**: Implement fluid `clamp()` typography, button heights, rail widths, stage scaling, and flex CTA rows so `320x568` through `412x924` display cleanly inside the viewport without horizontal overflow or crowding.

### Task 4: Verification & APK Build
- Run `npm test` (confirm all 91 existing + new v2.3 tests pass).
- Run `npm run build` and `npm run preview`.
- Run headless Chrome CDP verification across `320x568`, `375x679`, `390x844`, and `412x924` inspecting rendered screenshots visually (`read_file`).
- Bump `Game-Source/package.json` to `2.3.0`, compile `npm run android:apk`, verify outputs in `Game-Source/APK/`, outer `APK/`, and `D:\GameStudio\APK\`, re-run final `npm test`.
