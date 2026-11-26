import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CONFIG } from '../src/config.js';
import { GENERATED_LEVELS } from '../src/game/generated-levels.js';
import { candidate, GENERATION_SEED } from '../src/game/level-generator.js';
import {
  levels,
  makeLevel,
  initialModel,
  applyRemoval,
  isExposed,
  solve,
  stageLocked,
  stageInfo,
} from '../src/game/model.js';
import { replay, loadProfile, saveRun, restoreRun, parts } from '../src/systems/storage.js';

const hash = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex');

const frozen = levels
  .slice(0, 18)
  .map(({ index, name, plates, screws, queue, stops, contacts, stages, requires, witness }) => ({
    index,
    name,
    plates,
    screws,
    queue,
    stops,
    contacts,
    stages,
    requires,
    witness,
  }));

test('original eighteen orders preserve exact geometry, fasteners, colors and dependencies', () => {
  assert.equal(
    hash(frozen),
    '0f5d25e70a1444da201a2e793ef85185f6eea6695c4451829f69cbd72bebc9b5'
  );
});

test('catalog contains at least twelve generated orders with unique deterministic layouts', () => {
  assert.ok(levels.length >= 30);
  assert.equal(levels.length, 18 + GENERATED_LEVELS.length);
  const layouts = new Set();
  for (let i = 0; i < GENERATED_LEVELS.length; i++) {
    const d = GENERATED_LEVELS[i];
    assert.deepEqual(d, candidate(i + 19, 0, GENERATION_SEED));
    assert.ok(!layouts.has(hash(d.plates)));
    layouts.add(hash(d.plates));
    assert.ok(d.plates.length <= 10);
    assert.ok(d.requires[0].length === d.plates.length - 1);
    for (const [id, deps] of Object.entries(d.requires)) {
      assert.ok(deps.every((x) => x > +id && x < d.plates.length));
    }
  }
});

test('all generated orders are solvable without boosters and keep storage below capacity', () => {
  for (const l of levels.slice(18)) {
    for (const moves of [l.witness, solve(l, initialModel(l))]) {
      assert.ok(moves, l.name);
      const s = replay(l, moves);
      assert.equal(s.status, 'won', l.name);
      assert.ok(s.peak < CONFIG.traySize);
      assert.equal(s.removed, l.screws.length);
    }
  }
});

test('cover and chained retaining carriers lock the correct fasteners', () => {
  for (const l of levels.slice(18)) {
    const top = l.plates.at(-1);
    const s = initialModel(l);
    assert.equal(stageInfo(l, s).step, 1);
    assert.ok(l.screws.filter((q) => q.plate !== top.id).every((q) => !isExposed(l, s, q.id)));
    const after = replay(l, top.ids);
    assert.equal(stageInfo(l, after).step, 2);
    for (const p of l.plates.slice(1, -1)) {
      if (l.requires[p.id].some((id) => id !== top.id)) {
        assert.ok(stageLocked(l, after, p.id));
      }
    }
    const end = replay(l, l.witness.slice(0, -3));
    assert.equal(stageInfo(l, end).step, 3);
    assert.equal(stageLocked(l, end, 0), false);
  }
});

test('level 30 saves restore deterministically with an extra slot and retain old unlocks', () => {
  const original = globalThis.localStorage;
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, String(v)),
  };
  try {
    storage.set(
      CONFIG.storage,
      JSON.stringify({
        clears: Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i, 500])),
        music: false,
      })
    );
    const old = loadProfile();
    assert.equal(old.unlocked, 19);
    assert.equal(parts(old), 100);
    assert.equal(old.music, false);
    storage.set(
      CONFIG.storage,
      JSON.stringify({
        clears: Object.fromEntries(Array.from({ length: 29 }, (_, i) => [i, 500])),
      })
    );
    const p = loadProfile();
    assert.equal(p.unlocked, 30);
    const l = levels[29];
    const actions = ['drill', ...l.witness.slice(0, -1)];
    saveRun({ level: l, state: replay(l, actions), actions, undos: 1, hints: 2 });
    const restored = restoreRun(p);
    assert.deepEqual(restored.actions, actions);
    assert.deepEqual(restored.state, replay(l, actions));
    assert.equal(applyRemoval(l, restored.state, l.witness.at(-1)).status, 'won');
  } finally {
    globalThis.localStorage = original;
  }
});

test('generation scales to 100 orders using stable seeds and verified no-booster solutions', () => {
  for (let i = 19; i < 119; i++) {
    const a = candidate(i);
    const b = candidate(i);
    assert.deepEqual(a, b);
    const l = makeLevel(i - 1, a);
    assert.equal(replay(l, l.witness).status, 'won');
    assert.ok(solve(l, initialModel(l)));
  }
});

test('30-screw bound is enforced before 32-bit mask overflow', () => {
  const def = candidate(30);
  assert.throws(
    () =>
      makeLevel(30, {
        ...def,
        plates: Array.from({ length: 11 }, () => def.plates[0]),
        queue: Array(11).fill(0),
      }),
    /Invalid level/
  );
});
