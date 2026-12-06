import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOWCASE } from '../src/game/showcase.js';
import { levels, initialModel, solve } from '../src/game/model.js';
import { insideBench } from '../src/game/geometry.js';
import { simulate } from '../src/game/challenges.js';
import {
  BENCHES,
  benchUnlocked,
  selectedBench,
  cleanPolish,
  guideText,
} from '../src/systems/polish.js';
import { CONFIG } from '../src/config.js';
import {
  loadProfile,
  saveProfile,
  saveRun,
  restoreRun,
  replay,
  parts,
} from '../src/systems/storage.js';
import { recordEfficiency, totals } from '../src/systems/progression.js';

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

test('four handcrafted showcases are legal and solvable without tools', () => {
  assert.equal(levels.length, 100);
  assert.equal(SHOWCASE.length, 4);
  for (const l of SHOWCASE) {
    assert.ok(l.plates.every(insideBench));
    assert.equal(simulate(l, l.witness).status, 'won');
    assert.ok(solve(l, initialModel(l)));
  }
});

test('workbench finishes unlock at exact milestones and invalid saves fall back', () => {
  for (const b of BENCHES) {
    const clears = Object.fromEntries(Array.from({ length: b.required }, (_, i) => [i, 100]));
    assert.equal(benchUnlocked({ clears }, b), true);
    assert.equal(selectedBench({ clears, bench: b.id }).id, b.id);
    if (b.required) {
      delete clears[b.required - 1];
      assert.equal(benchUnlocked({ clears }, b), false);
      assert.equal(selectedBench({ clears, bench: b.id }).id, 'chapter');
    }
  }
  assert.equal(cleanPolish({ bench: 'unknown' }, {}).bench, 'chapter');
});

test('showcase ratings isolated, cannot downgrade, and run restores correctly', () =>
  withStorage(() => {
    const p = loadProfile();
    const level = SHOWCASE[0];
    const actions = level.witness.slice(0, 3);
    const r = {
      level,
      kind: 'showcase',
      actions,
      state: replay(level, actions),
      undos: 2,
      hints: 3,
    };
    saveRun(r);
    assert.deepEqual(restoreRun(p).state, r.state);
    const win = { ...r, state: simulate(level, level.witness) };
    assert.equal(recordEfficiency(p, win).newStamp, true);
    assert.equal(recordEfficiency(p, win).newStamp, false);
    recordEfficiency(p, { ...win, hints: 2 });
    assert.equal(p.showcase[100].stars, 3);
    assert.equal(parts(p), 0);
    assert.deepEqual(totals(p), { stars: 0, seals: 0, stamps: 0 });
    saveProfile(p);
    assert.deepEqual(loadProfile().showcase, p.showcase);
  }));

test('old profiles migrate and cosmetic settings persist and retired options are ignored', () =>
  withStorage((m) => {
    m.set(
      CONFIG.storage,
      JSON.stringify({ clears: Object.fromEntries(Array.from({ length: 5 }, (_, i) => [i, 500])) })
    );
    const p = loadProfile();
    assert.equal(p.unlocked, 6);
    assert.equal(p.bench, 'chapter');
    assert.equal(p.guide, true);
    p.bench = 'cobalt';
    p.lowEffects = true;
    p.guide = false;
    saveProfile(p);
    const q = loadProfile();
    assert.equal(q.bench, 'cobalt');
    assert.equal('lowEffects' in q, false);
    assert.equal(q.guide, false);
  }));

test('training is contextual and never gives Expert or showcase assistance', () => {
  const run = { kind: 'campaign', level: levels[0], state: initialModel(levels[0]) };
  assert.match(guideText(run), /Match an exposed bolt/);
  assert.equal(guideText({ ...run, difficulty: 'expert' }), '');
  assert.equal(guideText({ ...run, kind: 'showcase' }), '');
  assert.equal(guideText({ ...run, level: levels[3] }), '');
});
