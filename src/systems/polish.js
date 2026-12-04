// Workbench finishes are cosmetic only and cannot alter collision geometry.
export const BENCHES = Object.freeze([
  { id: 'chapter', name: 'Factory original', required: 0, colors: null, desc: 'Automatic chapter finish' },
  {
    id: 'cobalt',
    name: 'Cobalt service bay',
    required: 5,
    colors: ['#41647b', '#253c52', '#131f32'],
    desc: 'Blue enamel · measurement grid',
  },
  {
    id: 'copper',
    name: 'Copper foundry',
    required: 20,
    colors: ['#795442', '#49342d', '#231e1c'],
    desc: 'Warm copper · cast-metal rails',
  },
  {
    id: 'carbon',
    name: 'Carbon laboratory',
    required: 50,
    colors: ['#4a5159', '#2a323b', '#161a22'],
    desc: 'Carbon composite · precision grid',
  },
  {
    id: 'gold',
    name: 'Master machinist',
    required: 100,
    colors: ['#756246', '#483a2a', '#272018'],
    desc: 'Brass inlays · inspection station',
  },
]);

export function benchUnlocked(profile, bench) {
  return Object.keys(profile.clears || {}).length >= bench.required;
}

export function selectedBench(profile) {
  return BENCHES.find((b) => b.id === profile.bench && benchUnlocked(profile, b)) || BENCHES[0];
}

export function cleanPolish(v, clears) {
  const profile = { clears, bench: v?.bench };
  const showcase = {};
  for (const [key, val] of Object.entries(v?.showcase || {})) {
    if (
      ['100', '101', '102', '103'].includes(key) &&
      Number.isSafeInteger(val?.score) &&
      val.score > 0 &&
      Number.isInteger(val.stars) &&
      val.stars >= 1 &&
      val.stars <= 3
    ) {
      showcase[key] = { score: val.score, stars: val.stars };
    }
  }
  return {
    bench: selectedBench(profile).id,
    showcase,
    guide: v?.guide !== false,
    highContrast: v?.highContrast === true,
  };
}

export function guideText(run) {
  if (
    !run ||
    (run?.kind || 'campaign') !== 'campaign' ||
    run.difficulty === 'expert' ||
    run.level.index > 2 ||
    run.state.status !== 'playing'
  ) {
    return '';
  }
  const s = run.state;
  if (s.removed === 0) {
    return 'TRAINING 01 · Match an exposed bolt to either open toolbox.';
  }
  if (s.tray.length > 0) {
    return 'TRAINING · Waiting bolts transfer automatically when their color opens.';
  }
  if (s.filled > 0) {
    return 'TRAINING · A filled box ships and opens the next color.';
  }
  return 'TRAINING 02 · Remove all three fasteners to release a plate.';
}
