import { CONFIG } from '../config.js';

// Lightweight convex rigid bodies for the recovery chute. Puzzle planes remain deterministic.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const length = (a) => Math.hypot(...a);

export function hull(points) {
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (arr) => {
    const r = [];
    for (const p of arr) {
      while (r.length >= 2 && cross(sub(r.at(-1), r.at(-2)), sub(p, r.at(-1))) <= 0) {
        r.pop();
      }
      r.push(p);
    }
    return r;
  };
  return half(sorted).slice(0, -1).concat(half(sorted.reverse()).slice(0, -1));
}

export function makeBody(plate, x, y, rad = 0, velocity = [0, 0], omega = 0) {
  const scale = CONFIG.physics.chuteScale;
  const cx = plate.cx || 0;
  const cy = plate.cy || 0;
  const outline = (
    plate.outline || [
      [-plate.w / 2, -plate.h / 2],
      [plate.w / 2, -plate.h / 2],
      [plate.w / 2, plate.h / 2],
      [-plate.w / 2, plate.h / 2],
    ]
  ).map(([a, b]) => [(a - cx) * scale, (b - cy) * scale]);
  const points = hull(outline);
  let area = 0;
  let I = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const z = cross(a, b);
    area += z;
    I += z * (dot(a, a) + dot(a, b) + dot(b, b));
  }
  const mass = Math.abs(area) / 2 / 1000;
  return {
    id: plate.id,
    plate,
    outline,
    points,
    x,
    y,
    rad,
    vx: velocity[0],
    vy: velocity[1],
    omega,
    im: 1 / mass,
    ii: 1 / (Math.abs(I) / 12 / 1000),
  };
}

export function vertices(b) {
  const c = Math.cos(b.rad);
  const s = Math.sin(b.rad);
  return b.points.map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]);
}

function project(points, axis) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of points) {
    const d = dot(p, axis);
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
  }
  return [lo, hi];
}

function support(points, n) {
  const max = Math.max(...points.map((p) => dot(p, n)));
  const hit = points.filter((p) => max - dot(p, n) < 0.6);
  return [
    hit.reduce((s, p) => s + p[0], 0) / hit.length,
    hit.reduce((s, p) => s + p[1], 0) / hit.length,
  ];
}

export function manifold(a, b) {
  const A = vertices(a);
  const B = vertices(b);
  let depth = Infinity;
  let n = null;
  for (const P of [A, B]) {
    for (let i = 0; i < P.length; i++) {
      const e = sub(P[(i + 1) % P.length], P[i]);
      const len = length(e);
      if (len < 1e-8) {
        continue;
      }
      const axis = [-e[1] / len, e[0] / len];
      const pa = project(A, axis);
      const pb = project(B, axis);
      const left = pa[1] - pb[0];
      const right = pb[1] - pa[0];
      if (left <= 0 || right <= 0) {
        return null;
      }
      if (Math.min(left, right) < depth) {
        depth = Math.min(left, right);
        n = left < right ? axis : mul(axis, -1);
      }
    }
  }
  const pa = support(A, n);
  const pb = support(B, mul(n, -1));
  return { n, depth, point: [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2] };
}

const staticBody = { x: 0, y: 0, vx: 0, vy: 0, omega: 0, im: 0, ii: 0 };

function velocity(b, r) {
  return [b.vx - b.omega * r[1], b.vy + b.omega * r[0]];
}

function kick(b, r, p) {
  if (!b.im) {
    return;
  }
  b.vx += p[0] * b.im;
  b.vy += p[1] * b.im;
  b.omega += cross(r, p) * b.ii;
}

export function resolveImpact(
  a,
  b,
  m,
  restitution = CONFIG.physics.chuteBounce,
  friction = CONFIG.physics.chuteFriction
) {
  const { n, point, depth } = m;
  const ra = sub(point, [a.x, a.y]);
  const rb = sub(point, [b.x, b.y]);
  const total = a.im + b.im;
  if (!total) {
    return 0;
  }
  const correction = (Math.max(0, depth - 0.035) * 0.8) / total;
  a.x -= n[0] * correction * a.im;
  a.y -= n[1] * correction * a.im;
  if (b.im) {
    b.x += n[0] * correction * b.im;
    b.y += n[1] * correction * b.im;
  }
  let rv = sub(velocity(b, rb), velocity(a, ra));
  const vn = dot(rv, n);
  m.impactSpeed = -vn;
  if (vn >= 0) {
    return 0;
  }
  const denom = total + cross(ra, n) ** 2 * a.ii + cross(rb, n) ** 2 * b.ii;
  const j = (-(1 + (vn < -24 ? restitution : 0)) * vn) / denom;
  const p = mul(n, j);
  kick(a, ra, mul(p, -1));
  kick(b, rb, p);
  rv = sub(velocity(b, rb), velocity(a, ra));
  const t = [-n[1], n[0]];
  const d = total + cross(ra, t) ** 2 * a.ii + cross(rb, t) ** 2 * b.ii;
  const f = Math.max(-j * friction, Math.min(j * friction, -dot(rv, t) / d));
  kick(a, ra, mul(t, -f));
  kick(b, rb, mul(t, f));
  return j;
}

export function stepChute(bodies, dt = CONFIG.physics.fixedStep) {
  const { chuteGravity: g, chuteWidth: w, chuteHeight: h } = CONFIG.physics;
  let strongest = 0;
  let point = null;
  let bodyImpact = false;
  for (const b of bodies) {
    b.vy += g * dt;
    b.vx *= 0.999;
    b.omega *= 0.998;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rad += b.omega * dt;
  }
  for (let k = 0; k < 8; k++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const m = manifold(a, b);
        if (m) {
          const v = resolveImpact(a, b, m);
          if (m.impactSpeed > 32 && v > strongest) {
            strongest = v;
            point = m.point;
            bodyImpact = true;
          }
        }
      }
    }
    for (const a of bodies) {
      for (const [n, limit] of [
        [[-1, 0], -3],
        [[1, 0], w - 3],
        [[0, 1], h - 4],
      ]) {
        const p = support(vertices(a), n);
        const depth = dot(p, n) - limit;
        if (depth > 0) {
          const m = { n, depth, point: p };
          const v = resolveImpact(a, staticBody, m);
          if (m.impactSpeed > 32 && v > strongest) {
            strongest = v;
            point = p;
            bodyImpact = false;
          }
        }
      }
    }
  }
  return { impulse: strongest, point, bodyImpact };
}

// Retain at most two recovered pieces before adding a third. A visual bin, not a sorting obstacle.
export function simulateChute(previous, plate, rad) {
  const c = CONFIG.physics;
  const bodies = previous.slice(-2).map((b) => ({ ...b }));
  const drop = makeBody(
    plate,
    c.chuteWidth / 2,
    -35,
    Math.max(-0.7, Math.min(0.7, rad * 0.35)),
    [22, 10],
    0.8
  );
  bodies.push(drop);
  const frames = [];
  const impacts = [];
  for (let i = 0; i <= c.chuteSteps; i++) {
    if (i > 0) {
      const hit = stepChute(bodies);
      if (hit.impulse > 1.8 && (!impacts.length || i - impacts.at(-1).step > 8)) {
        impacts.push({ ...hit, step: i });
      }
    }
    if (i % 2 === 0) {
      frames.push(bodies.map((b) => ({ x: b.x, y: b.y, rad: b.rad })));
    }
  }
  return { bodies, frames, impacts };
}
