import test from 'node:test';
import assert from 'node:assert/strict';
import {
  levels,
  initialModel,
  applyRemoval,
  isExposed,
  solve,
  stageInfo,
  stageLocked,
} from '../src/game/model.js';
import { replay } from '../src/systems/storage.js';
import { componentPose } from '../src/render/components.js';
import { simulateChute, vertices } from '../src/game/rigid-body.js';

const [transmission, governor] = levels.slice(16);

test('both new three-stage orders solve without boosters', () => {
  assert.equal(levels.slice(0, 18).length, 18);
  assert.equal(
    levels.slice(0, 18).reduce((n, l) => n + l.screws.length, 0),
    300
  );
  for (const l of [transmission, governor]) {
    assert.equal(replay(l, l.witness).status, 'won');
    assert.equal(replay(l, solve(l, initialModel(l))).status, 'won');
  }
});

test('cover retains all internal fasteners until completely detached, even after swinging', () => {
  for (const l of [transmission, governor]) {
    let s = initialModel(l);
    for (let i = 0; i < 3; i++) {
      assert.equal(stageInfo(l, s).step, 1);
      assert.ok(l.screws.slice(0, 12).every((q) => !isExposed(l, s, q.id)));
      assert.equal(applyRemoval(l, s, 0), null);
      s = applyRemoval(l, s, 12 + i);
      assert.ok(s);
    }
    assert.equal(stageInfo(l, s).step, 2);
    assert.ok(l.plates[3].ids.every((id) => isExposed(l, s, id)));
  }
});

test('governor gear retains piston and spring, base retained until all internals cleared', () => {
  let s = replay(governor, [12, 13, 14]);
  assert.ok(stageLocked(governor, s, 1));
  assert.ok(stageLocked(governor, s, 2));
  assert.ok(stageLocked(governor, s, 0));
  assert.equal(applyRemoval(governor, s, 6), null);
  s = replay(governor, [12, 13, 14, 9, 10, 11]);
  assert.equal(stageLocked(governor, s, 1), false);
  assert.equal(stageLocked(governor, s, 2), false);
  assert.ok(stageLocked(governor, s, 0));
  s = replay(governor, governor.witness.slice(0, 12));
  assert.equal(stageInfo(governor, s).step, 3);
  assert.equal(stageLocked(governor, s, 0), false);
});

test('service gate replays and restores upon undo, with no mutation of old state', () => {
  const l = governor;
  const actions = [12, 13, 14, 9, 10];
  const s = replay(l, actions);
  const old = JSON.stringify(s);
  const next = applyRemoval(l, s, 11);
  assert.equal(stageLocked(l, next, 1), false);
  assert.equal(stageLocked(l, replay(l, actions), 1), true);
  assert.equal(JSON.stringify(s), old);
});

test('moving mechanisms have distinct release poses', () => {
  assert.equal(componentPose('gear', 0, 1), 'rotate(180)');
  assert.equal(componentPose('gear', 1, 1), 'rotate(-180)');
  assert.equal(componentPose('bearing', 0, 1), 'rotate(150)');
  assert.equal(componentPose('piston', 0, 0.5), 'translate(0 -8)');
  assert.equal(componentPose('spring', 0, 0.5), 'scale(1 1.3)');
});

test('large cover and carriers remain finite in the recovery chute', () => {
  for (const l of [transmission, governor]) {
    let bodies = [];
    for (const p of l.plates.slice().reverse()) {
      const r = simulateChute(bodies, p, p.rad);
      assert.ok(r.frames.every((f) => f.every((b) => Number.isFinite(b.x + b.y + b.rad))));
      assert.ok(r.bodies.length <= 3);
      for (const b of r.bodies) {
        for (const [x, y] of vertices(b)) {
          assert.ok(x >= 0 && x <= 260);
          assert.ok(y <= 147);
        }
      }
      bodies = r.bodies;
    }
  }
});
