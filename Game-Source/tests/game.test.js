import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import {
  levels,
  initialModel,
  applyRemoval,
  solve,
  isExposed,
  covered,
  routeColor,
} from '../src/game/model.js';
import { has, platePose, insideBench, bit } from '../src/game/geometry.js';
import {
  replay,
  parts,
  loadProfile,
  saveProfile,
  saveRun,
  restoreRun,
} from '../src/systems/storage.js';

test('all eight original orders solve by their verified witness and by hints without boosters', () => {
  for (const l of levels) {
    let s = initialModel(l);
    for (const id of l.witness) {
      assert.equal(isExposed(l, s, id), true);
      s = applyRemoval(l, s, id);
      assert.ok(s);
    }
    assert.equal(s.status, 'won');
    assert.equal(s.removed, l.screws.length);
    assert.equal(s.filled, l.queue.length);
    assert.equal(s.plates, l.plates.length);
    assert.equal(s.tray.length, 0);
    assert.equal(
      s.score,
      l.screws.length * 10 + l.queue.length * 60 + l.plates.length * 30 + (5 - s.peak) * 20
    );
    const solution = solve(l, initialModel(l));
    assert.ok(solution);
    assert.equal(replay(l, solution).status, 'won');
  }
});

test('two fasteners keep plate stationary; one outer fastener preserves pin and lowers center of mass', () => {
  const l = levels[0];
  const p = l.plates[0];
  const pin = l.screws[p.ids[0]];
  const m = bit(p.ids[1]) | bit(p.ids[2]);
  assert.equal(platePose(l, p, bit(p.ids[1])), p);
  const q = platePose(l, p, m);
  assert.notEqual(q.angle, p.angle);
  assert.ok(q.y > p.y);
  assert.ok(insideBench(q));
  assert.ok(Math.abs(q.x + Math.cos(q.rad) * pin.lx - Math.sin(q.rad) * pin.ly - pin.x) < 1e-8);
  assert.ok(Math.abs(q.y + Math.sin(q.rad) * pin.lx + Math.cos(q.rad) * pin.ly - pin.y) < 1e-8);
});

test('center fastener has no gravitational torque', () => {
  const l = levels[0];
  const p = l.plates[0];
  assert.equal(platePose(l, p, bit(p.ids[0]) | bit(p.ids[2])), p);
});

test('swing poses remain inside frame and preserve pin across all levels', () => {
  for (const l of levels) {
    for (const p of l.plates) {
      for (const id of p.ids) {
        const q = l.screws[id];
        const pose = platePose(l, p, p.mask ^ bit(id));
        if (pose !== p) {
          assert.ok(insideBench(pose));
        }
        assert.ok(
          Math.abs(pose.x + q.lx * Math.cos(pose.rad) - q.ly * Math.sin(pose.rad) - q.x) < 1e-8
        );
        assert.ok(
          Math.abs(pose.y + q.lx * Math.sin(pose.rad) + q.ly * Math.cos(pose.rad) - q.y) < 1e-8
        );
      }
    }
  }
});

test('coverage updates with moving plate geometry', () => {
  let changed = 0;
  for (const l of levels) {
    for (const p of l.plates) {
      for (const id of p.ids) {
        const s = initialModel(l);
        const before = l.screws.filter((q) => q.plate < p.id).map((q) => covered(l, s, q.id));
        s.mask = p.mask ^ bit(id);
        for (const [i, q] of l.screws.filter((q) => q.plate < p.id).entries()) {
          if (before[i] !== covered(l, s, q.id)) {
            changed++;
          }
        }
      }
    }
  }
  assert.ok(changed > 0);
});

test('covered and previously removed bolts cannot score twice', () => {
  const l = levels[1];
  const s = initialModel(l);
  const q = l.screws.find((q) => covered(l, s, q.id));
  assert.ok(q);
  assert.equal(applyRemoval(l, s, q.id), null);
  const id = l.witness[0];
  const n = applyRemoval(l, s, id);
  assert.equal(applyRemoval(l, n, id), null);
  assert.equal(n.removed, 1);
  assert.equal(s.removed, 0);
});

test('toolbox routing ships three matching bolts and moves waiting colors', () => {
  const l = { queue: [0, 1, 2] };
  const s = initialModel(l);
  routeColor(l, s, 2);
  routeColor(l, s, 2);
  assert.deepEqual(s.tray, [2, 2]);
  for (let i = 0; i < 3; i++) {
    routeColor(l, s, 0);
  }
  assert.equal(s.filled, 1);
  assert.equal(s.boxes[0].c, 2);
  assert.equal(s.boxes[0].n, 2);
  assert.deepEqual(s.tray, []);
});

test('search finds a legal tray-full loss, and replay can restore previous state', () => {
  let found = false;
  for (const l of levels.slice(3)) {
    let nodes = 0;
    function walk(s, a) {
      if (s.status === 'lost') {
        assert.equal(s.tray.length, s.capacity);
        assert.equal(replay(l, a.slice(0, -1)).status, 'playing');
        return true;
      }
      if (s.status !== 'playing' || ++nodes > 3000) {
        return false;
      }
      const options = l.screws
        .filter((q) => isExposed(l, s, q.id))
        .sort(
          (a, b) =>
            Number(s.boxes.some((x) => x?.c === a.c)) - Number(s.boxes.some((x) => x?.c === b.c))
        );
      return options.some((q) => walk(applyRemoval(l, s, q.id), [...a, q.id]));
    }
    if (walk(initialModel(l), [])) {
      found = true;
      break;
    }
  }
  assert.ok(found);
});

test('extra slot and undo replay remain deterministic', () => {
  const l = levels[0];
  const id = l.witness[0];
  const s = replay(l, ['drill', id]);
  assert.equal(s.capacity, 6);
  assert.equal(s.removed, 1);
  assert.equal(replay(l, ['drill']).removed, 0);
  assert.equal(replay(l, ['drill', 'drill']), null);
});

test('profile and active state round-trip; parts cannot duplicate', () => {
  const old = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  try {
    const p = loadProfile();
    p.clears[0] = 340;
    p.unlocked = 2;
    saveProfile(p);
    const q = loadProfile();
    assert.equal(q.unlocked, 2);
    assert.equal(parts(q), 2);
    q.clears[0] = 350;
    assert.equal(parts(q), 2);
    const l = levels[1];
    const a = l.witness.slice(0, 2);
    saveRun({ level: l, state: replay(l, a), actions: a, undos: 1, hints: 2 });
    const r = restoreRun(q);
    assert.deepEqual(r.actions, a);
    assert.equal(r.state.removed, 2);
    assert.equal(r.undos, 1);
    store.set(CONFIG.storage + '-run', 'invalid');
    assert.equal(restoreRun(q), null);
  } finally {
    globalThis.localStorage = old;
  }
});
