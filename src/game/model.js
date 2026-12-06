import { outline, centroid } from './shapes.js';
import { CONFIG } from '../config.js';
import { bit, has, pointInPlate } from './geometry.js';
import { poseForState, settleContacts } from './contact.js';

const clone = (s) => ({
  ...s,
  boxes: s.boxes.map((b) => (b ? { ...b } : null)),
  tray: s.tray.slice(),
});

function initialModel(level) {
  return {
    mask: 0,
    boxes: level.queue.slice(0, CONFIG.boxCount).map((c) => ({ c, n: 0 })),
    next: Math.min(CONFIG.boxCount, level.queue.length),
    tray: [],
    capacity: CONFIG.traySize,
    peak: 0,
    score: 0,
    filled: 0,
    removed: 0,
    plates: 0,
    status: 'playing',
    ...(level.contacts ? { poses: level.plates.slice(), motions: [] } : {}),
    shipments: [],
  };
}

function boxIndex(s, c) {
  return s.boxes.findIndex((b) => b && b.c === c);
}

// Ship full boxes, and immediately move any waiting bolts matching an open box.
function routeColor(level, s, c) {
  const index = boxIndex(s, c);
  if (index < 0) {
    s.tray.push(c);
  } else {
    s.boxes[index].n++;
  }
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < s.boxes.length; i++) {
      const b = s.boxes[i];
      if (!b) {
        continue;
      }
      while (b.n < CONFIG.boxSize) {
        const j = s.tray.indexOf(b.c);
        if (j < 0) {
          break;
        }
        s.tray.splice(j, 1);
        b.n++;
        again = true;
      }
      if (b.n === CONFIG.boxSize) {
        s.filled++;
        s.shipments?.push({ index: i, c: b.c });
        s.score += CONFIG.boxPoints;
        s.boxes[i] = s.next < level.queue.length ? { c: level.queue[s.next++], n: 0 } : null;
        again = true;
      }
    }
  }
}

// The retained cover and component interlocks must be cleared before service.
function stageLocked(level, s, plateId) {
  return (level.requires?.[plateId] || []).some((id) => {
    const p = level.plates[id];
    return (s.mask & p.mask) !== p.mask;
  });
}

function stageInfo(level, s) {
  if (!level.stages) {
    return null;
  }
  const gone = (id) => (s.mask & level.plates[id].mask) === level.plates[id].mask;
  const cover = level.plates.length - 1;
  if (!gone(cover)) {
    return {
      step: 1,
      name: 'REMOVE COVER',
      hint: 'Remove every cover fastener to expose the service components.',
    };
  }
  if (!gone(0) && stageLocked(level, s, 0)) {
    const locked = level.plates.slice(1, cover).filter((p) => !gone(p.id) && stageLocked(level, s, p.id));
    return {
      step: 2,
      name: 'SERVICE INTERNALS',
      hint:
        level.generated || level.index >= 100
          ? locked.length
            ? 'Release the accessible retaining assemblies to unlock the remaining carriers.'
            : 'Clear the internal assemblies to release the base.'
          : locked.length
            ? 'Release the gear carrier first to unlock the piston and spring bank.'
            : level.index === 17
              ? 'Remove the released piston and spring banks to unlock the base.'
              : 'Remove the gear carrier, bearing block and piston bank to release the base.',
    };
  }
  return {
    step: 3,
    name: 'RELEASE BASE',
    hint: 'Internal components are clear. Remove the final chassis fasteners.',
  };
}

function covered(level, s, id) {
  const q = level.screws[id];
  const own = level.plates[q.plate];
  if (stageLocked(level, s, own.id)) {
    return true;
  }
  for (const p of level.plates) {
    if (p.id === own.id || (s.mask & p.mask) === p.mask) {
      continue;
    }
    if (p.id < q.plate && !(level.contacts && p.plane === own.plane)) {
      continue;
    }
    if (pointInPlate(q.x, q.y, poseForState(level, p, s))) {
      return true;
    }
  }
  return false;
}

function isExposed(level, s, id) {
  return (
    Number.isInteger(id) &&
    id >= 0 &&
    id < level.screws.length &&
    !has(s.mask, id) &&
    !covered(level, s, id)
  );
}

function applyRemoval(level, state, id) {
  if (state.status !== 'playing' || !isExposed(level, state, id)) {
    return null;
  }
  const s = clone(state);
  const q = level.screws[id];
  const plate = level.plates[q.plate];
  s.mask |= bit(id);
  s.shipments = [];
  if (level.contacts) {
    Object.assign(s, settleContacts(level, s.mask, state.poses));
  }
  s.removed++;
  s.score += CONFIG.boltPoints;
  if ((s.mask & plate.mask) === plate.mask) {
    s.plates++;
    s.score += CONFIG.platePoints;
  }
  routeColor(level, s, q.c);
  s.peak = Math.max(s.peak, s.tray.length);
  if (s.removed === level.screws.length && s.filled === level.queue.length && s.tray.length === 0) {
    s.status = 'won';
    s.score += Math.max(0, CONFIG.traySize - s.peak) * CONFIG.freeSlotBonus;
  } else if (s.tray.length >= s.capacity) {
    s.status = 'lost';
  }
  return s;
}

function rand(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function streamSafe(queue, stream) {
  const level = { queue };
  const s = initialModel(level);
  let peak = 0;
  for (const c of stream) {
    routeColor(level, s, c);
    peak = Math.max(peak, s.tray.length);
    if (s.tray.length >= s.capacity) {
      return -1;
    }
  }
  return s.filled === queue.length && s.tray.length === 0 ? peak : -1;
}

// Construct a verified legal top-to-bottom solution, then shuffle its color order
// within a short window to create real storage pressure. Each level is deterministic.
function makeColors(def, index) {
  const base = def.queue.flatMap((c) => [c, c, c]);
  if (index === 0) {
    return base;
  }
  const random = rand(def.seed ?? 19247 + index * 1337);
  let best = base.slice();
  let bestPeak = 0;
  let bestMix = -1;
  for (let k = 0; k < 900; k++) {
    const a = base.slice();
    for (let j = 0; j < a.length; j++) {
      const t = Math.min(a.length - 1, j + Math.floor(random() * (4 + Math.min(4, index))));
      [a[j], a[t]] = [a[t], a[j]];
    }
    const peak = streamSafe(def.queue, a);
    if (peak < 0 || peak > def.pressure) {
      continue;
    }
    const mix = a.reduce((n, c, i) => n + (c !== base[i]), 0);
    if (peak > bestPeak || (peak === bestPeak && mix > bestMix)) {
      best = a;
      bestPeak = peak;
      bestMix = mix;
    }
    if (bestPeak === def.pressure && bestMix > base.length * 0.6) {
      break;
    }
  }
  return best;
}

function makeLevel(index, def = CONFIG.levels[index]) {
  const plates = [];
  const screws = [];
  // The existing 32-bit removal mask supports up to 30 fasteners safely.
  if (!def || def.plates.length > 10 || def.plates.length < 1 || def.queue.length !== def.plates.length) {
    throw new Error('Invalid level dimensions or toolbox count');
  }
  for (const [x, y, w, h, angle, shape, plane] of def.plates) {
    const pi = plates.length;
    const rad = (angle * Math.PI) / 180;
    const p = {
      id: pi,
      x,
      y,
      w,
      h,
      angle,
      rad,
      radius: pi % 3 === 1 ? h / 2 : pi % 3 === 2 ? 7 : Math.min(16, h / 4),
      mask: 0,
      ids: [],
    };
    p.shape = shape || 'bar';
    p.plane = plane ?? pi;
    p.outline = outline(shape, w, h);
    [p.cx, p.cy] = centroid(p.outline);
    plates.push(p);
    for (let j = 0; j < 3; j++) {
      const lx = (j - 1) * w * 0.35;
      const ly = 0;
      const id = screws.length;
      const sx = x + lx * Math.cos(rad) - ly * Math.sin(rad);
      const sy = y + lx * Math.sin(rad) + ly * Math.cos(rad);
      p.ids.push(id);
      p.mask |= bit(id);
      screws.push({
        id,
        plate: pi,
        lx,
        ly,
        x: sx,
        y: sy,
        c: 0,
        type:
          index < 8
            ? 'cross'
            : index < 12
              ? ['cross', 'hex'][id % 2]
              : index < 14
                ? ['cross', 'hex', 'torx'][id % 3]
                : ['cross', 'hex', 'torx', 'slot'][id % 4],
        cover: [],
      });
    }
  }
  const witness = plates.slice().reverse().flatMap((p) => p.ids);
  const colors = makeColors(def, index);
  witness.forEach((id, i) => {
    screws[id].c = colors[i];
  });
  for (const q of screws) {
    for (let pi = q.plate + 1; pi < plates.length; pi++) {
      if (pointInPlate(q.x, q.y, plates[pi])) {
        q.cover.push(pi);
      }
    }
  }
  return {
    index,
    name: def.name,
    generated: !!def.generated,
    family: def.family || null,
    plates,
    screws,
    queue: def.queue.slice(),
    stops: def.stops || [],
    contacts: !!def.contacts,
    stages: !!def.stages,
    requires: def.requires || {},
    witness,
  };
}

const levels = CONFIG.levels.map((_, i) => makeLevel(i));

// Bounded look-ahead. Returns a move from a complete solution, not simply a color match.
function solve(level, state, maxNodes = 12000) {
  const seen = new Set();
  let count = 0;

  function visit(s) {
    if (s.status === 'won') {
      return [];
    }
    if (s.status !== 'playing' || ++count > maxNodes) {
      return null;
    }
    const key =
      s.mask +
      '|' +
      s.next +
      '|' +
      s.boxes.map((b) => (b ? b.c + ':' + b.n : '-')).join(',') +
      '|' +
      s.tray.slice().sort().join(',') +
      (s.poses ? '|' + s.poses.map((p) => p.rad.toFixed(8)).join(',') : '');
    if (seen.has(key)) {
      return null;
    }
    seen.add(key);
    const ids = level.screws
      .filter((q) => isExposed(level, s, q.id))
      .sort((a, b) => {
        const aa = boxIndex(s, a.c) >= 0;
        const bb = boxIndex(s, b.c) >= 0;
        return Number(bb) - Number(aa) || b.plate - a.plate;
      });
    for (const q of ids) {
      if (count > maxNodes) {
        break;
      }
      const n = applyRemoval(level, s, q.id);
      if (!n || n.status === 'lost') {
        continue;
      }
      const tail = visit(n);
      if (tail) {
        return [q.id, ...tail];
      }
    }
    return null;
  }

  return visit(state);
}

export {
  initialModel,
  boxIndex,
  routeColor,
  covered,
  isExposed,
  applyRemoval,
  makeLevel,
  levels,
  solve,
  stageLocked,
  stageInfo,
};
