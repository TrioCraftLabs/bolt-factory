// Deterministic mechanical layout templates. Generation runs at build time, not on phones.
const NAMES = [
  'Cooling manifold',
  'Twin oil pump',
  'Reduction gearbox',
  'Servo actuator',
  'Generator housing',
  'Hydraulic distributor',
  'Compressor bank',
  'Differential drive',
  'Robotic wrist',
  'Turbine regulator',
  'Planetary transmission',
  'Master assembly',
];

const PROFILES = [
  'flange',
  'dogbone',
  'engine',
  'ribbed',
  'clevis',
  'arm',
  'gear',
  'bearing',
  'piston',
  'spring',
];

export const GENERATION_SEED = 157031;

export function randomSource(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

export function candidate(order, attempt = 0, seed = GENERATION_SEED) {
  const random = randomSource((seed + Math.imul(order, 2654435761) + attempt * 7919) >>> 0);
  const int = (a, b) => a + Math.floor(random() * (b - a + 1));
  const pick = (a) => a[int(0, a.length - 1)];
  const tier = Math.min(3, Math.floor((order - 19) / 3));
  const kind = (order - 19) % 4;
  const base = [180, 166, int(248, 272), 72, 0, pick(['engine', 'flange', 'dogbone'])];
  const plates = [base];
  const add = (x, y, w, h, a, shape, plane) => {
    plates.push([x, y, w, h, a, shape, ...(plane == null ? [] : [plane])]);
  };
  const components = ['gear', 'bearing', 'piston', 'spring'];

  if (kind === 0) {
    // Parallel banks: separate carriers with a shared service plane.
    for (let i = 0; i < 3; i++) {
      add(180, 74 + i * 92, int(214, 240), 66, 0, components[(i + tier) % 4], 40);
    }
    if (tier >= 1) {
      add(180, 166, 216, 70, 90, 'arm');
    }
    if (tier >= 2) {
      add(180, 166, 222, 70, pick([-34, 34]), 'ribbed');
    }
  } else if (kind === 1) {
    // Two-column pump or robotic assemblies.
    for (const y of [91, 241]) {
      for (const x of [91, 269]) {
        add(x, y, int(126, 142), 68, 0, pick(['gear', 'bearing', 'piston', 'spring']), 41);
      }
    }
    if (tier >= 1) {
      add(180, 166, 226, 68, 0, 'clevis');
    }
    if (tier >= 2) {
      add(180, 166, 224, 68, 90, 'arm');
    }
  } else if (kind === 2) {
    // Crossed drivetrain and two same-plane bearing banks.
    add(180, 166, 238, 72, 90, 'engine');
    add(180, 88, int(194, 220), 64, 0, 'bearing', 42);
    add(180, 244, int(194, 220), 64, 0, 'gear', 42);
    if (tier >= 1) {
      add(91, 166, 194, 60, 90, 'ribbed', 43);
      add(269, 166, 194, 60, 90, 'clevis', 43);
    }
    if (tier >= 2) {
      add(180, 166, 210, 68, pick([-35, 35]), 'arm');
    }
  } else {
    // Multi-layer housings with separate upper cross member.
    add(106, 166, 222, 68, 90, 'piston', 44);
    add(254, 166, 222, 68, 90, 'spring', 44);
    add(180, 76, 218, 64, 0, 'bearing', 45);
    add(180, 256, 218, 64, 0, 'gear', 45);
    if (tier >= 1) {
      add(180, 166, 228, 70, 38, 'dogbone');
    }
    if (tier >= 2) {
      add(180, 166, 228, 70, -38, 'engine');
    }
  }

  if (tier >= 3 && plates.length < 9) {
    add(180, 166, 150, 72, 0, pick(PROFILES));
  }
  add(180, 166, int(280, 300), int(152, 176), 0, 'cover');

  // A global reflection preserves pin placement, shape containment and collision topology.
  if (random() < 0.5) {
    for (const p of plates) {
      p[0] = 360 - p[0];
      p[4] = p[4] === 0 ? 0 : -p[4];
    }
  }

  const cover = plates.length - 1;
  const requires = { 0: Array.from({ length: cover }, (_, i) => i + 1) };
  for (let i = 1; i < cover; i++) {
    requires[i] = [cover];
    // Deeper orders include a serial retaining carrier and a secondary interlock.
    if (tier >= 1 && i < cover - 1) {
      requires[i].push(cover - 1);
    }
    if (tier >= 2 && i < cover - 2 && (i + kind) % 2 === 0) {
      requires[i].push(cover - 2);
    }
  }

  // Cycle shuffled colors to avoid adjacent identical boxes and ensure variety.
  const palette = [0, 1, 2, 3, 4];
  for (let j = 4; j > 0; j--) {
    const k = int(0, j);
    [palette[j], palette[k]] = [palette[k], palette[j]];
  }
  const queue = plates.map((_, i) => palette[i % palette.length]);

  return {
    name: NAMES[(order - 19) % NAMES.length] + (order > 30 ? ' ' + order : ''),
    generated: true,
    family: ['Parallel banks', 'Twin modules', 'Cross drive', 'Layered housing'][kind],
    seed: int(1, 2147483646),
    queue,
    pressure: tier === 0 ? 3 : 4,
    contacts: true,
    stages: true,
    plates,
    requires,
  };
}
