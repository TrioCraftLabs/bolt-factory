import { localPoint, worldPoints, polygonHit } from './shapes.js';
import { CONFIG } from '../config.js';

export const bit = (i) => 1 << i;
export const has = (mask, i) => (mask & bit(i)) !== 0;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function pivotPose(p, pivot, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    ...p,
    x: pivot.x - pivot.lx * c + pivot.ly * s,
    y: pivot.y - pivot.lx * s - pivot.ly * c,
    rad: angle,
    angle: (angle * 180) / Math.PI,
  };
}

export function insideBench(p) {
  if (p.outline) {
    return worldPoints(p).every(
      ([x, y]) =>
        x >= CONFIG.physics.benchInset &&
        x <= 360 - CONFIG.physics.benchInset &&
        y >= CONFIG.physics.benchInset &&
        y <= 332 - CONFIG.physics.benchInset
    );
  }
  // Conservative bounding rectangle: rigid plates stop at the bench frame.
  const c = Math.abs(Math.cos(p.rad));
  const s = Math.abs(Math.sin(p.rad));
  const ex = (c * p.w) / 2 + (s * p.h) / 2;
  const ey = (s * p.w) / 2 + (c * p.h) / 2;
  const b = CONFIG.physics.benchInset;
  return p.x - ex >= b && p.x + ex <= 360 - b && p.y - ey >= b && p.y + ey <= 332 - b;
}

const restCache = new WeakMap();

export function platePose(level, p, mask) {
  const remaining = p.ids.filter((id) => !has(mask, id));
  if (remaining.length !== 1) {
    return p;
  }
  let cache = restCache.get(p);
  if (!cache) {
    cache = new Map();
    restCache.set(p, cache);
  }
  if (cache.has(remaining[0])) {
    return cache.get(remaining[0]);
  }
  const q = level.screws[remaining[0]];
  const dx = (p.cx || 0) - q.lx;
  const dy = (p.cy || 0) - q.ly;
  if (Math.hypot(dx, dy) < 0.001) {
    return p;
  }
  const target = Math.PI / 2 - Math.atan2(dy, dx);
  const delta = wrap(target - p.rad);
  let best = p;
  // Walk towards the lowest gravitational energy, stopping at the first frame contact.
  // Layer planes are separate; no fictional same-plane collisions between stacked plates.
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.025));
  for (let i = 1; i <= steps; i++) {
    const candidate = pivotPose(p, q, p.rad + (delta * i) / steps);
    if (!insideBench(candidate) || touchesStops(candidate, level.stops)) {
      break;
    }
    best = candidate;
  }
  cache.set(remaining[0], best);
  return best;
}

export function touchesStops(p, stops = []) {
  return stops.some(([x, y, r]) => {
    const [a, b] = localPoint(x, y, p);
    return p.outline
      ? polygonHit(a, b, p.outline, r)
      : Math.abs(a) <= p.w / 2 + r && Math.abs(b) <= p.h / 2 + r;
  });
}

export function pointInPlate(x, y, p) {
  if (p.outline) {
    const [a, b] = localPoint(x, y, p);
    return polygonHit(a, b, p.outline, 10);
  }
  const dx = x - p.x;
  const dy = y - p.y;
  const cos = Math.cos(p.rad);
  const sin = Math.sin(p.rad);
  const a = Math.abs(dx * cos + dy * sin);
  const b = Math.abs(-dx * sin + dy * cos);
  const r = p.radius;
  const qx = a - (p.w / 2 - r);
  const qy = b - (p.h / 2 - r);
  return Math.hypot(Math.max(0, qx), Math.max(0, qy)) + Math.min(Math.max(qx, qy), 0) <= r + 10;
}

// Unit-mass planar pendulum: torque = gravity × horizontal COM offset.
// The approved resting pose is a hard stop at the frame or the potential minimum.
export function swingTrajectory(plate, pin, start, target) {
  const out = [start];
  const sign = Math.sign(target - start);
  const I = (plate.w ** 2 + plate.h ** 2) / 12 + ((plate.cx || 0) - pin.lx) ** 2 + ((plate.cy || 0) - pin.ly) ** 2;
  let theta = start;
  let omega = 0;
  const dt = CONFIG.physics.fixedStep;
  for (let i = 0; i < 480 && sign * (target - theta) > 0.001; i++) {
    const torque =
      CONFIG.physics.gravity *
      (((plate.cx || 0) - pin.lx) * Math.cos(theta) - ((plate.cy || 0) - pin.ly) * Math.sin(theta));
    omega += (torque / I - 2.8 * omega) * dt;
    const next = theta + omega * dt;
    // No penetration of the deterministic physical stop.
    theta = sign * (next - target) >= 0 ? target : next;
    out.push(theta);
  }
  if (out.at(-1) !== target) {
    out.push(target);
  }
  return out;
}

// Free plates are ejected into a front chute, independent of the stacked fixed planes.
// Fixed-step integration and damped side-rail impulses; bottom is an open exit.
export function fallTrajectory(start) {
  const out = [start];
  const dt = CONFIG.physics.fixedStep;
  const b = CONFIG.physics.benchInset;
  let x = start.x;
  let y = start.y;
  let rad = start.rad;
  let vx = 34;
  let vy = 0;
  let omega = 0.9;
  for (let i = 0; i < 240; i++) {
    vy += CONFIG.physics.gravity * dt;
    x += vx * dt;
    y += vy * dt;
    rad += omega * dt;
    let pose = { ...start, x, y, rad, angle: (rad * 180) / Math.PI };
    const pts = worldPoints(pose);
    const left = Math.min(...pts.map((v) => v[0]));
    const right = Math.max(...pts.map((v) => v[0]));
    if (left < b) {
      x += b - left;
      vx = Math.abs(vx) * CONFIG.physics.restitution;
      omega *= CONFIG.physics.railFriction;
    }
    if (right > 360 - b) {
      x -= right - (360 - b);
      vx = -Math.abs(vx) * CONFIG.physics.restitution;
      omega *= CONFIG.physics.railFriction;
    }
    pose = { ...pose, x };
    out.push(pose);
    if (worldPoints(pose).every((v) => v[1] > 332)) {
      break;
    }
  }
  return out;
}
