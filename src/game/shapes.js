// Original stamped profiles. Coordinates are normalized to the plate's width/height.
// A continuous center web supports the three original fastening points.
const profiles = {
  cover: [[-0.5, -0.41], [-0.44, -0.5], [0.44, -0.5], [0.5, -0.41], [0.5, 0.41], [0.44, 0.5], [-0.44, 0.5], [-0.5, 0.41]],
  gear: [[-0.5, -0.32], [-0.45, -0.5], [0.45, -0.5], [0.5, -0.32], [0.5, 0.32], [0.45, 0.5], [-0.45, 0.5], [-0.5, 0.32]],
  bearing: [[-0.5, -0.38], [-0.43, -0.5], [0.43, -0.5], [0.5, -0.38], [0.5, 0.38], [0.43, 0.5], [-0.43, 0.5], [-0.5, 0.38]],
  piston: [[-0.5, -0.5], [-0.28, -0.5], [-0.21, -0.36], [0.21, -0.36], [0.28, -0.5], [0.5, -0.5], [0.5, 0.5], [0.28, 0.5], [0.21, 0.36], [-0.21, 0.36], [-0.28, 0.5], [-0.5, 0.5]],
  spring: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
  engine: [[-0.5, -0.33], [-0.43, -0.5], [-0.21, -0.5], [-0.16, -0.34], [0.16, -0.34], [0.21, -0.5], [0.43, -0.5], [0.5, -0.33], [0.5, 0.33], [0.43, 0.5], [-0.43, 0.5], [-0.5, 0.33]],
  arm: [[-0.5, -0.30], [-0.42, -0.5], [-0.27, -0.5], [-0.18, -0.29], [0.20, -0.29], [0.30, -0.5], [0.44, -0.5], [0.5, -0.29], [0.5, 0.29], [0.44, 0.5], [0.30, 0.5], [0.20, 0.29], [-0.18, 0.29], [-0.27, 0.5], [-0.42, 0.5], [-0.5, 0.30]],
  clevis: [[-0.5, -0.5], [-0.23, -0.5], [-0.23, -0.27], [0.23, -0.27], [0.23, -0.5], [0.5, -0.5], [0.5, 0.5], [0.23, 0.5], [0.23, 0.27], [-0.23, 0.27], [-0.23, 0.5], [-0.5, 0.5]],
  ribbed: [[-0.5, -0.32], [-0.43, -0.5], [-0.18, -0.5], [-0.12, -0.30], [0.12, -0.30], [0.18, -0.5], [0.43, -0.5], [0.5, -0.32], [0.5, 0.32], [0.43, 0.5], [0.18, 0.5], [0.12, 0.30], [-0.12, 0.30], [-0.18, 0.5], [-0.43, 0.5], [-0.5, 0.32]],
  yoke: [[-0.5, -0.5], [-0.28, -0.5], [-0.28, -0.23], [0.28, -0.23], [0.28, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
  dogbone: [[-0.5, -0.5], [-0.29, -0.5], [-0.18, -0.24], [0.18, -0.24], [0.29, -0.5], [0.5, -0.5], [0.5, 0.5], [0.29, 0.5], [0.18, 0.24], [-0.18, 0.24], [-0.29, 0.5], [-0.5, 0.5]],
  flange: [[-0.5, -0.30], [-0.40, -0.5], [0.40, -0.5], [0.5, -0.30], [0.5, 0.30], [0.40, 0.5], [-0.40, 0.5], [-0.5, 0.30]],
  stepped: [[-0.5, -0.5], [-0.02, -0.5], [-0.02, -0.26], [0.5, -0.26], [0.5, 0.5], [0.02, 0.5], [0.02, 0.26], [-0.5, 0.26]],
};

export function outline(shape, w, h) {
  return profiles[shape]?.map(([x, y]) => [x * w, y * h]) || null;
}

export function shapePath(points) {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ') + ' Z';
}

export function centroid(points) {
  if (!points) {
    return [0, 0];
  }
  let twiceArea = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i++) {
    const [a, b] = points[i];
    const [c, d] = points[(i + 1) % points.length];
    const cross = a * d - b * c;
    twiceArea += cross;
    x += (a + c) * cross;
    y += (b + d) * cross;
  }
  return [x / (3 * twiceArea), y / (3 * twiceArea)];
}

export function localPoint(x, y, p) {
  const dx = x - p.x;
  const dy = y - p.y;
  const c = Math.cos(p.rad);
  const s = Math.sin(p.rad);
  return [dx * c + dy * s, -dx * s + dy * c];
}

export function worldPoints(p) {
  const c = Math.cos(p.rad);
  const s = Math.sin(p.rad);
  return (
    p.outline || [
      [-p.w / 2, -p.h / 2],
      [p.w / 2, -p.h / 2],
      [p.w / 2, p.h / 2],
      [-p.w / 2, p.h / 2],
    ]
  ).map(([x, y]) => [p.x + x * c - y * s, p.y + x * s + y * c]);
}

// Point in a concave polygon, expanded by a circular clearance radius.
export function polygonHit(x, y, points, padding = 0) {
  let inside = false;
  let min = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[j];
    const [c, d] = points[i];
    if ((b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a) {
      inside = !inside;
    }
    const dx = c - a;
    const dy = d - b;
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)));
    min = Math.min(min, (x - a - t * dx) ** 2 + (y - b - t * dy) ** 2);
  }
  return inside || min <= padding * padding;
}
