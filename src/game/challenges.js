import { CONFIG } from '../config.js';
import { candidate } from './level-generator.js';
import { makeLevel, initialModel, applyRemoval, solve } from './model.js';
import { insideBench } from './geometry.js';

export const EDITOR_SHAPES = [
  'bar',
  'flange',
  'dogbone',
  'yoke',
  'stepped',
  'clevis',
  'ribbed',
  'engine',
  'arm',
  'gear',
  'bearing',
  'piston',
  'spring',
  'cover',
];

export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validDate(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    return false;
  }
  const d = new Date(key + 'T12:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === key;
}

export function simulate(level, moves) {
  let s = initialModel(level);
  for (const id of moves) {
    s = applyRemoval(level, s, id);
    if (!s) {
      return null;
    }
  }
  return s;
}

export function dailyLevel(key) {
  if (!validDate(key)) {
    throw Error('Invalid order date');
  }
  const seed = Number(key.replaceAll('-', ''));
  const order = 19 + (seed % 12);
  for (let attempt = 0; attempt < 8; attempt++) {
    const def = candidate(order, attempt, seed);
    def.name = 'Daily ' + def.name;
    const level = makeLevel(order - 1, def);
    if (simulate(level, level.witness)?.status === 'won' && solve(level, initialModel(level))) {
      return level;
    }
  }
  throw Error('Daily order unavailable');
}

export function defaultDraft() {
  return {
    plates: [
      [180, 90, 224, 64, 0, 'gear'],
      [180, 242, 224, 64, 0, 'flange'],
      [180, 166, 230, 66, 90, 'arm'],
    ],
    queue: [0, 1, 2],
    chain: false,
    pressure: 2,
    seed: 160031,
  };
}

const integer = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;

// Only a narrowly defined, numeric editor schema can enter saved or playable data.
export function cleanDraft(d) {
  if (
    !d ||
    !Array.isArray(d.plates) ||
    d.plates.length < 2 ||
    d.plates.length > 10 ||
    !Array.isArray(d.queue) ||
    d.queue.length !== d.plates.length ||
    !d.queue.every((c) => integer(c, 0, 4)) ||
    !integer(d.pressure, 0, 4) ||
    !integer(d.seed, 1, 2147483646)
  ) {
    return null;
  }
  const plates = [];
  for (const p of d.plates) {
    if (
      !Array.isArray(p) ||
      p.length !== 6 ||
      !integer(p[0], 8, 352) ||
      !integer(p[1], 8, 324) ||
      !integer(p[2], 108, 300) ||
      !integer(p[3], 48, 180) ||
      !integer(p[4], -180, 180) ||
      !EDITOR_SHAPES.includes(p[5])
    ) {
      return null;
    }
    plates.push(p.slice());
  }
  return {
    plates,
    queue: d.queue.slice(),
    chain: d.chain === true,
    pressure: d.pressure,
    seed: d.seed,
  };
}

export function editorLevel(d) {
  const clean = cleanDraft(d);
  if (!clean) {
    throw Error('Invalid editor dimensions');
  }
  const requires = {};
  if (clean.chain) {
    for (let i = 0; i < clean.plates.length - 1; i++) {
      requires[i] = [i + 1];
    }
  }
  const level = makeLevel(30, {
    name: 'Custom work order',
    plates: clean.plates,
    queue: clean.queue,
    pressure: clean.pressure,
    seed: clean.seed,
    contacts: true,
    requires,
  });
  if (!level.plates.every(insideBench)) {
    throw Error('A plate extends beyond the workbench. Adjust its position or dimensions.');
  }
  return level;
}

export function validateDraft(d) {
  const level = editorLevel(d);
  const solution = solve(level, initialModel(level), 12000);
  if (!solution || simulate(level, solution)?.status !== 'won') {
    throw Error('No booster-free solution found within the search limit. Adjust the layout or colors.');
  }
  return { level, solution };
}

// Monday-based local calendar weeks; UTC arithmetic on the date avoids DST drift.
export function weekKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dateKey(d);
}

export function validWeek(key) {
  return validDate(key) && new Date(key + 'T12:00:00Z').getUTCDay() === 1;
}

export function weeklyLevel(key) {
  if (!validWeek(key)) {
    throw Error('Invalid week');
  }
  const seed = (Number(key.replaceAll('-', '')) + 813731) >>> 0;
  const order = 31 + (seed % 70);
  for (let attempt = 0; attempt < 12; attempt++) {
    const def = candidate(order, attempt, seed);
    def.name = 'Weekly ' + def.name;
    const level = makeLevel(order - 1, def);
    if (simulate(level, level.witness)?.status === 'won' && solve(level, initialModel(level))) {
      return level;
    }
  }
  throw Error('Weekly order unavailable');
}

export const CHAPTERS = Object.freeze([
  {
    name: 'Foundry floor',
    theme: 'foundry',
    desc: 'Foundational brackets and casting lines',
    colors: ['#534539', '#312c2c', '#201c1b'],
  },
  {
    name: 'Hydraulic works',
    theme: 'hydraulic',
    desc: 'Sealed banks and pressure carriers',
    colors: ['#35545b', '#233940', '#14292e'],
  },
  {
    name: 'Precision transmission',
    theme: 'transmission',
    desc: 'Cross drives and gear housings',
    colors: ['#4d5264', '#303448', '#202335'],
  },
  {
    name: 'Robotics division',
    theme: 'robotics',
    desc: 'Servo mechanisms and layered assemblies',
    colors: ['#46564a', '#293c35', '#182820'],
  },
  {
    name: 'Power systems',
    theme: 'power',
    desc: 'Advanced production and energy modules',
    colors: ['#594b36', '#3c3028', '#241e19'],
  },
]);

export function chapterFor(index) {
  return CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(index / 20)))];
}
