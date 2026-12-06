import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { levels, initialModel, solve } from '../src/game/model.js';
import {
  weekKey,
  validWeek,
  weeklyLevel,
  simulate,
  CHAPTERS,
  chapterFor,
} from '../src/game/challenges.js';
import { recordEfficiency, efficiency } from '../src/systems/progression.js';
import {
  loadProfile,
  saveProfile,
  saveRun,
  restoreRun,
  replay,
  parts,
} from '../src/systems/storage.js';

function withStorage(fn) {
  const old = globalThis.localStorage;
  const m = new Map();
  globalThis.localStorage = {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
  };
  try {
    fn(m);
  } finally {
    globalThis.localStorage = old;
  }
}

test('100 campaign orders and five chapters, all machines attainable', () => {
  assert.equal(levels.length, 100);
  assert.equal(CHAPTERS.length, 5);
  assert.equal(chapterFor(0), CHAPTERS[0]);
  assert.equal(chapterFor(99), CHAPTERS[4]);
  assert.ok(CONFIG.machines.at(-1).parts <= levels.reduce((n, l) => n + l.plates.length, 0));
  for (const level of levels) {
    assert.equal(efficiency({ level, state: simulate(level, level.witness), undos: 2, hints: 3 }), 3);
  }
});

test('local Monday keys span month and year boundaries; weekly puzzles are deterministic and solvable', () => {
  assert.equal(weekKey(new Date(2027, 0, 1, 18)), '2026-12-28');
  assert.equal(weekKey(new Date(2027, 0, 4, 1)), '2027-01-04');
  assert.equal(validWeek('2026-12-29'), false);
  for (let i = 0; i < 52; i++) {
    const d = new Date(2026, 0, 5 + i * 7, 12);
    const key = weekKey(d);
    const l = weeklyLevel(key);
    assert.deepEqual(l, weeklyLevel(key));
    assert.equal(simulate(l, l.witness).status, 'won');
    assert.ok(solve(l, initialModel(l)));
  }
});

test('weekly rewards are isolated, unique and saved across reload', () =>
  withStorage(() => {
    const p = loadProfile();
    const date = '2026-11-23';
    const level = weeklyLevel(date);
    const state = simulate(level, level.witness);
    const r = { kind: 'weekly', date, level, state, undos: 2, hints: 3 };
    assert.equal(recordEfficiency(p, r).newStamp, true);
    assert.equal(recordEfficiency(p, r).newStamp, false);
    assert.deepEqual(p.clears, {});
    assert.deepEqual(p.daily, {});
    assert.equal(parts(p), 0);
    assert.equal(p.unlocked, 1);
    saveProfile(p);
    assert.deepEqual(loadProfile().weekly, p.weekly);
    const actions = level.witness.slice(0, 3);
    saveRun({ ...r, actions, state: replay(level, actions) });
    const restore = restoreRun(p);
    assert.equal(restore.kind, 'weekly');
    assert.equal(restore.date, date);
    assert.deepEqual(restore.state, replay(level, actions));
  }));

test('v1.6 save unlocks 31, Expert runs restore and reject tool actions', () =>
  withStorage((m) => {
    m.set(
      CONFIG.storage,
      JSON.stringify({
        clears: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, 500])),
        ratings: { 0: 3 },
        daily: { '2026-11-25': { stars: 3, score: 700 } },
      })
    );
    const p = loadProfile();
    assert.equal(p.unlocked, 31);
    assert.equal(parts(p), 186);
    assert.equal(p.ratings[0], 3);
    assert.equal(p.daily['2026-11-25'].stars, 3);
    assert.equal(p.difficulty, 'standard');
    const level = levels[30];
    const actions = level.witness.slice(0, 3);
    const r = {
      level,
      kind: 'campaign',
      difficulty: 'expert',
      actions,
      state: replay(level, actions),
      undos: 2,
      hints: 3,
    };
    saveRun(r);
    assert.equal(restoreRun(p).difficulty, 'expert');
    saveRun({ ...r, hints: 2 });
    assert.equal(restoreRun(p), null);
    p.clears[30] = 700;
    recordEfficiency(p, { ...r, state: simulate(level, level.witness) });
    assert.equal(p.expert[30], true);
    saveProfile(p);
    assert.equal(loadProfile().expert[30], true);
  }));
