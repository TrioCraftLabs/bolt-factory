import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { levels, initialModel, solve } from '../src/game/model.js';
import {
  dateKey,
  dailyLevel,
  validDate,
  defaultDraft,
  cleanDraft,
  validateDraft,
  simulate,
} from '../src/game/challenges.js';
import {
  efficiency,
  ratingTarget,
  recordEfficiency,
  totals,
  achievements,
} from '../src/systems/progression.js';
import {
  loadProfile,
  saveProfile,
  saveRun,
  restoreRun,
  parts,
  replay,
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

const complete = (level, kind = 'campaign', meta = {}) => ({
  level,
  kind,
  ...meta,
  state: simulate(level, level.witness),
  actions: level.witness,
  undos: CONFIG.undos,
  hints: CONFIG.hints,
});

test('daily orders are deterministic and solvable across 30 dates, including leap day', () => {
  for (let i = 1; i <= 30; i++) {
    const d = `2026-11-${String(i).padStart(2, '0')}`;
    const a = dailyLevel(d);
    assert.deepEqual(a, dailyLevel(d));
    assert.equal(simulate(a, a.witness).status, 'won');
    assert.ok(solve(a, initialModel(a)));
  }
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2026-02-29'), false);
  assert.equal(dateKey(new Date(2026, 10, 25, 23, 59)), '2026-11-25');
});

test('all 30 campaign levels have an attainable perfect rating; booster use reduces it', () => {
  for (const l of levels) {
    const r = complete(l);
    assert.equal(efficiency(r), 3);
    assert.ok(r.state.peak <= ratingTarget(l));
    assert.equal(efficiency({ ...r, hints: 2 }), 2);
    assert.equal(efficiency({ ...r, undos: 1 }), 2);
    assert.equal(efficiency({ ...r, state: { ...r.state, capacity: 6 } }), 1);
  }
});

test('ratings migrate without retroactively granting medals and cannot downgrade or duplicate', () =>
  withStorage((m) => {
    m.set(CONFIG.storage, JSON.stringify({ clears: { 0: 400 } }));
    const p = loadProfile();
    assert.equal(p.unlocked, 2);
    assert.deepEqual(p.ratings, {});
    assert.equal(parts(p), 2);
    const r = complete(levels[0]);
    assert.equal(recordEfficiency(p, r).newSeal, true);
    assert.equal(recordEfficiency(p, r).newSeal, false);
    recordEfficiency(p, { ...r, hints: 2 });
    assert.equal(p.ratings[0], 3);
    saveProfile(p);
    assert.deepEqual(totals(loadProfile()), { stars: 3, seals: 1, stamps: 0 });
  }));

test('daily rewards are unique per date and never alter campaign rewards', () =>
  withStorage(() => {
    const p = loadProfile();
    const date = '2026-11-25';
    const r = complete(dailyLevel(date), 'daily', { date });
    assert.equal(recordEfficiency(p, r).newStamp, true);
    assert.equal(recordEfficiency(p, r).newStamp, false);
    assert.equal(totals(p).stamps, 1);
    assert.equal(totals(p).seals, 1);
    assert.equal(p.unlocked, 1);
    assert.equal(parts(p), 0);
    assert.equal(p.best, 0);
    recordEfficiency(p, complete(dailyLevel('2026-11-26'), 'daily', { date: '2026-11-26' }));
    assert.equal(totals(p).stamps, 2);
    saveProfile(p);
    assert.deepEqual(loadProfile().daily, p.daily);
  }));

test('editor validates geometry, size, color and solver; rejects invalid input', () => {
  const d = defaultDraft();
  const { level, solution } = validateDraft(d);
  assert.equal(simulate(level, solution).status, 'won');
  assert.equal(cleanDraft({ ...d, queue: [0, 1, 99] }), null);
  assert.equal(
    cleanDraft({ ...d, plates: Array(11).fill(d.plates[0]), queue: Array(11).fill(0) }),
    null
  );
  assert.throws(
    () => validateDraft({ ...d, plates: [[8, 8, 300, 180, 90, 'gear'], ...d.plates.slice(1)] }),
    /beyond/
  );
  assert.throws(
    () => validateDraft({ ...d, plates: [[180, 166, 160, 60, 0, '<svg>'], ...d.plates.slice(1)] }),
    /Invalid/
  );
  const chain = validateDraft({ ...d, chain: true });
  assert.equal(chain.level.requires[0][0], 1);
});

test('custom runs can be resumed and never award permanent progress', () =>
  withStorage(() => {
    const p = loadProfile();
    const draft = defaultDraft();
    const { level, solution } = validateDraft(draft);
    const actions = solution.slice(0, 2);
    saveRun({
      level,
      kind: 'custom',
      draft,
      actions,
      state: replay(level, actions),
      undos: 2,
      hints: 2,
    });
    const restored = restoreRun(p);
    assert.equal(restored.kind, 'custom');
    assert.deepEqual(restored.state, replay(level, actions));
    const r = { ...restored, state: simulate(level, solution) };
    recordEfficiency(p, r);
    assert.deepEqual(totals(p), { stars: 0, seals: 0, stamps: 0 });
    assert.deepEqual(p.clears, {});
  }));

test('daily active run preserves date and puzzle even after midnight', () =>
  withStorage(() => {
    const p = loadProfile();
    const date = '2026-11-24';
    const level = dailyLevel(date);
    const actions = level.witness.slice(0, 3);
    saveRun({ level, kind: 'daily', date, actions, state: replay(level, actions), undos: 2, hints: 3 });
    const r = restoreRun(p);
    assert.equal(r.date, date);
    assert.equal(r.kind, 'daily');
    assert.deepEqual(r.level, level);
    assert.deepEqual(r.state, replay(level, actions));
  }));

test('achievements derive from permanent progress, not replays', () =>
  withStorage(() => {
    const p = loadProfile();
    assert.equal(achievements(p, 0).filter((a) => a.value >= a.target).length, 0);
    p.clears[0] = 300;
    assert.equal(achievements(p, 2).filter((a) => a.value >= a.target).length, 1);
  }));
