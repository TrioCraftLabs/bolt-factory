import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { levels, initialModel, applyRemoval, isExposed, solve } from '../src/game/model.js';
import {
  platePose,
  bit,
  touchesStops,
  insideBench,
  fallTrajectory,
  pointInPlate,
} from '../src/game/geometry.js';
import { worldPoints, polygonHit, outline } from '../src/game/shapes.js';
import { WorkshopMusic } from '../src/systems/music.js';
import { CONFIG } from '../src/config.js';
import {
  loadProfile,
  saveProfile,
  replay,
  saveRun,
  restoreRun,
} from '../src/systems/storage.js';

test('12 orders total, all 210 bolts and 70 plates preserve the sorting economy', () => {
  const original = levels.slice(0, 12);
  assert.equal(original.length, 12);
  assert.equal(
    original.reduce((n, l) => n + l.screws.length, 0),
    210
  );
  assert.equal(
    original.reduce((n, l) => n + l.plates.length, 0),
    70
  );
  for (const l of original) {
    const s = replay(l, l.witness);
    assert.equal(s.status, 'won');
    assert.equal(replay(l, solve(l, initialModel(l))).status, 'won');
  }
});

test('actual concave cutouts, not bounding rectangles, determine access', () => {
  const p = { x: 180, y: 166, w: 220, h: 84, rad: 0, outline: outline('yoke', 220, 84) };
  assert.equal(pointInPlate(180, 130, p), false);
  assert.equal(pointInPlate(180, 166, p), true);
  assert.equal(pointInPlate(105, 130, p), true);
  assert.equal(polygonHit(0, -35, p.outline, 10), false);
});

test('new profiles support every fastening point and fit within frame', () => {
  for (const l of levels.slice(8, 12)) {
    for (const p of l.plates) {
      assert.ok(p.outline);
      assert.ok(insideBench(p), l.name + ' ' + p.id);
      assert.equal(touchesStops(p, l.stops), false);
      for (const id of p.ids) {
        const q = l.screws[id];
        assert.ok(polygonHit(q.lx, q.ly, p.outline));
        for (let a = 0; a < 8; a++) {
          const t = (a * Math.PI) / 4;
          assert.ok(polygonHit(q.lx + 12 * Math.cos(t), q.ly + 12 * Math.sin(t), p.outline));
        }
      }
    }
  }
});

test('every new order has actual guide-post contact that changes the swing stop', () => {
  for (const l of levels.slice(8, 12)) {
    let hits = 0;
    for (const p of l.plates) {
      for (const id of p.ids) {
        const m = p.mask ^ bit(id);
        const a = platePose(l, p, m);
        const unobstructed = platePose({ ...l, stops: [] }, { ...p }, m);
        assert.equal(touchesStops(a, l.stops), false);
        assert.ok(insideBench(a));
        if (Math.abs(a.rad - unobstructed.rad) > 0.001) {
          hits++;
        }
      }
    }
    assert.ok(hits > 0, l.name);
  }
});

test('free plates fall completely through chute, without penetrating side rails', () => {
  for (const l of levels) {
    for (const p of l.plates) {
      for (const id of p.ids) {
        const start = platePose(l, p, p.mask ^ bit(id));
        const path = fallTrajectory(start);
        assert.ok(path.length > 1);
        for (const pose of path.slice(1)) {
          for (const [x] of worldPoints(pose)) {
            assert.ok(
              x >= CONFIG.physics.benchInset - 1e-7 && x <= 360 - CONFIG.physics.benchInset + 1e-7
            );
          }
        }
        assert.ok(worldPoints(path.at(-1)).every((v) => v[1] > 332));
      }
    }
  }
});

test('legacy profile unlocks new orders, music setting and active new level restore', () => {
  const old = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  try {
    store.set(
      CONFIG.storage,
      JSON.stringify({
        clears: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, 1000])),
        sound: false,
        vibration: false,
      })
    );
    const p = loadProfile();
    assert.equal(p.unlocked, 9);
    assert.equal(p.music, true);
    p.music = false;
    saveProfile(p);
    assert.equal(loadProfile().music, false);
    const l = levels[8];
    const actions = l.witness.slice(0, 2);
    saveRun({ level: l, state: replay(l, actions), actions, undos: 2, hints: 3 });
    assert.deepEqual(restoreRun(p).actions, actions);
  } finally {
    globalThis.localStorage = old;
  }
});

test('music waits for gesture, pauses and resumes, respects its independent toggle', async () => {
  const a = {
    paused: true,
    plays: 0,
    play() {
      this.plays++;
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
  };
  const m = new WorkshopMusic(a);
  m.update(true, true);
  assert.equal(a.plays, 0);
  m.unlock();
  await Promise.resolve();
  assert.equal(a.paused, false);
  m.update(true, false);
  assert.equal(a.paused, true);
  m.update(true, true);
  await Promise.resolve();
  assert.equal(a.plays, 2);
  m.update(false, true);
  assert.equal(a.paused, true);
  m.unlock();
  assert.equal(a.plays, 2);
});

test('music files exist and missing audio never blocks play', () => {
  for (const ext of ['ogg', 'mp3']) {
    assert.ok(
      fs.statSync(new URL('../assets/audio/precision-loop.' + ext, import.meta.url)).size > 20000
    );
  }
  const m = new WorkshopMusic(null);
  assert.doesNotThrow(() => {
    m.unlock();
    m.update(true, true);
  });
});
