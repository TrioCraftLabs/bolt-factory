import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, FASTENERS } from '../src/config.js';
import {
  makeBody,
  manifold,
  resolveImpact,
  stepChute,
  simulateChute,
  vertices,
} from '../src/game/rigid-body.js';
import { levels, initialModel, solve } from '../src/game/model.js';
import { replay } from '../src/systems/storage.js';
import { outline, polygonHit } from '../src/game/shapes.js';
import { insideBench } from '../src/game/geometry.js';
import { machineAssembly } from '../src/render/assembly.js';

const p = { id: 0, w: 100, h: 50, cx: 0, cy: 0 };
const energy = (b) => 0.5 * (b.vx ** 2 + b.vy ** 2) / b.im + (0.5 * b.omega ** 2) / b.ii;

test('normal impulse transfers momentum between moving free plates with restitution', () => {
  const a = makeBody(p, 60, 60, 0, [100, 0]);
  const b = makeBody({ ...p, id: 1 }, 102, 60, 0, [0, 0]);
  const m = manifold(a, b);
  assert.ok(m);
  const total = a.vx / a.im + b.vx / b.im;
  assert.ok(resolveImpact(a, b, m, 0.4, 0) > 0);
  assert.ok(Math.abs(a.vx - 30) < 1e-6);
  assert.ok(Math.abs(b.vx - 70) < 1e-6);
  assert.ok(Math.abs(a.vx / a.im + b.vx / b.im - total) < 1e-6);
});

test('off-center contact adds angular motion and dissipates energy', () => {
  const a = makeBody(p, 60, 60, 0, [100, 36]);
  const b = makeBody({ ...p, id: 1 }, 102, 60);
  const start = energy(a) + energy(b);
  resolveImpact(a, b, { n: [1, 0], depth: 1, point: [81, 67] }, 0.28, 0.55);
  assert.ok(Math.abs(a.omega) > 0);
  assert.ok(Math.abs(b.omega) > 0);
  assert.ok(energy(a) + energy(b) < start);
});

test('floor friction slows lateral motion more than frictionless contact', () => {
  const wall = { x: 0, y: 0, vx: 0, vy: 0, omega: 0, im: 0, ii: 0 };
  const a = makeBody(p, 100, 100, 0, [70, 100]);
  const b = { ...a };
  const m = { n: [0, 1], depth: 1, point: [100, 111] };
  resolveImpact(a, wall, m, 0.2, 0);
  resolveImpact(b, wall, m, 0.2, 0.55);
  assert.equal(a.vx, 70);
  assert.ok(b.vx < 70);
  assert.ok(Math.abs(b.omega) > 0);
});

test('SAT detects separated, intersecting and rotated body proxies', () => {
  const a = makeBody(p, 60, 60);
  const b = makeBody(p, 160, 60);
  assert.equal(manifold(a, b), null);
  b.x = 94;
  b.rad = 0.3;
  assert.ok(manifold(a, b));
});

test('chute simulation produces actual impacts, caps body count, and never mutates previous snapshot', () => {
  let bodies = [];
  let hits = 0;
  for (const p of levels[13].plates) {
    const old = JSON.stringify(bodies);
    const r = simulateChute(bodies, p, p.rad);
    assert.equal(JSON.stringify(bodies), old);
    assert.ok(r.bodies.length <= 3);
    assert.equal(r.frames.length, CONFIG.physics.chuteSteps / 2 + 1);
    assert.ok(r.frames.every((f) => f.every((b) => Number.isFinite(b.x + b.y + b.rad))));
    hits += r.impacts.filter((h) => h.bodyImpact).length;
    for (const b of r.bodies) {
      for (const [x, y] of vertices(b)) {
        assert.ok(x >= 1 && x <= 259);
        assert.ok(y <= 146);
      }
    }
    bodies = r.bodies;
  }
  assert.ok(hits > 0);
});

test('four screw types have individual extraction specifications without changing color routing', () => {
  assert.equal(Object.keys(FASTENERS).length, 4);
  assert.equal(new Set(Object.values(FASTENERS).map((f) => f.ms)).size, 4);
  assert.equal(new Set(Object.values(FASTENERS).map((f) => f.pitch)).size, 4);
  for (const l of levels) {
    for (const q of l.screws) {
      assert.ok(FASTENERS[q.type]);
      assert.ok(q.c >= 0 && q.c < 5);
    }
  }
  assert.equal(new Set(levels[15].screws.map((q) => q.type)).size, 4);
});

test('two new compact mechanical orders are solvable, all fastening points supported', () => {
  assert.equal(levels.slice(0, 16).length, 16);
  assert.equal(
    levels.slice(0, 16).reduce((n, l) => n + l.screws.length, 0),
    270
  );
  for (const l of levels.slice(14, 16)) {
    assert.equal(l.screws.length, 15);
    assert.equal(replay(l, l.witness).status, 'won');
    assert.equal(replay(l, solve(l, initialModel(l))).status, 'won');
    for (const p of l.plates) {
      assert.ok(insideBench(p));
      for (const id of p.ids) {
        const q = l.screws[id];
        for (let i = 0; i < 8; i++) {
          assert.ok(
            polygonHit(
              q.lx + 12 * Math.cos((i * Math.PI) / 4),
              q.ly + 12 * Math.sin((i * Math.PI) / 4),
              p.outline
            )
          );
        }
      }
    }
  }
});

test('all twelve machines have separate assembly parts with staggered animations', () => {
  assert.equal(CONFIG.machines.length, 12);
  for (let i = 0; i < CONFIG.machines.length; i++) {
    const s = machineAssembly(i);
    assert.ok(s.includes('assembling'));
    assert.ok((s.match(/data-part=/g) || []).length >= 4);
    assert.ok(s.includes('--delay:'));
    assert.ok(!machineAssembly(i, false).includes('assembling'));
  }
});

test('Compound Drive contact remains deterministic on an alternate path', () => {
  const l = levels[13];
  const actions = [4, 7, 10, 15, 16];
  const s = replay(l, actions);
  assert.ok(s);
  assert.equal(s.status, 'playing');
  const hit = s.motions.find((m) => m.id === 5 && m.hit?.peer === 4);
  assert.ok(hit);
  assert.ok(Math.abs(s.poses[5].angle - 27.48091603053435) < 1e-6);
  const next = replay(l, [...actions, 12, 13]);
  assert.ok(next);
  assert.ok(next.motions.some((m) => m.id === 5 && m.hit?.peer === 4));
  assert.notEqual(next.poses[5].angle, s.poses[5].angle);
  assert.deepEqual(replay(l, actions), s);
});
