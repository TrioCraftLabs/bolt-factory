import { CONFIG } from '../config.js';
import { worldPoints, polygonHit } from './shapes.js';
import { has, pivotPose, insideBench, touchesStops, platePose } from './geometry.js';

const EPS = 0.000001;
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function onSegment(a, b, p) {
  return (
    Math.abs(cross(a, b, p)) < EPS &&
    p[0] >= Math.min(a[0], b[0]) - EPS &&
    p[0] <= Math.max(a[0], b[0]) + EPS &&
    p[1] >= Math.min(a[1], b[1]) - EPS &&
    p[1] <= Math.max(a[1], b[1]) + EPS
  );
}

function edgesCross(a, b, c, d) {
  const x = cross(a, b, c);
  const y = cross(a, b, d);
  const u = cross(c, d, a);
  const v = cross(c, d, b);
  return (
    (((x > EPS && y < -EPS) || (x < -EPS && y > EPS)) &&
      ((u > EPS && v < -EPS) || (u < -EPS && v > EPS))) ||
    onSegment(a, b, c) ||
    onSegment(a, b, d) ||
    onSegment(c, d, a) ||
    onSegment(c, d, b)
  );
}

function bounds(points) {
  return [
    Math.min(...points.map((p) => p[0])),
    Math.min(...points.map((p) => p[1])),
    Math.max(...points.map((p) => p[0])),
    Math.max(...points.map((p) => p[1])),
  ];
}

// Exact concave polygon overlap, with a small physical clearance at the edges.
export function platesTouch(a, b, clearance = CONFIG.physics.contactClearance) {
  const A = worldPoints(a);
  const B = worldPoints(b);
  const x = bounds(A);
  const y = bounds(B);
  if (
    x[2] + clearance < y[0] ||
    y[2] + clearance < x[0] ||
    x[3] + clearance < y[1] ||
    y[3] + clearance < x[1]
  ) {
    return false;
  }
  if (A.some((p) => polygonHit(p[0], p[1], B, clearance)) || B.some((p) => polygonHit(p[0], p[1], A, clearance))) {
    return true;
  }
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < B.length; j++) {
      if (edgesCross(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) {
        return true;
      }
    }
  }
  return false;
}

function nearestContact(a, b) {
  let best = Infinity;
  let point = [a.x, a.y];
  const A = worldPoints(a);
  const B = worldPoints(b);
  for (const [P, Q] of [
    [A, B],
    [B, A],
  ]) {
    for (const p of P) {
      for (let i = 0; i < Q.length; i++) {
        const q = Q[i];
        const r = Q[(i + 1) % Q.length];
        const dx = r[0] - q[0];
        const dy = r[1] - q[1];
        const t = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / (dx * dx + dy * dy)));
        const x = q[0] + t * dx;
        const y = q[1] + t * dy;
        const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
        if (d < best) {
          best = d;
          point = [(p[0] + x) / 2, (p[1] + y) / 2];
        }
      }
    }
  }
  return point;
}

export function poseForState(level, p, state) {
  return state.poses?.[p.id] || platePose(level, p, state.mask);
}

// Sequential, deterministic constrained settling: preserve the previous pose and
// sweep towards the gravity minimum, checking all remaining coplanar bodies.
// Each recorded transition can be replayed without passing through a neighbor.
export function settleContacts(level, mask, previous) {
  const poses = previous.map((p) => p);
  const motions = [];
  const active = level.plates.filter((p) => (mask & p.mask) !== p.mask);
  for (let pass = 0; pass < CONFIG.physics.contactPasses; pass++) {
    let moved = false;
    for (const p of active) {
      const pins = p.ids.filter((id) => !has(mask, id));
      if (pins.length !== 1) {
        continue;
      }
      const pin = level.screws[pins[0]];
      const start = poses[p.id];
      const dx = (p.cx || 0) - pin.lx;
      const dy = (p.cy || 0) - pin.ly;
      if (Math.hypot(dx, dy) < 0.001) {
        continue;
      }
      const goal = Math.PI / 2 - Math.atan2(dy, dx);
      const delta = Math.atan2(Math.sin(goal - start.rad), Math.cos(goal - start.rad));
      if (Math.abs(delta) < 0.001) {
        continue;
      }
      const steps = Math.ceil(Math.abs(delta) / CONFIG.physics.contactStep);
      const peers = active.filter((q) => q.id !== p.id && q.plane === p.plane);
      let end = start;
      let hit = null;
      for (let k = 1; k <= steps; k++) {
        const candidate = pivotPose(p, pin, start.rad + (delta * k) / steps);
        if (!insideBench(candidate) || touchesStops(candidate, level.stops)) {
          break;
        }
        const peer = peers.find((q) => platesTouch(candidate, poses[q.id]));
        if (peer) {
          hit = { peer: peer.id, point: nearestContact(end, poses[peer.id]) };
          break;
        }
        end = candidate;
      }
      if (Math.abs(end.rad - start.rad) > 0.0001) {
        poses[p.id] = end;
        motions.push({ id: p.id, pin: pin.id, start, end, hit });
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }
  return { poses, motions };
}
