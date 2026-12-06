import { CONFIG } from '../config.js';
import { simulate, validDate, validWeek } from '../game/challenges.js';

const targets = new WeakMap();

export function ratingTarget(level) {
  if (!targets.has(level)) {
    const s = simulate(level, level.witness);
    targets.set(level, s?.status === 'won' ? Math.min(4, s.peak) : 3);
  }
  return targets.get(level);
}

export function efficiency(run) {
  if (run.state.status !== 'won') {
    return 0;
  }
  const target = ratingTarget(run.level);
  const noSlot = run.state.capacity === CONFIG.traySize;
  if (noSlot && run.undos === CONFIG.undos && run.hints === CONFIG.hints && run.state.peak <= target) {
    return 3;
  }
  if (noSlot && run.state.peak <= Math.min(4, target + 1)) {
    return 2;
  }
  return 1;
}

export function cleanProgress(v, clears) {
  const ratings = {};
  const daily = {};
  for (const k of Object.keys(clears)) {
    const n = v?.ratings?.[k];
    if (Number.isInteger(n) && n >= 1 && n <= 3) {
      ratings[k] = n;
    }
  }
  for (const [k, n] of Object.entries(v?.daily || {})) {
    if (
      validDate(k) &&
      Number.isInteger(n?.stars) &&
      n.stars >= 1 &&
      n.stars <= 3 &&
      Number.isSafeInteger(n.score) &&
      n.score > 0
    ) {
      daily[k] = { stars: n.stars, score: n.score };
    }
  }
  const weekly = {};
  const expert = {};
  for (const [k, n] of Object.entries(v?.weekly || {})) {
    if (
      validWeek(k) &&
      Number.isInteger(n?.stars) &&
      n.stars >= 1 &&
      n.stars <= 3 &&
      Number.isSafeInteger(n.score) &&
      n.score > 0
    ) {
      weekly[k] = { stars: n.stars, score: n.score };
    }
  }
  for (const k of Object.keys(clears)) {
    if (v?.expert?.[k] === true) {
      expert[k] = true;
    }
  }
  return { ratings, daily, weekly, expert };
}

export function recordEfficiency(profile, run) {
  const stars = efficiency(run);
  if (!stars || run.kind === 'custom') {
    return { stars, newSeal: false, newStamp: false };
  }
  const runTotalScore = run.state.score + (run.comboBonus || 0) + (run.blitzBonus || 0);
  if (run.kind === 'showcase') {
    const old = profile.showcase[run.level.index];
    profile.showcase[run.level.index] = {
      stars: Math.max(stars, old?.stars || 0),
      score: Math.max(runTotalScore, old?.score || 0),
    };
    return { stars, newSeal: false, newStamp: !old };
  }
  if (run.kind === 'weekly') {
    const old = profile.weekly[run.date];
    profile.weekly[run.date] = {
      stars: Math.max(stars, old?.stars || 0),
      score: Math.max(runTotalScore, old?.score || 0),
    };
    return { stars, newSeal: false, newStamp: !old };
  }
  if (run.kind === 'daily') {
    const old = profile.daily[run.date];
    profile.daily[run.date] = {
      stars: Math.max(stars, old?.stars || 0),
      score: Math.max(runTotalScore, old?.score || 0),
    };
    return { stars, newSeal: stars === 3 && old?.stars !== 3, newStamp: !old };
  }
  if (run.difficulty === 'expert') {
    profile.expert[run.level.index] = true;
  }
  const old = profile.ratings[run.level.index] || 0;
  profile.ratings[run.level.index] = Math.max(old, stars);
  return { stars, newSeal: stars === 3 && old < 3, newStamp: false };
}

export function totals(profile) {
  const stars = Object.values(profile.ratings).reduce((n, v) => n + v, 0);
  const daily = Object.values(profile.daily);
  return {
    stars,
    seals:
      Object.values(profile.ratings).filter((v) => v === 3).length +
      daily.filter((v) => v.stars === 3).length,
    stamps: daily.length,
  };
}

export function achievements(profile, partCount) {
  const t = totals(profile);
  const clears = Object.keys(profile.clears).length;
  return [
    { name: 'First shipment', desc: 'Complete 1 factory order', value: clears, target: 1 },
    { name: 'Line supervisor', desc: 'Complete 10 factory orders', value: clears, target: 10 },
    { name: 'Master technician', desc: 'Complete 30 factory orders', value: clears, target: 30 },
    { name: 'Precision certified', desc: 'Earn 5 gold seals', value: t.seals, target: 5 },
    { name: 'Star inspector', desc: 'Earn 30 campaign stars', value: t.stars, target: 30 },
    { name: 'Daily operator', desc: 'Complete 3 different daily orders', value: t.stamps, target: 3 },
    { name: 'Workshop chief', desc: 'Recover 180 campaign parts', value: partCount, target: 180 },
    { name: 'Factory director', desc: 'Complete 100 campaign orders', value: clears, target: 100 },
    {
      name: 'Weekly specialist',
      desc: 'Complete 4 weekly orders',
      value: Object.keys(profile.weekly || {}).length,
      target: 4,
    },
    {
      name: 'Expert machinist',
      desc: 'Clear 10 orders without tools in Expert mode',
      value: Object.keys(profile.expert || {}).length,
      target: 10,
    },
  ];
}
