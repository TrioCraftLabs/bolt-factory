import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { sanitizeProfile } from '../src/systems/storage.js';
import {
  calculateWinTokens,
  getToolRefillCost,
  canSpendTokens,
  spendTokens,
  canClaimShiftCheckin,
  claimShiftCheckin,
  nextPrecisionCombo,
  blitzTimeBonus,
} from '../src/systems/shift-economy.js';
import { i18n, I18N_DICTS, SUPPORTED_LANGUAGES } from '../src/systems/i18n.js';

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('sanitizeProfile adds v2.3 defaults and validates new fields while preserving legacy data', () => {
  const def = sanitizeProfile(null);
  assert.equal(def.tokens, 50);
  assert.equal(def.blitzBest, 0);
  assert.equal(def.blitzClears, 0);
  assert.equal(def.dailyClaimDate, '');
  assert.equal(def.shiftStreak, 0);
  assert.equal(def.language, 'en');

  const custom = sanitizeProfile({
    clears: { 0: 450 },
    tokens: 240,
    blitzBest: 1200,
    blitzClears: 3,
    dailyClaimDate: '2026-12-02',
    shiftStreak: 5,
    language: 'gu',
  });
  assert.equal(custom.best, 450);
  assert.equal(custom.tokens, 240);
  assert.equal(custom.blitzBest, 1200);
  assert.equal(custom.blitzClears, 3);
  assert.equal(custom.dailyClaimDate, '2026-12-02');
  assert.equal(custom.shiftStreak, 5);
  assert.equal(custom.language, 'gu');

  const invalid = sanitizeProfile({
    tokens: -10,
    blitzBest: 'bad',
    dailyClaimDate: '2026-99-99',
    shiftStreak: -3,
    language: 'fr',
  });
  assert.equal(invalid.tokens, 50);
  assert.equal(invalid.blitzBest, 0);
  assert.equal(invalid.dailyClaimDate, '');
  assert.equal(invalid.shiftStreak, 0);
  assert.equal(invalid.language, 'en');
});

test('shift-economy computes tokens, tool refills, daily check-in, streaks, and blitz bonuses', () => {
  assert.equal(calculateWinTokens(1, 'campaign', false), 15);
  assert.equal(calculateWinTokens(3, 'campaign', false), 25);
  assert.equal(calculateWinTokens(3, 'daily', false), 35);
  assert.equal(calculateWinTokens(2, 'campaign', true), 30);

  assert.equal(getToolRefillCost('undo'), 25);
  assert.equal(getToolRefillCost('hint'), 30);
  assert.equal(getToolRefillCost('drill'), 45);
  assert.equal(getToolRefillCost('salvage'), 35);

  const p = sanitizeProfile(null);
  assert.equal(canSpendTokens(p, 50), true);
  assert.equal(canSpendTokens(p, 60), false);
  assert.equal(spendTokens(p, 30), true);
  assert.equal(p.tokens, 20);
  assert.equal(spendTokens(p, 30), false);

  assert.equal(canClaimShiftCheckin(p, '2026-12-02'), true);
  const firstClaim = claimShiftCheckin(p, false, '2026-12-02');
  assert.ok(firstClaim.coinsAwarded >= 25);
  assert.equal(firstClaim.newStreak, 1);
  assert.equal(canClaimShiftCheckin(p, '2026-12-02'), false);
  assert.equal(claimShiftCheckin(p, false, '2026-12-02').coinsAwarded, 0);

  const doubledNextDay = claimShiftCheckin(p, true, '2026-12-03');
  assert.ok(doubledNextDay.coinsAwarded >= 50);
  assert.equal(doubledNextDay.newStreak, 2);

  // Precision Combo Streak: direct toolbox hits increment streak and award bonus, tray resets to 0
  const s1 = nextPrecisionCombo(0, true);
  assert.deepEqual(s1, { streak: 1, bonus: 0 });
  const s2 = nextPrecisionCombo(s1.streak, true);
  assert.deepEqual(s2, { streak: 2, bonus: 5 });
  const s3 = nextPrecisionCombo(s2.streak, true);
  assert.deepEqual(s3, { streak: 3, bonus: 10 });
  const sReset = nextPrecisionCombo(s3.streak, false);
  assert.deepEqual(sReset, { streak: 0, bonus: 0 });

  assert.equal(blitzTimeBonus(42800), 420);
  assert.equal(blitzTimeBonus(0), 0);
  assert.equal(blitzTimeBonus(-100), 0);
});

test('i18n supports en, gu, and hi with matching translation keys', () => {
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((l) => l.code),
    ['en', 'gu', 'hi']
  );
  const keys = Object.keys(I18N_DICTS.en);
  assert.ok(keys.includes('mode_standard'));
  assert.ok(keys.includes('mode_blitz'));
  assert.ok(keys.includes('mode_expert'));
  assert.ok(keys.includes('tokens'));
  assert.ok(keys.includes('share_result'));
  for (const code of ['gu', 'hi']) {
    for (const k of keys) {
      assert.ok(typeof I18N_DICTS[code][k] === 'string' && I18N_DICTS[code][k].length > 0, `Missing ${code}.${k}`);
    }
  }
  i18n.setLanguage('gu');
  assert.equal(i18n.getLanguage(), 'gu');
  assert.notEqual(i18n.t('mode_blitz'), 'mode_blitz');
  i18n.setLanguage('en');
});

test('Play Store lobby, Blitz HUD, Streak pill, Share button, Language switcher, and fluid clamp CSS exist', () => {
  const html = read('index.html');
  const ctrl = read('src/ui/controller.js');
  const css = read('styles/main.css');
  assert.match(html, /bf-lobby/);
  assert.match(html, /bf-stage/);
  assert.match(html, /bf-mode-pill/);
  assert.match(html, /id="tokenPill"/);
  assert.match(html, /id="blitzTimer"/);
  assert.match(html, /id="streakPill"/);
  assert.match(ctrl, /shareOrderResult/);
  assert.match(ctrl, /langSelect/);
  assert.match(ctrl, /dailyShiftClaimBtn/);
  assert.match(css, /\.bf-lobby/);
  assert.match(css, /\.bf-rail-btn/);
  assert.match(css, /clamp\(/);
});
