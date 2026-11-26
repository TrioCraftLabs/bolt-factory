import { makeLevel } from './model.js';

// Hand-authored service orders. Independent of the numbered campaign and its saves.
const designs = [
  {
    name: 'Opposed piston compressor',
    queue: [1, 3, 0, 4, 2, 1],
    pressure: 3,
    seed: 180811,
    contacts: true,
    stages: true,
    plates: [
      [180, 166, 264, 68, 0, 'engine'],
      [102, 166, 208, 64, 90, 'piston'],
      [258, 166, 208, 64, 90, 'piston'],
      [180, 76, 210, 62, 0, 'bearing'],
      [180, 256, 210, 62, 0, 'gear'],
      [180, 166, 286, 170, 0, 'cover'],
    ],
    requires: { 0: [1, 2, 3, 4, 5], 1: [5], 2: [5], 3: [5], 4: [5] },
  },
  {
    name: 'Offset planetary reducer',
    queue: [3, 0, 2, 4, 1, 3, 0],
    pressure: 4,
    seed: 180812,
    contacts: true,
    stages: true,
    plates: [
      [180, 166, 270, 70, 0, 'flange'],
      [180, 166, 246, 68, 90, 'bearing'],
      [180, 78, 218, 64, 0, 'gear'],
      [180, 254, 218, 64, 0, 'gear'],
      [86, 166, 190, 58, 90, 'ribbed'],
      [274, 166, 190, 58, 90, 'clevis'],
      [180, 166, 292, 156, 0, 'cover'],
    ],
    requires: { 0: [1, 2, 3, 4, 5, 6], 1: [2, 3, 4, 5, 6], 2: [6], 3: [6], 4: [6], 5: [6] },
  },
  {
    name: 'Articulated pick-and-place unit',
    queue: [2, 4, 1, 0, 3, 2, 4],
    pressure: 4,
    seed: 180813,
    contacts: true,
    stages: true,
    plates: [
      [180, 166, 252, 72, 0, 'engine'],
      [180, 166, 230, 70, -38, 'arm'],
      [180, 166, 222, 66, 38, 'arm'],
      [94, 86, 134, 62, 0, 'bearing'],
      [266, 246, 134, 62, 0, 'spring'],
      [180, 166, 214, 70, 90, 'clevis'],
      [180, 166, 286, 160, 0, 'cover'],
    ],
    requires: { 0: [1, 2, 3, 4, 5, 6], 1: [2, 5, 6], 2: [5, 6], 3: [6], 4: [6], 5: [6] },
  },
  {
    name: 'Dual-stage hydraulic press',
    queue: [4, 2, 0, 3, 1, 4, 2, 0],
    pressure: 4,
    seed: 180814,
    contacts: true,
    stages: true,
    plates: [
      [180, 166, 268, 70, 0, 'flange'],
      [105, 166, 240, 60, 90, 'spring'],
      [255, 166, 240, 60, 90, 'piston'],
      [180, 69, 220, 58, 0, 'ribbed'],
      [180, 263, 220, 58, 0, 'clevis'],
      [180, 166, 206, 70, 0, 'gear'],
      [180, 166, 218, 66, 90, 'arm'],
      [180, 166, 290, 170, 0, 'cover'],
    ],
    requires: { 0: [1, 2, 3, 4, 5, 6, 7], 1: [5, 6, 7], 2: [5, 6, 7], 3: [7], 4: [7], 5: [6, 7], 6: [7] },
  },
];

export const SHOWCASE = Object.freeze(designs.map((d, i) => makeLevel(100 + i, d)));

export function showcaseLevel(index) {
  return SHOWCASE.find((l) => l.index === index) || null;
}
