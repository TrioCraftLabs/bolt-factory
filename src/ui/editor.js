import { gameStorage } from '../systems/save-store.js';
import { CONFIG } from '../config.js';
import { EDITOR_SHAPES, defaultDraft, cleanDraft, validateDraft } from '../game/challenges.js';
import { outline } from '../game/shapes.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const fields = ['editorX', 'editorY', 'editorWidth', 'editorHeight', 'editorAngle', 'editorShape'];
const key = CONFIG.storage + '-editor';

function loadDraft() {
  try {
    return cleanDraft(JSON.parse(gameStorage.getItem(key))) || defaultDraft();
  } catch {
    return defaultDraft();
  }
}

export class LevelEditor {
  constructor(play) {
    this.play = play;
    this.draft = loadDraft();
    this.selected = 0;
    this.drag = null;
    this.board = $('editorBoard');
    $('editorShape').replaceChildren(...EDITOR_SHAPES.map((s) => new Option(s, s)));
    $('editorColor').replaceChildren(...CONFIG.colors.map((c, i) => new Option(c.name, i)));
    for (const id of fields) {
      $(id).addEventListener('change', () => this.update());
    }
    $('editorColor').onchange = () => {
      this.draft.queue[this.selected] = Number($('editorColor').value);
      this.changed();
    };
    $('editorPressure').onchange = () => {
      this.draft.pressure = Number($('editorPressure').value);
      this.changed();
    };
    $('editorChain').onchange = () => {
      this.draft.chain = $('editorChain').checked;
      this.changed();
    };
    $('editorPlate').onchange = () => {
      this.selected = Number($('editorPlate').value);
      this.refresh();
    };
    $('editorAdd').onclick = () => {
      if (this.draft.plates.length >= 10) {
        return;
      }
      this.draft.plates.push([180, 166, 160, 60, 0, 'flange']);
      this.draft.queue.push(this.draft.queue.length % 5);
      this.selected = this.draft.plates.length - 1;
      this.changed();
    };
    $('editorRemove').onclick = () => {
      if (this.draft.plates.length <= 2) {
        return;
      }
      this.draft.plates.splice(this.selected, 1);
      this.draft.queue.splice(this.selected, 1);
      this.selected = Math.min(this.selected, this.draft.plates.length - 1);
      this.changed();
    };
    $('editorSave').onclick = () => {
      try {
        gameStorage.setItem(key, JSON.stringify(this.draft));
        this.status('Draft saved on this device.');
      } catch {
        this.status('Storage unavailable. Draft kept in this session.', true);
      }
    };
    $('editorReset').onclick = () => {
      this.draft = defaultDraft();
      this.selected = 0;
      this.changed();
    };
    $('editorValidate').onclick = () => this.validate(false);
    $('editorPlay').onclick = () => this.validate(true);

    this.board.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('[data-plate]');
      if (!g) {
        return;
      }
      this.selected = Number(g.dataset.plate);
      const pt = this.point(e);
      const p = this.draft.plates[this.selected];
      this.drag = { id: e.pointerId, dx: pt.x - p[0], dy: pt.y - p[1] };
      this.board.setPointerCapture(e.pointerId);
      this.refresh();
      e.preventDefault();
    });

    this.board.addEventListener('pointermove', (e) => {
      if (this.drag?.id !== e.pointerId) {
        return;
      }
      const pt = this.point(e);
      const p = this.draft.plates[this.selected];
      p[0] = Math.max(8, Math.min(352, Math.round(pt.x - this.drag.dx)));
      p[1] = Math.max(8, Math.min(324, Math.round(pt.y - this.drag.dy)));
      this.changed();
    });

    for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.board.addEventListener(evt, () => (this.drag = null));
    }
  }

  point(e) {
    const p = this.board.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    return p.matrixTransform(this.board.getScreenCTM().inverse());
  }

  status(text, bad = false) {
    $('editorStatus').textContent = text;
    $('editorStatus').classList.toggle('bad', bad);
  }

  changed() {
    this.status('Draft changed. Validate before play.');
    this.refresh();
  }

  update() {
    const p = this.draft.plates[this.selected];
    for (let i = 0; i < 5; i++) {
      const el = $(fields[i]);
      const n = Number(el.value);
      p[i] = Math.round(Math.max(Number(el.min), Math.min(Number(el.max), Number.isFinite(n) ? n : p[i])));
    }
    p[5] = $('editorShape').value;
    this.changed();
  }

  refresh() {
    const p = this.draft.plates[this.selected];
    $('editorPlate').replaceChildren(
      ...this.draft.plates.map(
        (_, i) =>
          new Option(
            `Plate ${i + 1}${i === 0 ? ' · bottom' : i === this.draft.plates.length - 1 ? ' · top' : ''}`,
            i
          )
      )
    );
    $('editorPlate').value = this.selected;
    fields.forEach((id, i) => ($(id).value = p[i]));
    $('editorColor').value = this.draft.queue[this.selected];
    $('editorPressure').value = this.draft.pressure;
    $('editorChain').checked = this.draft.chain;
    $('editorAdd').disabled = this.draft.plates.length >= 10;
    $('editorRemove').disabled = this.draft.plates.length <= 2;
    $('editorCount').textContent = `${this.draft.plates.length} plates · ${this.draft.plates.length * 3} bolts`;
    this.draw();
  }

  draw() {
    const b = this.board;
    b.replaceChildren();
    const add = (tag, a, parent = b) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(a)) {
        e.setAttribute(k, v);
      }
      parent.append(e);
      return e;
    };
    add('rect', {
      x: 8,
      y: 8,
      width: 344,
      height: 316,
      rx: 8,
      fill: '#1c2832',
      stroke: '#5a6976',
      'stroke-dasharray': '5 5',
    });
    for (let x = 20; x < 360; x += 20) {
      for (let y = 20; y < 332; y += 20) {
        add('circle', { cx: x, cy: y, r: 0.9, fill: '#52616c' });
      }
    }
    this.draft.plates.forEach(([x, y, w, h, a, shape], i) => {
      const g = add(
        'g',
        { 'data-plate': i, transform: `translate(${x} ${y}) rotate(${a})`, style: 'cursor:grab' }
      );
      const pts = outline(shape, w, h) || [
        [-w / 2, -h / 2],
        [w / 2, -h / 2],
        [w / 2, h / 2],
        [-w / 2, h / 2],
      ];
      add(
        'polygon',
        {
          points: pts.map((q) => q.join(',')).join(' '),
          fill: CONFIG.plates[i % CONFIG.plates.length],
          stroke: i === this.selected ? '#ffe1a0' : '#293642',
          'stroke-width': i === this.selected ? 3 : 1.5,
          'fill-opacity': 0.83,
        },
        g
      );
      for (const k of [-1, 0, 1]) {
        add('circle', { cx: k * w * 0.35, cy: 0, r: 9, fill: '#1a232e', stroke: '#e1eaf2', 'stroke-width': 1.3 }, g);
      }
      const t = add(
        'text',
        { x: 0, y: -13, 'text-anchor': 'middle', fill: '#15202a', 'font-size': 11, 'font-weight': 900 },
        g
      );
      t.textContent = 'P' + (i + 1);
    });
  }

  validate(play) {
    try {
      const d = cleanDraft(this.draft);
      const { level, solution } = validateDraft(d);
      this.status(`Validated · ${solution.length} legal removals · no boosters required.`);
      if (play) {
        this.play(level, d);
      }
    } catch (e) {
      this.status(e.message, true);
    }
  }
}
