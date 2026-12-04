import { svg, label } from './art.js';
import { shapePath } from '../game/shapes.js';

// Original machinery artwork. All moving parts are children of the physical carrier.
export function drawComponent(parent, p, defs) {
  const kind = p.shape;
  if (!['cover', 'gear', 'bearing', 'piston', 'spring'].includes(kind)) {
    return [];
  }
  const clip = svg('clipPath', { id: 'component-clip-' + p.id }, defs);
  svg('path', { d: shapePath(p.outline) }, clip);
  const g = svg(
    'g',
    { 'clip-path': `url(#component-clip-${p.id})`, 'pointer-events': 'none', class: 'component-detail' },
    parent
  );
  const moving = [];
  const rect = (x, y, w, h, fill, rx = 3, root = g) =>
    svg('rect', { x, y, width: w, height: h, rx, fill, stroke: '#27313a', 'stroke-width': 1 }, root);
  const circle = (root, x, y, r, fill, stroke = '#26333e') =>
    svg('circle', { cx: x, cy: y, r, fill, stroke, 'stroke-width': 1.1 }, root);
  const steel = 'url(#shaft)';

  if (kind === 'cover') {
    rect(-p.w * 0.43, -p.h * 0.39, p.w * 0.86, p.h * 0.78, '#32404b', 12);
    rect(-p.w * 0.40, -p.h * 0.36, p.w * 0.80, p.h * 0.72, 'url(#plateGrad' + p.id + ')', 9);
    rect(-p.w * 0.36, -p.h * 0.31, p.w * 0.72, p.h * 0.22, '#23303b', 5);
    for (let i = 0; i < 12; i++) {
      rect(-p.w * 0.34 + i * p.w * 0.057, -p.h * 0.28, p.w * 0.032, p.h * 0.15, '#121d26', 2);
    }
    rect(-65, 20, 130, 29, '#263440', 4);
    label(g, 0, 30, 'SEALED SERVICE COVER', {
      fill: '#f4d18a',
      'font-size': 9,
      'font-weight': 900,
      'letter-spacing': 1,
    });
    label(g, 0, 41, 'REMOVE ALL 3 FASTENERS', {
      fill: '#c1cfdb',
      'font-size': 7,
      'letter-spacing': 0.7,
    });
    for (const x of [-p.w * 0.39, p.w * 0.39]) {
      for (const y of [-p.h * 0.32, p.h * 0.32]) {
        circle(g, x, y, 5, steel);
        svg('path', { d: `M${x - 2} ${y}h4`, stroke: '#32404b', 'stroke-width': 1.5 }, g);
      }
    }
    for (const x of [-p.w * 0.31, p.w * 0.31]) {
      rect(x - 10, 17, 20, 27, '#bd8e44', 3);
    }
  } else {
    rect(-p.w * 0.44, -p.h * 0.39, p.w * 0.88, p.h * 0.78, '#26343e', 7);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * p.w * 0.35;
      const r = Math.min(28, p.h * 0.40);
      const part = svg('g', { transform: `translate(${x} 0)` }, g);
      const inner = svg('g', { class: 'moving-component', 'data-component': kind }, part);
      moving.push({ el: inner, kind, index: i });
      if (kind === 'gear') {
        const teeth = Array.from({ length: 48 }, (_, j) => {
          const a = (j * Math.PI) / 24;
          const rr = r * (j % 4 === 1 || j % 4 === 2 ? 1 : 0.83);
          return `${rr * Math.cos(a)},${rr * Math.sin(a)}`;
        }).join(' ');
        svg(
          'polygon',
          { points: teeth, fill: '#c69a50', stroke: '#f9df9d', 'stroke-width': 1.2 },
          inner
        );
        circle(inner, 0, 0, r * 0.71, steel);
        circle(inner, 0, 0, r * 0.47, '#4b5965');
        for (let j = 0; j < 5; j++) {
          const a = (j * Math.PI * 2) / 5;
          circle(inner, Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, 2.3, '#16222c');
        }
      } else if (kind === 'bearing') {
        circle(inner, 0, 0, r, steel);
        circle(inner, 0, 0, r * 0.83, '#17222c');
        circle(inner, 0, 0, r * 0.49, steel);
        for (let j = 0; j < 10; j++) {
          const a = (j * Math.PI) / 5;
          circle(inner, Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, 3.9, '#dce7ed', '#748493');
        }
        circle(inner, 0, 0, r * 0.33, '#18242d');
      } else if (kind === 'piston') {
        rect(-r * 0.85, -r * 0.82, r * 1.7, r * 1.64, '#71838e', 4, part);
        rect(-r * 0.78, -r * 0.70, r * 1.56, r * 0.36, '#a6bac7', 2, inner);
        rect(-r * 0.17, -r * 0.35, r * 0.34, r * 1.08, steel, 2, inner);
        rect(-r * 0.76, r * 0.33, r * 1.52, r * 0.39, '#bc995b', 3, part);
        for (let j = 0; j < 3; j++) {
          svg(
            'path',
            {
              d: `M${-r * 0.73} ${-r * 0.6 + j * 3}H${r * 0.73}`,
              stroke: '#25343d',
              'stroke-width': 1.2,
            },
            inner
          );
        }
      } else {
        rect(-r * 0.16, -r * 0.9, r * 0.32, r * 1.8, steel, 2, part);
        const pts = Array.from(
          { length: 17 },
          (_, j) => `${j === 0 ? 'M' : 'L'}${(j % 2 ? 1 : -1) * r * 0.65} ${-r * 0.74 + (j * r * 1.48) / 16}`
        ).join(' ');
        svg(
          'path',
          { d: pts, fill: 'none', stroke: '#111923', 'stroke-width': 5, 'stroke-linejoin': 'round' },
          inner
        );
        svg(
          'path',
          { d: pts, fill: 'none', stroke: '#d7e1e7', 'stroke-width': 3, 'stroke-linejoin': 'round' },
          inner
        );
        rect(-r * 0.78, -r * 0.95, r * 1.56, 4, '#bd9555', 2, part);
        rect(-r * 0.78, r * 0.79, r * 1.56, 4, '#bd9555', 2, part);
      }
    }
  }
  return moving;
}

export function componentPose(kind, index, t) {
  const wave = Math.sin(Math.PI * t);
  if (kind === 'gear') {
    return `rotate(${(index % 2 ? -1 : 1) * t * 180})`;
  }
  if (kind === 'bearing') {
    return `rotate(${t * 150})`;
  }
  if (kind === 'piston') {
    return `translate(0 ${-8 * wave})`;
  }
  return `scale(1 ${1 + 0.30 * wave})`;
}
