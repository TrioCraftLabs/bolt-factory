// Original exploded-view artwork. Each group is a physical component, not a whole-image fade.
let serial = 0;

const component = (name, dx, dy, delay, art) =>
  `<g class="assembly-part" data-part="${name}" style="--dx:${dx}px;--dy:${dy}px;--delay:${delay}ms">${art}</g>`;

export function machineAssembly(index, animated = true) {
  const id = 'assembly' + ++serial;
  const steel = `url(#${id}s)`;
  const gold = `url(#${id}g)`;
  const dark = `url(#${id}d)`;
  const line = '#17212b';

  const rect = (x, y, w, h, fill = steel, rx = 4) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${line}" stroke-width="1.6"/>`;
  const circle = (x, y, r, fill = steel) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${line}" stroke-width="1.7"/>`;
  const path = (d, fill = steel) =>
    `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="1.8" stroke-linejoin="round"/>`;
  const bolt = (x, y) =>
    circle(x, y, 3, dark) +
    `<path d="M${x - 1.4} ${y}h2.8" stroke="#bdc8d1" stroke-width=".8"/>`;
  const gear = (x, y, r) => {
    const p = Array.from({ length: 40 }, (_, i) => {
      const a = (i * Math.PI) / 20;
      const k = i % 4 === 0 || i % 4 === 3 ? r * 0.86 : r;
      return `${x + Math.cos(a) * k},${y + Math.sin(a) * k}`;
    }).join(' ');
    return (
      `<polygon points="${p}" fill="${gold}" stroke="${line}" stroke-width="1.4"/>` +
      circle(x, y, r * 0.6, steel) +
      circle(x, y, r * 0.24, dark)
    );
  };

  const base =
    rect(15, 119, 130, 12, dark) + rect(22, 115, 116, 8, steel) + bolt(26, 119) + bolt(134, 119);
  const chunks = [component('bed', 0, 26, 0, base)];

  if (index === 0) {
    chunks.push(
      component(
        'tank',
        -32,
        0,
        120,
        rect(22, 84, 108, 29, gold, 12) +
          circle(30, 98, 10, steel) +
          rect(35, 112, 12, 7, dark) +
          rect(109, 112, 12, 7, dark)
      )
    );
    chunks.push(
      component(
        'motor',
        0,
        -35,
        270,
        rect(44, 48, 72, 38, steel, 8) +
          Array.from({ length: 8 }, (_, i) => rect(48 + i * 8, 51, 3, 29, dark, 1)).join('') +
          circle(113, 68, 15, gold) +
          circle(113, 68, 7, dark)
      )
    );
    chunks.push(
      component(
        'gauge',
        30,
        -20,
        420,
        rect(67, 31, 9, 19, gold) +
          circle(71, 28, 13, steel) +
          circle(71, 28, 10, '#eaf0f3') +
          `<path d="M71 28l6 -5" stroke="${line}" stroke-width="2"/>`
      )
    );
  } else if (index === 1 || index === 4) {
    const goldArm = index === 1 ? gold : steel;
    chunks.push(
      component(
        'turntable',
        0,
        24,
        100,
        rect(54, 98, 52, 17, dark) +
          circle(80, 99, 23, steel) +
          circle(80, 99, 12, gold) +
          bolt(62, 108) +
          bolt(98, 108)
      )
    );
    chunks.push(
      component(
        'lower-link',
        -38,
        -5,
        230,
        path('M68 100L39 53 53 38 93 91 88 106Z', goldArm) +
          circle(80, 95, 13, steel) +
          circle(49, 46, 12, steel) +
          circle(49, 46, 5, dark)
      )
    );
    chunks.push(
      component(
        'upper-link',
        24,
        -38,
        370,
        path('M39 38L112 18 125 29 117 43 53 59Z', gold) +
          circle(49, 46, 10, steel) +
          circle(113, 31, 11, steel) +
          circle(113, 31, 5, dark)
      )
    );
    chunks.push(
      component(
        'actuator',
        30,
        0,
        490,
        `<path d="M79 90L95 41" stroke="${line}" stroke-width="11" stroke-linecap="round"/><path d="M79 90L95 41" stroke="${steel}" stroke-width="7" stroke-linecap="round"/>` +
          circle(79, 90, 5, dark) +
          circle(95, 41, 5, dark) +
          path('M113 39L130 51 141 49 147 65 139 67 132 58 123 61 119 72 111 68 116 52Z', steel)
      )
    );
  } else if (index === 2) {
    chunks.push(
      component(
        'housing',
        -32,
        0,
        110,
        circle(80, 74, 46, dark) +
          circle(80, 74, 40, steel) +
          circle(80, 74, 34, '#25333e') +
          Array.from({ length: 8 }, (_, i) =>
            bolt(80 + Math.cos((i * Math.PI) / 4) * 40, 74 + Math.sin((i * Math.PI) / 4) * 40)
          ).join('')
      )
    );
    chunks.push(
      component(
        'rotor',
        0,
        -36,
        250,
        Array.from(
          { length: 8 },
          (_, i) =>
            `<g transform="rotate(${i * 45} 80 74)">${path('M80 74L70 45Q96 40 105 53L89 78Z', gold)}</g>`
        ).join('') +
          circle(80, 74, 12, steel) +
          circle(80, 74, 5, dark)
      )
    );
    chunks.push(
      component(
        'flange',
        35,
        0,
        420,
        circle(80, 74, 24, 'none') +
          `<circle cx="80" cy="74" r="31" fill="none" stroke="${steel}" stroke-width="5"/>` +
          bolt(80, 43) +
          bolt(111, 74) +
          bolt(80, 105) +
          bolt(49, 74)
      )
    );
  } else if (index === 5) {
    chunks.push(
      component(
        'reservoir',
        -34,
        0,
        120,
        rect(19, 81, 122, 34, dark, 8) +
          rect(25, 87, 110, 20, steel) +
          bolt(29, 87) +
          bolt(131, 87)
      )
    );
    chunks.push(
      component(
        'cylinders',
        0,
        -38,
        260,
        [47, 105]
          .map(
            (x) =>
              rect(x - 16, 34, 32, 48, steel, 6) +
              rect(x - 6, 15, 12, 30, gold, 3) +
              rect(x - 19, 32, 38, 8, dark, 2)
          )
          .join('')
      )
    );
    chunks.push(
      component(
        'manifold',
        35,
        0,
        420,
        rect(27, 70, 106, 17, gold) +
          [42, 80, 118].map((x) => circle(x, 78, 6, dark)).join('') +
          `<path d="M47 33V22H105V33" fill="none" stroke="${steel}" stroke-width="5"/>`
      )
    );
  } else if (index === 6) {
    chunks.push(
      component(
        'stator',
        -32,
        0,
        120,
        rect(24, 43, 112, 65, dark, 10) +
          Array.from({ length: 9 }, (_, i) => rect(28 + i * 11, 44, 5, 62, steel, 1)).join('')
      )
    );
    chunks.push(
      component(
        'windings',
        0,
        -36,
        250,
        circle(80, 74, 34, gold) +
          Array.from(
            { length: 12 },
            (_, i) => `<g transform="rotate(${i * 30} 80 74)">${rect(75, 43, 10, 17, '#b87545', 3)}</g>`
          ).join('') +
          circle(80, 74, 17, dark)
      )
    );
    chunks.push(
      component(
        'rotor',
        35,
        0,
        420,
        circle(80, 74, 13, steel) +
          rect(74, 69, 12, 10, gold) +
          rect(30, 104, 100, 10, steel) +
          bolt(34, 109) +
          bolt(126, 109)
      )
    );
  } else if (index === 7) {
    chunks.push(
      component(
        'ring-housing',
        -35,
        0,
        110,
        circle(80, 69, 51, dark) +
          circle(80, 69, 46, steel) +
          circle(80, 69, 37, '#22313d') +
          Array.from({ length: 12 }, (_, i) =>
            bolt(80 + 43 * Math.cos((i * Math.PI) / 6), 69 + 43 * Math.sin((i * Math.PI) / 6))
          ).join('')
      )
    );
    chunks.push(
      component(
        'planet-carrier',
        0,
        -36,
        260,
        [0, 120, 240]
          .map((a) =>
            gear(80 + 25 * Math.cos((a * Math.PI) / 180), 69 + 25 * Math.sin((a * Math.PI) / 180), 14)
          )
          .join('') + gear(80, 69, 13)
      )
    );
    chunks.push(
      component(
        'output',
        30,
        0,
        420,
        circle(80, 69, 7, steel) +
          `<path d="M80 69V113" stroke="${steel}" stroke-width="6"/>` +
          rect(65, 111, 30, 8, gold)
      )
    );
  } else if (index === 8) {
    chunks.push(
      component(
        'pump housing',
        -35,
        0,
        100,
        rect(22, 40, 116, 68, steel, 16) + rect(30, 48, 100, 52, dark, 12)
      )
    );
    chunks.push(component('rotors', 0, -35, 250, gear(58, 74, 25) + gear(101, 74, 25)));
    chunks.push(
      component(
        'ports',
        30,
        0,
        400,
        rect(8, 64, 24, 19, gold) + rect(128, 64, 24, 19, gold) + bolt(30, 48) + bolt(130, 100)
      )
    );
  } else if (index === 9) {
    chunks.push(
      component(
        'guide rails',
        -30,
        0,
        100,
        rect(31, 26, 12, 91, steel) + rect(117, 26, 12, 91, steel) + rect(24, 20, 112, 17, dark)
      )
    );
    chunks.push(
      component(
        'hydraulic ram',
        0,
        -35,
        240,
        rect(65, 20, 30, 51, gold, 6) +
          rect(74, 65, 12, 36, steel) +
          rect(52, 94, 56, 13, steel)
      )
    );
    chunks.push(
      component(
        'die',
        30,
        0,
        400,
        rect(47, 109, 66, 9, gold) + bolt(36, 29) + bolt(123, 29)
      )
    );
  } else if (index === 10) {
    chunks.push(
      component(
        'compressor case',
        -32,
        0,
        100,
        rect(17, 48, 126, 57, steel, 12) + rect(26, 57, 108, 39, dark, 8)
      )
    );
    chunks.push(
      component(
        'axial stages',
        0,
        -35,
        250,
        [45, 80, 115].map((x) => gear(x, 77, 19)).join('') + rect(30, 73, 100, 8, steel)
      )
    );
    chunks.push(
      component(
        'intake and outlet',
        35,
        0,
        420,
        rect(9, 62, 18, 30, gold) +
          rect(134, 62, 18, 30, gold) +
          bolt(23, 54) +
          bolt(137, 100)
      )
    );
  } else if (index === 11) {
    chunks.push(
      component(
        'gear housing',
        -30,
        0,
        100,
        rect(15, 42, 67, 67, steel, 10) + gear(48, 75, 26)
      )
    );
    chunks.push(
      component(
        'generator',
        30,
        -30,
        250,
        rect(88, 47, 56, 58, dark, 9) +
          Array.from({ length: 6 }, (_, i) => rect(91 + i * 8, 50, 4, 51, steel, 1)).join('') +
          circle(115, 76, 20, gold) +
          circle(115, 76, 9, dark)
      )
    );
    chunks.push(
      component(
        'coupling',
        0,
        35,
        420,
        rect(65, 69, 36, 14, steel) + circle(82, 76, 10, gold) + bolt(82, 76)
      )
    );
  } else {
    chunks.push(
      component(
        'crankcase',
        -32,
        12,
        110,
        rect(22, 67, 116, 47, steel, 9) +
          rect(31, 79, 98, 26, dark, 6) +
          gear(53, 92, 19) +
          gear(83, 92, 15) +
          gear(111, 92, 11) +
          bolt(28, 73) +
          bolt(132, 73) +
          bolt(28, 108) +
          bolt(132, 108)
      )
    );
    chunks.push(
      component(
        'cylinders',
        0,
        -36,
        250,
        Array.from({ length: 3 }, (_, i) => {
          const x = 36 + i * 30;
          return (
            rect(x, 40, 27, 31, steel, 3) +
            Array.from({ length: 4 }, (_, j) => rect(x - 2, 44 + j * 6, 31, 2, dark, 0)).join('') +
            rect(x + 8, 27, 11, 15, gold, 2)
          );
        }).join('')
      )
    );
    chunks.push(
      component(
        'head',
        20,
        -34,
        400,
        rect(27, 22, 106, 12, gold, 4) +
          bolt(34, 28) +
          bolt(126, 28) +
          rect(37, 17, 20, 7, dark, 2) +
          rect(70, 17, 20, 7, dark, 2) +
          rect(103, 17, 20, 7, dark, 2)
      )
    );
  }

  const label = [
    'Compressor',
    'Robot arm',
    'Turbine',
    'Inline engine',
    'Articulated drive',
    'Hydraulic power unit',
    'Industrial generator',
    'Planetary gearbox',
    'Twin rotary pump',
    'Servo press',
    'Axial compressor',
    'Factory powertrain',
  ][index];

  return `<svg class="assembly-art ${animated ? 'assembling' : ''}" viewBox="0 0 160 140" role="img" aria-label="${label} assembly"><defs><linearGradient id="${id}s" x2=".12" y2="1"><stop stop-color="#f3f7fa"/><stop offset=".32" stop-color="#aab9c7"/><stop offset=".48" stop-color="#d3dce3"/><stop offset="1" stop-color="#657481"/></linearGradient><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#ffe6a1"/><stop offset=".5" stop-color="#d6a64b"/><stop offset="1" stop-color="#80541c"/></linearGradient><linearGradient id="${id}d" x2="0" y2="1"><stop stop-color="#627481"/><stop offset="1" stop-color="#26313c"/></linearGradient></defs><rect width="160" height="140" rx="10" fill="#1a242d"/><path d="M9 115H151M9 132H151" stroke="#3d4a57" stroke-width="1"/><ellipse cx="80" cy="130" rx="65" ry="6" fill="#101820"/>${chunks.join('')}<g class="assembly-check"><circle cx="145" cy="13" r="9" fill="#244d45" stroke="#7bd3ad"/><path d="m141 13 3 3 5-6" fill="none" stroke="#b7f5d9" stroke-width="1.7"/></g></svg>`;
}
