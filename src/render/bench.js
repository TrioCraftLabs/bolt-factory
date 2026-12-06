import { chapterFor } from '../game/challenges.js';
import { simulateChute } from '../game/rigid-body.js';
import { CONFIG, FASTENERS } from '../config.js';
import { has, platePose, pivotPose, swingTrajectory, fallTrajectory } from '../game/geometry.js';
import { poseForState } from '../game/contact.js';
import { shapePath } from '../game/shapes.js';
import { covered, stageLocked } from '../game/model.js';
import { drawComponent, componentPose } from './components.js';
import { svg, label, screwArt } from './art.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const poseAttr = (p) => `translate(${p.x} ${p.y}) rotate(${p.angle})`;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

function animate(duration, draw) {
  return new Promise((resolve, reject) => {
    if (reduced() || document.hidden) {
      draw(1);
      resolve();
      return;
    }
    const start = performance.now();
    let finished = false;
    let raf;
    const cleanup = () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onHide);
    };
    const end = () => {
      if (finished) {
        return;
      }
      finished = true;
      cleanup();
      try {
        draw(1);
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    const onHide = () => {
      if (document.hidden) {
        end();
      }
    };
    const step = (now) => {
      if (finished) {
        return;
      }
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      if (t >= 1) {
        end();
        return;
      }
      try {
        draw(t);
        raf = requestAnimationFrame(step);
      } catch (error) {
        finished = true;
        cleanup();
        reject(error);
      }
    };
    document.addEventListener('visibilitychange', onHide);
    step(start);
  });
}

// Machined bolt head. The colored anodized finish and recessed markings remain readable at phone sizes.
function head(parent, c, gradient, focus = false, type = 'cross') {
  const v = CONFIG.colors[c];
  if (focus) {
    svg(
      'circle',
      {
        r: 19,
        fill: 'none',
        stroke: '#fff0ad',
        'stroke-width': 2.3,
        'stroke-dasharray': '3 3',
        class: 'focus-ring',
      },
      parent
    );
  }
  svg('circle', { cy: 2.3, r: 15.6, fill: '#161c24', stroke: '#11151a', 'stroke-width': 1 }, parent);
  svg('circle', { cy: 0.8, r: 14.7, fill: v.dark, stroke: '#131a21', 'stroke-width': 1.1 }, parent);
  svg('circle', { cy: -1.1, r: 13.7, fill: `url(#${gradient})`, stroke: v.dark, 'stroke-width': 0.8 }, parent);
  svg(
    'circle',
    { cy: -1.1, r: 10.2, fill: 'none', stroke: v.light, 'stroke-opacity': 0.48, 'stroke-width': 0.85 },
    parent
  );
  svg(
    'path',
    {
      d: 'M-11 -5A12 12 0 0 1 8 -10',
      fill: 'none',
      stroke: '#fff',
      'stroke-width': 1.6,
      'stroke-linecap': 'round',
      opacity: 0.8,
    },
    parent
  );
  svg(
    'circle',
    { cy: -1, r: 8, fill: v.dark, opacity: 0.28, stroke: v.light, 'stroke-width': 0.55 },
    parent
  );
  // Drive recess and independent color symbol: sorting remains color-based.
  const drive = svg('g', { 'pointer-events': 'none' }, parent);
  const path =
    type === 'hex'
      ? 'M-5 -3L0 -6 5 -3 5 3 0 6 -5 3Z'
      : type === 'slot'
        ? 'M-7 -2H7V2H-7Z'
        : type === 'torx'
          ? Array.from({ length: 12 }, (_, i) => {
              const a = (i * Math.PI) / 6;
              const r = i % 2 ? 3.6 : 6;
              return `${i ? 'L' : 'M'}${r * Math.sin(a)} ${r * Math.cos(a)}`;
            }).join(' ') + ' Z'
          : 'M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z';
  svg('path', { d: path, fill: '#17212a', stroke: '#dbe0e0', 'stroke-width': 0.65 }, drive);
  label(parent, 0, 9.1, v.symbol, {
    fill: '#15202a',
    'font-size': 7.5,
    'font-weight': 950,
    class: 'bolt-symbol',
  });
  // A larger independent symbol badge is opt-in; no hit area or geometry changes.
  const badge = svg('g', { class: 'contrast-badge', 'pointer-events': 'none' }, parent);
  svg('circle', { cy: 0, r: 10.5, fill: '#101820', stroke: '#fff', 'stroke-width': 1.4 }, badge);
  label(badge, 0, 0, v.symbol, { fill: '#fff', 'font-size': 15, 'font-weight': 950 });
  if (focus) {
    svg('circle', { r: 18.5, fill: 'transparent', class: 'hit' }, parent);
  }
}

export class BenchRenderer {
  constructor(board) {
    this.board = board;
    this.bolts = [];
    this.plates = [];
    this.scrap = [];
    this.components = [];
  }

  build(run, hinted) {
    document.querySelectorAll('.fly').forEach((e) => e.remove());
    this.board.replaceChildren();
    this.bolts = [];
    this.plates = [];
    this.scrap = [];
    this.components = [];
    // Rebuild the last two visual scrap pieces from the saved removal order.
    const released = run.level.plates
      .filter((p) => (run.state.mask & p.mask) === p.mask)
      .sort(
        (a, b) =>
          Math.max(...a.ids.map((id) => run.actions.indexOf(id))) -
          Math.max(...b.ids.map((id) => run.actions.indexOf(id)))
      );
    if (!reduced()) {
      for (const p of released.slice(-2)) {
        this.scrap = simulateChute(this.scrap, p, p.rad).bodies;
      }
    }
    const defs = svg('defs', {}, this.board);
    const bg = svg('linearGradient', { id: 'benchSteel', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    for (const [offset, color] of (this.finish?.().colors || chapterFor(run.level.index).colors).map(
      (color, i) => [[0, 0.48, 1][i], color]
    )) {
      svg('stop', { offset, 'stop-color': color }, bg);
    }
    const sheen = svg('radialGradient', { id: 'benchSheen', cx: '35%', cy: '15%', r: '80%' }, defs);
    svg('stop', { offset: '0%', 'stop-color': '#e1edf8', 'stop-opacity': 0.20 }, sheen);
    svg('stop', { offset: '100%', 'stop-color': '#0a121c', 'stop-opacity': 0.32 }, sheen);
    const pattern = svg('pattern', { id: 'peg', width: 18, height: 18, patternUnits: 'userSpaceOnUse' }, defs);
    svg('circle', { cx: 9, cy: 9, r: 1.4, fill: '#0c1015', stroke: '#66717c', 'stroke-width': 0.35 }, pattern);
    const brush = svg('pattern', { id: 'brush', width: 3, height: 4, patternUnits: 'userSpaceOnUse' }, defs);
    svg('path', { d: 'M0 .5H3 M0 2.5H3', stroke: '#fff', 'stroke-width': 0.35, opacity: 0.16 }, brush);
    svg('path', { d: 'M0 1.5H3', stroke: '#17212b', 'stroke-width': 0.35, opacity: 0.17 }, brush);
    const hazard = svg(
      'pattern',
      { id: 'hazard', width: 14, height: 14, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
      defs
    );
    svg('rect', { width: 7, height: 14, fill: '#d2a64c' }, hazard);
    svg('rect', { x: 7, width: 7, height: 14, fill: '#20252c' }, hazard);

    CONFIG.colors.forEach((v, i) => {
      const g = svg('radialGradient', { id: 'bolt' + i, cx: '32%', cy: '24%', r: '82%' }, defs);
      for (const [offset, color] of [
        [0, '#fff'],
        [0.17, v.light],
        [0.43, v.fill],
        [0.69, v.fill],
        [0.9, v.dark],
        [1, v.light],
      ]) {
        svg('stop', { offset, 'stop-color': color }, g);
      }
    });

    const shaft = svg('linearGradient', { id: 'shaft', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
    for (const [offset, color] of [
      [0, '#313943'],
      [0.3, '#ced5dc'],
      [0.54, '#f4f5f6'],
      [0.72, '#8e9aa7'],
      [1, '#3b4652'],
    ]) {
      svg('stop', { offset, 'stop-color': color }, shaft);
    }

    svg(
      'rect',
      { x: 2, y: 2, width: 356, height: 328, rx: 11, fill: 'url(#benchSteel)', stroke: '#65717e', 'stroke-width': 1.5 },
      this.board
    );
    svg('rect', { x: 8, y: 8, width: 344, height: 316, rx: 8, fill: 'url(#peg)' }, this.board);
    if (!reduced()) {
      svg(
        'rect',
        { x: 8, y: 8, width: 344, height: 316, rx: 8, fill: 'url(#benchSheen)', 'pointer-events': 'none' },
        this.board
      );
    }
    const finish = this.finish?.().id || 'chapter';
    if (finish !== 'chapter') {
      for (let x = 24; x < 345; x += 16) {
        svg(
          'path',
          { d: `M${x} 11v${x % 32 === 24 ? 8 : 4}`, stroke: '#c5d5e2', 'stroke-width': 0.8, opacity: 0.55 },
          this.board
        );
      }
      svg(
        'path',
        {
          d: 'M12 28V305M348 28V305',
          stroke: finish === 'gold' ? '#d5ac5f' : '#a6bccb',
          'stroke-width': 2,
          opacity: 0.7,
        },
        this.board
      );
    }

    svg(
      'rect',
      { x: 8, y: 317, width: 344, height: 7, rx: 2, fill: 'url(#hazard)', opacity: 0.72 },
      this.board
    );
    for (const [x, y] of [
      [13, 13],
      [347, 13],
      [13, 319],
      [347, 319],
    ]) {
      svg('circle', { cx: x, cy: y, r: 4, fill: '#8895a2', stroke: '#141b22' }, this.board);
      svg('path', { d: `M${x - 2} ${y}h4`, stroke: '#26313b', 'stroke-width': 1.4 }, this.board);
    }

    for (const p of run.level.plates) {
      const outer = svg('g', { class: 'plate', 'data-plate': p.id, transform: poseAttr(p) }, this.board);
      const g = svg('g', { class: 'plate-art' }, outer);
      const color = CONFIG.plates[p.id % CONFIG.plates.length];
      const r = p.radius;
      const grad = svg('linearGradient', { id: 'plateGrad' + p.id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      for (const [offset, c, opacity] of [
        [0, '#f6f9fc', 1],
        [0.045, '#d2dde3', 1],
        [0.12, color, 1],
        [0.29, color, 1],
        [0.34, '#d8e1e6', 0.92],
        [0.40, color, 1],
        [0.69, color, 1],
        [0.85, '#87929b', 1],
        [0.96, '#4b5865', 1],
        [1, '#a3aeb8', 1],
      ]) {
        svg('stop', { offset, 'stop-color': c, 'stop-opacity': opacity }, grad);
      }

      if (p.outline) {
        const d = shapePath(p.outline);
        svg('path', { d, transform: 'translate(2 7)', fill: '#0d131a', opacity: 0.75 }, g);
        svg('path', { d, transform: 'translate(0 3)', fill: '#35414c', stroke: '#111820', 'stroke-width': 1.5 }, g);
        svg(
          'path',
          { d, fill: `url(#plateGrad${p.id})`, stroke: '#dbe2e7', 'stroke-width': 1.2, 'stroke-linejoin': 'round' },
          g
        );
        svg('path', { d, fill: 'url(#brush)' }, g);
        svg(
          'path',
          {
            d,
            transform: 'scale(.965 .90)',
            fill: 'none',
            stroke: '#f3f5f4',
            'stroke-width': 0.85,
            'stroke-linejoin': 'round',
            opacity: 0.62,
          },
          g
        );
      } else {
        svg(
          'rect',
          { x: -p.w / 2 + 2, y: -p.h / 2 + 7, width: p.w, height: p.h, rx: r, fill: '#0d131a', opacity: 0.75 },
          g
        );
        svg(
          'rect',
          { x: -p.w / 2, y: -p.h / 2 + 3, width: p.w, height: p.h, rx: r, fill: '#35414c', stroke: '#141a20', 'stroke-width': 1 },
          g
        );
        svg(
          'rect',
          { x: -p.w / 2, y: -p.h / 2, width: p.w, height: p.h, rx: r, fill: `url(#plateGrad${p.id})`, stroke: '#c2c9cd', 'stroke-width': 1.1 },
          g
        );
        svg('rect', { x: -p.w / 2, y: -p.h / 2, width: p.w, height: p.h, rx: r, fill: 'url(#brush)' }, g);
        svg(
          'rect',
          {
            x: -p.w / 2 + 4,
            y: -p.h / 2 + 4,
            width: p.w - 8,
            height: p.h - 8,
            rx: Math.max(4, r - 4),
            fill: 'none',
            stroke: '#f3f5f4',
            'stroke-width': 0.9,
            opacity: 0.7,
          },
          g
        );
        svg(
          'path',
          {
            d: `M${-p.w / 2 + 17} ${-p.h / 2 + 7}H${p.w / 2 - 17}`,
            stroke: '#fff',
            'stroke-width': 1.2,
            'stroke-linecap': 'round',
            opacity: 0.62,
          },
          g
        );
      }

      if (p.shape === 'engine' || p.shape === 'arm') {
        const clip = svg('clipPath', { id: 'profile-detail-' + p.id }, defs);
        svg('path', { d: shapePath(p.outline) }, clip);
        const detail = svg('g', { 'clip-path': `url(#profile-detail-${p.id})`, 'pointer-events': 'none' }, g);
        if (p.shape === 'engine') {
          for (let x = -p.w * 0.42; x < p.w * 0.43; x += p.w / 10) {
            svg('rect', { x, y: -p.h * 0.42, width: 5, height: p.h * 0.18, rx: 1.5, fill: '#26343e', opacity: 0.75 }, detail);
            svg('rect', { x, y: p.h * 0.24, width: 5, height: p.h * 0.16, rx: 1.5, fill: '#26343e', opacity: 0.6 }, detail);
          }
        } else {
          svg(
            'path',
            {
              d: `M${-p.w * 0.32} -${p.h * 0.19} Q0 -${p.h * 0.10} ${p.w * 0.32} -${p.h * 0.19} M${-p.w * 0.32} ${p.h * 0.19} Q0 ${p.h * 0.10} ${p.w * 0.32} ${p.h * 0.19}`,
              fill: 'none',
              stroke: '#26343e',
              'stroke-width': 3,
              opacity: 0.8,
            },
            detail
          );
          for (const x of [-p.w * 0.35, p.w * 0.35]) {
            svg('circle', { cx: x, r: p.h * 0.29, fill: 'none', stroke: '#e6f0f4', 'stroke-width': 2, opacity: 0.8 }, detail);
          }
        }
      }

      this.components[p.id] = drawComponent(g, p, defs);
      label(
        g,
        0,
        p.h / 2 - 8,
        (p.shape === 'bar' ? 'BF' : p.shape.toUpperCase()) + ' / ' + String(p.id + 1).padStart(2, '0'),
        { fill: '#26343e', 'font-size': 7, 'font-weight': 900, 'letter-spacing': 1, opacity: 0.9 }
      );
      if (run.level.requires[p.id]?.length) {
        const lock = svg(
          'g',
          { class: 'retention-tag', 'pointer-events': 'none', transform: `translate(0 ${-p.h / 2 + 8})` },
          g
        );
        svg('rect', { x: -32, y: -5, width: 64, height: 10, rx: 3, fill: '#202b35', stroke: '#e0ad57', 'stroke-width': 0.6 }, lock);
        label(lock, 0, 0, 'INTERLOCKED', { fill: '#ffdc99', 'font-size': 6.5, 'font-weight': 950, 'letter-spacing': 0.6 });
      }
      this.plates[p.id] = outer;

      for (const id of p.ids) {
        const q = run.level.screws[id];
        svg('circle', { cx: q.lx, cy: q.ly, r: 12, fill: '#1a2027', stroke: '#edf0ef', 'stroke-width': 1.8 }, g);
        svg('circle', { cx: q.lx, cy: q.ly, r: 8.4, fill: '#111820', stroke: '#65727e', 'stroke-width': 0.8 }, g);
        const bolt = svg(
          'g',
          { class: 'screw', 'data-id': id, role: 'button', transform: `translate(${q.lx} ${q.ly}) rotate(${-p.angle})` },
          g
        );
        head(bolt, q.c, 'bolt' + q.c, true, q.type);
        bolt.dataset.type = q.type;
        this.bolts[id] = bolt;
      }
    }

    for (const [x, y, r] of run.level.stops) {
      const stop = svg('g', { transform: `translate(${x} ${y})`, class: 'guide-stop', 'pointer-events': 'none' }, this.board);
      svg('circle', { r: r + 2, cy: 2, fill: '#111821', stroke: '#161b20', 'stroke-width': 1.2 }, stop);
      svg('circle', { r, fill: 'url(#shaft)', stroke: '#dfbf72', 'stroke-width': 1.4 }, stop);
      svg(
        'path',
        { d: `M${-r * 0.52} 0L0 ${-r * 0.52} ${r * 0.52} 0 0 ${r * 0.52}Z`, fill: '#34404a', stroke: '#e1e4e6', 'stroke-width': 0.7 },
        stop
      );
    }

    this.refresh(run, hinted);
  }

  refresh(run, hinted, before = null) {
    const s = run.state;
    const motions = [];
    for (const p of run.level.plates) {
      const el = this.plates[p.id];
      const gone = (s.mask & p.mask) === p.mask;
      const wasGone = before && (before.mask & p.mask) === p.mask;
      const target = poseForState(run.level, p, s);
      el.classList.toggle('stage-locked', !gone && stageLocked(run.level, s, p.id));
      if (gone) {
        if (before && !wasGone) {
          const start = poseForState(run.level, p, before);
          el.classList.add('in-motion');
          const samples = fallTrajectory(start);
          // Move in front of the fixed stack into the chute when the last pin releases.
          this.board.append(el);
          motions.push(
            this.releaseComponent(p)
              .then(() =>
                animate((samples.length - 1) * 1000 * CONFIG.physics.fixedStep, (t) => {
                  const k = t * (samples.length - 1);
                  const i = Math.floor(k);
                  const a = samples[i];
                  const b = samples[Math.min(i + 1, samples.length - 1)];
                  el.setAttribute(
                    'transform',
                    `translate(${lerp(a.x, b.x, k - i)} ${lerp(a.y, b.y, k - i)}) rotate(${lerp(a.angle, b.angle, k - i)})`
                  );
                  el.setAttribute('opacity', String(Math.min(1, (1 - t) * 5)));
                })
              )
              .then(() => {
                el.style.display = 'none';
                el.classList.remove('in-motion');
                return this.recover(p, start.rad);
              })
          );
        } else {
          el.style.display = 'none';
        }
        continue;
      }
      el.style.display = '';
      el.removeAttribute('opacity');
      if (before && run.level.contacts) {
        el.setAttribute('transform', poseAttr(poseForState(run.level, p, before)));
      } else if (before) {
        const start = poseForState(run.level, p, before);
        if (Math.abs(target.rad - start.rad) > 0.001) {
          const pin = run.level.screws[p.ids.find((id) => !has(s.mask, id))];
          el.classList.add('in-motion');
          const samples = swingTrajectory(p, pin, start.rad, target.rad);
          const duration = Math.min(1050, Math.max(380, ((samples.length - 1) * 1000) / 120));
          motions.push(
            animate(duration, (t) => {
              const index = t * (samples.length - 1);
              const a = Math.floor(index);
              const b = Math.min(samples.length - 1, a + 1);
              el.setAttribute('transform', poseAttr(pivotPose(p, pin, lerp(samples[a], samples[b], index - a))));
            }).then(() => {
              el.setAttribute('transform', poseAttr(target));
              el.classList.remove('in-motion');
            })
          );
        } else {
          el.setAttribute('transform', poseAttr(target));
        }
      } else {
        el.setAttribute('transform', poseAttr(target));
      }
    }

    for (const q of run.level.screws) {
      const el = this.bolts[q.id];
      const removed = has(s.mask, q.id);
      const blocked = !removed && covered(run.level, s, q.id);
      el.classList.toggle('removed', removed);
      el.classList.toggle('covered', blocked);
      el.classList.toggle('exposed', !removed && !blocked);
      el.classList.toggle('hinted', !removed && !blocked && hinted === q.id);
      el.setAttribute('tabindex', !removed && !blocked ? 0 : -1);
      el.setAttribute('aria-disabled', String(removed || blocked));
      const statusLabel = removed
        ? 'removed'
        : blocked
          ? stageLocked(run.level, s, q.plate)
            ? 'retained by interlock'
            : 'covered'
          : 'exposed';
      el.setAttribute(
        'aria-label',
        `${CONFIG.colors[q.c].name} ${FASTENERS[q.type].name} bolt, plate ${q.plate + 1}, ${statusLabel}`
      );
    }

    if (before && run.level.contacts) {
      // The recorded order is important: a second swing can only begin once
      // the previous plate has settled. Do not tween both through each other.
      return Promise.all(motions).then(async () => {
        for (const move of s.motions) {
          const p = run.level.plates[move.id];
          const el = this.plates[move.id];
          const pin = run.level.screws[move.pin];
          const samples = swingTrajectory(p, pin, move.start.rad, move.end.rad);
          el.classList.add('in-motion');
          await animate(
            Math.min(900, Math.max(180, (samples.length - 1) * 1000 * CONFIG.physics.fixedStep)),
            (t) => {
              const k = t * (samples.length - 1);
              const i = Math.floor(k);
              el.setAttribute(
                'transform',
                poseAttr(pivotPose(p, pin, lerp(samples[i], samples[Math.min(i + 1, samples.length - 1)], k - i)))
              );
            }
          );
          el.setAttribute('transform', poseAttr(move.end));
          el.classList.remove('in-motion');
          if (move.hit) {
            this.contactSpark(move.hit.point);
            this.onContact?.();
          }
        }
      });
    }
    return Promise.all(motions);
  }

  async releaseComponent(p) {
    const components = this.components[p.id];
    if (!components?.length) {
      return;
    }
    this.onComponent?.(p.shape);
    await animate(340, (t) => {
      for (const c of components) {
        c.el.setAttribute('transform', componentPose(c.kind, c.index, t));
      }
    });
  }

  async recover(plate, angle) {
    if (reduced() || document.hidden) {
      this.scrap = [];
      return;
    }
    const result = simulateChute(this.scrap, plate, angle);
    this.scrap = result.bodies;
    const { chuteWidth: w, chuteHeight: h } = CONFIG.physics;
    const panel = svg(
      'g',
      { class: 'recovery-chute', transform: 'translate(50 90)', 'pointer-events': 'none' },
      this.board
    );
    svg('rect', { x: -8, y: -24, width: w + 16, height: h + 35, rx: 10, fill: '#111922', stroke: '#c49c53', 'stroke-width': 1.4 }, panel);
    label(panel, w / 2, -12, 'RECOVERY CHUTE / RIGID BODY', {
      fill: '#f6d18c',
      'font-size': 9,
      'font-weight': 900,
      'letter-spacing': 1,
    });
    const clip = svg('clipPath', { id: 'chuteClip' }, panel);
    svg('rect', { width: w, height: h, rx: 4 }, clip);
    const inner = svg('g', { 'clip-path': 'url(#chuteClip)' }, panel);
    svg('rect', { width: w, height: h, fill: '#2b3743' }, inner);
    svg('rect', { y: h - 5, width: w, height: 5, fill: 'url(#hazard)' }, inner);
    for (let x = 16; x < w; x += 20) {
      svg('path', { d: `M${x} 0V${h}`, stroke: '#43525f', 'stroke-width': 0.5, opacity: 0.5 }, inner);
    }
    const pieces = result.bodies.map((b) => {
      const g = svg('g', {}, inner);
      const d = shapePath(b.outline);
      svg('path', { d, transform: 'translate(1 3)', fill: '#141b22' }, g);
      svg('path', { d, fill: `url(#plateGrad${b.id})`, stroke: '#dee6ee', 'stroke-width': 0.9 }, g);
      svg('path', { d, fill: 'url(#brush)' }, g);
      for (const dx of [-0.35, 0, 0.35]) {
        svg(
          'circle',
          {
            cx: (b.plate.w * dx - (b.plate.cx || 0)) * CONFIG.physics.chuteScale,
            cy: -(b.plate.cy || 0) * CONFIG.physics.chuteScale,
            r: 4.8,
            fill: '#18232e',
            stroke: '#d5dce3',
            'stroke-width': 0.7,
          },
          g
        );
      }
      return g;
    });
    const flash = svg('circle', { r: 4, fill: '#ffe29d', opacity: 0 }, inner);
    let impactIndex = 0;
    try {
      await animate(CONFIG.physics.chuteSteps * CONFIG.physics.fixedStep * 1000, (t) => {
        const k = t * (result.frames.length - 1);
        const i = Math.floor(k);
        const a = result.frames[i];
        const b = result.frames[Math.min(i + 1, result.frames.length - 1)];
        pieces.forEach((p, j) =>
          p.setAttribute(
            'transform',
            `translate(${lerp(a[j].x, b[j].x, k - i)} ${lerp(a[j].y, b[j].y, k - i)}) rotate(${(lerp(a[j].rad, b[j].rad, k - i) * 180) / Math.PI})`
          )
        );
        let hit = null;
        while (
          impactIndex < result.impacts.length &&
          result.impacts[impactIndex].step <= t * CONFIG.physics.chuteSteps
        ) {
          hit = result.impacts[impactIndex++];
        }
        if (hit && t < 0.98) {
          flash.setAttribute('cx', hit.point[0]);
          flash.setAttribute('cy', hit.point[1]);
          flash.setAttribute('opacity', '1');
          this.onContact?.();
        } else {
          flash.setAttribute('opacity', String(Math.max(0, Number(flash.getAttribute('opacity')) - 0.12)));
        }
      });
    } finally {
      panel.remove();
    }
  }

  contactSpark([x, y]) {
    if (reduced() || document.hidden) {
      return;
    }
    const g = svg(
      'g',
      { class: 'contact-spark', 'pointer-events': 'none', transform: `translate(${x} ${y})` },
      this.board
    );
    const rays = Array.from({ length: 7 }, (_, i) =>
      svg(
        'path',
        { d: 'M0 0L0 -8', stroke: i % 2 ? '#fff4cf' : '#e0ae60', 'stroke-width': 1.4, 'stroke-linecap': 'round' },
        g
      )
    );
    void animate(210, (t) => {
      g.setAttribute('opacity', String(1 - t));
      rays.forEach((r, i) => r.setAttribute('transform', `rotate(${(i * 360) / 7}) translate(0 ${-t * 13})`));
    }).then(() => g.remove());
  }

  async extract(run, id) {
    if (reduced() || document.hidden) {
      return;
    }
    const q = run.level.screws[id];
    const old = this.bolts[id];
    const fastener = FASTENERS[q.type];
    const shaftLength = fastener.length;
    old.style.visibility = 'hidden';
    const lift = svg(
      'g',
      { transform: `translate(${q.x} ${q.y})`, class: 'extraction-visual', 'pointer-events': 'none' },
      this.board
    );
    const shadow = svg('ellipse', { rx: 14, ry: 7, fill: '#0a1018', opacity: 0.45 }, lift);
    const axial = svg('g', { transform: 'rotate(24)' }, lift);
    const clip = svg('clipPath', { id: 'extractionClip' }, lift);
    svg('rect', { x: -9, y: -shaftLength - 4, width: 18, height: shaftLength + 4 }, clip);
    const shaftWindow = svg('g', { 'clip-path': 'url(#extractionClip)' }, axial);
    const shaft = svg('g', {}, shaftWindow);
    svg(
      'rect',
      { x: -4, y: -shaftLength, width: 8, height: shaftLength, rx: 2, fill: 'url(#shaft)', stroke: '#26313b', 'stroke-width': 0.75 },
      shaft
    );
    svg('path', { d: 'M-4 0L0 5 4 0Z', fill: '#687580', stroke: '#29323d', 'stroke-width': 0.7 }, shaft);
    const ribs = [];
    for (let i = 0; i < Math.floor(shaftLength / fastener.pitch); i++) {
      ribs.push(
        svg(
          'path',
          {
            d: `M-5 ${-shaftLength + 2 + i * fastener.pitch}L5 ${-shaftLength + 5 + i * fastener.pitch}`,
            stroke: '#35404a',
            'stroke-width': 1.5,
            'stroke-linecap': 'round',
          },
          shaft
        )
      );
    }
    const cap = svg('g', {}, axial);
    head(cap, q.c, 'bolt' + q.c, false, q.type);
    try {
      await animate(fastener.ms, (t) => {
        const rise = shaftLength * t;
        shaft.setAttribute('transform', `translate(0 ${shaftLength - rise})`);
        shaft.setAttribute('opacity', t < 0.04 ? '0' : '1'); // Clip the section still inside the threaded hole.
        cap.setAttribute('transform', `translate(0 ${-rise}) rotate(${-360 * fastener.turns * t})`);
        shadow.setAttribute('opacity', String(0.48 - 0.3 * t));
        shadow.setAttribute('rx', String(14 + 5 * t));
        for (let i = 0; i < ribs.length; i++) {
          ribs[i].setAttribute('opacity', String(0.65 + 0.35 * Math.cos(t * Math.PI * 5 + i * 0.7)));
        }
      });
      return cap.getBoundingClientRect();
    } finally {
      lift.remove();
      old.style.visibility = '';
    }
  }

  async fly(q, from, to) {
    if (!from || !to || reduced() || document.hidden) {
      return;
    }
    const el = document.createElement('div');
    el.className = 'fly threaded-flight';
    el.setAttribute('aria-hidden', 'true');
    const v = CONFIG.colors[q.c];
    const len = FASTENERS[q.type].length * 0.50;
    const threads = Array.from(
      { length: Math.floor(len / 2.5) },
      (_, i) => `<path d="M-5 ${7 + i * 2.5}L5 ${5 + i * 2.5}" stroke="#475560" stroke-width="1"/>`
    ).join('');
    el.innerHTML = `<svg viewBox="0 0 48 64" aria-hidden="true"><defs><linearGradient id="flight-shaft"><stop stop-color="#52616e"/><stop offset=".45" stop-color="#e9eff3"/><stop offset="1" stop-color="#6c7b88"/></linearGradient></defs><g transform="translate(24 16) rotate(-18)"><rect x="-4" y="4" width="8" height="${len}" rx="2" fill="url(#flight-shaft)" stroke="#35434f"/>${threads}<circle cy="2" r="12" fill="${v.dark}"/><circle r="12" fill="${v.fill}" stroke="${v.light}" stroke-width="1.2"/><path d="M-8 -6Q0 -13 8 -6" fill="none" stroke="${v.light}" stroke-width="2"/><text y="1" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="900" fill="#26323e">${v.symbol}</text></g></svg>`;
    const x = from.left + from.width / 2;
    const y = from.top + from.height / 2;
    const dx = to.left + to.width / 2 - x;
    const dy = to.top + to.height / 2 - y;
    el.style.left = x - 24 + 'px';
    el.style.top = y - 16 + 'px';
    document.body.append(el);
    try {
      await animate(340, (t) => {
        const k = ease(t);
        const arc = Math.sin(Math.PI * k) * 36;
        el.style.transform = `translate(${dx * k}px,${dy * k - arc}px) rotate(${t * 330}deg) scale(${1 - 0.48 * t})`;
        el.style.opacity = String(1 - Math.max(0, t - 0.85) * 4);
      });
    } finally {
      el.remove();
    }
  }
}
