import test from 'node:test';
import assert from 'node:assert/strict';
import { levels, initialModel, applyRemoval, solve, routeColor } from '../src/game/model.js';
import { platesTouch, poseForState } from '../src/game/contact.js';
import { pivotPose, insideBench } from '../src/game/geometry.js';
import { outline, polygonHit } from '../src/game/shapes.js';
import { replay } from '../src/systems/storage.js';

const order = levels[12];

function noOverlap(l, s) {
  for (const a of l.plates) {
    for (const b of l.plates) {
      if (
        a.id < b.id &&
        a.plane === b.plane &&
        (s.mask & a.mask) !== a.mask &&
        (s.mask & b.mask) !== b.mask
      ) {
        assert.equal(platesTouch(poseForState(l, a, s), poseForState(l, b, s)), false);
      }
    }
  }
}

test('14 orders and 240 bolts; all 14 witness and solver paths win, with no same-plane overlap', () => {
  assert.equal(levels.slice(0, 14).length, 14);
  assert.equal(
    levels.slice(0, 14).reduce((n, l) => n + l.screws.length, 0),
    240
  );
  for (const l of levels) {
    for (const actions of [l.witness, solve(l, initialModel(l))]) {
      assert.ok(actions);
      let s = initialModel(l);
      noOverlap(l, s);
      for (const id of actions) {
        s = applyRemoval(l, s, id);
        assert.ok(s);
        noOverlap(l, s);
      }
      assert.equal(s.status, 'won');
    }
  }
});

test('pinned plate stops at another plate and swings farther after obstacle removed', () => {
  let s = replay(order, [7, 8]);
  assert.ok(s);
  const m = s.motions[0];
  assert.equal(m.id, 2);
  assert.equal(m.hit.peer, 3);
  assert.ok(m.end.angle > 0 && m.end.angle < 40);
  const a = m.end;
  const pin = order.screws[m.pin];
  assert.ok(
    Math.abs(a.x + pin.lx * Math.cos(a.rad) - pin.ly * Math.sin(a.rad) - pin.x) < 1e-8
  );
  assert.ok(insideBench(a));
  for (let i = 0; i <= 100; i++) {
    const candidate = pivotPose(
      order.plates[2],
      pin,
      m.start.rad + ((m.end.rad - m.start.rad) * i) / 100
    );
    assert.equal(platesTouch(candidate, order.plates[3]), false);
  }
  for (const id of [9, 10, 11]) {
    s = applyRemoval(order, s, id);
  }
  assert.ok(s.motions.some((q) => q.id === 2 && q.end.angle > 80));
  assert.equal(s.poses[2].angle, 90);
  noOverlap(order, s);
});

test('concave outlines distinguish empty cutouts from overlapping plates and crossed edges', () => {
  const p = { x: 0, y: 0, rad: 0, w: 100, h: 100, outline: outline('clevis', 100, 100) };
  const notch = { x: 0, y: -40, rad: 0, w: 10, h: 8 };
  assert.equal(platesTouch(p, notch), false);
  assert.equal(platesTouch(p, { ...notch, y: -24 }), true);
  assert.equal(
    platesTouch({ x: 0, y: 0, rad: 0, w: 80, h: 4 }, { x: 0, y: 0, rad: Math.PI / 2, w: 80, h: 4 }),
    true
  );
});

test('new profiles fit the bench and support fastening points', () => {
  for (const l of levels.slice(12)) {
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

test('stateful contacts replay deterministically and undo does not mutate the old state', () => {
  const a = replay(order, [7, 8, 9, 10, 11]);
  const b = replay(order, [7, 8, 9, 10]);
  assert.deepEqual(a, replay(order, [7, 8, 9, 10, 11]));
  assert.notEqual(a.poses[2].angle, b.poses[2].angle);
  const old = JSON.stringify(b);
  assert.deepEqual(applyRemoval(order, b, 11), a);
  assert.equal(JSON.stringify(b), old);
});

test('shipment events record original color, auto-routed colors and correct box slots', () => {
  const l = { queue: [0, 1, 2] };
  const s = initialModel(l);
  for (const c of [2, 2, 2, 0, 0, 0]) {
    routeColor(l, s, c);
  }
  assert.deepEqual(s.shipments, [
    { index: 0, c: 0 },
    { index: 0, c: 2 },
  ]);
  assert.equal(s.filled, 2);
  assert.equal(s.boxes[0], null);
  const l2 = levels[0];
  const a = applyRemoval(l2, initialModel(l2), l2.witness[0]);
  assert.deepEqual(a.shipments, []);
});
