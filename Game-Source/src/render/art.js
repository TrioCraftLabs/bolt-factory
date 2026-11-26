import { CONFIG } from '../config.js';

const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs = {}, parent) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  if (parent) {
    parent.append(el);
  }
  return el;
}

function label(parent, x, y, text, attrs = {}) {
  const el = svg(
    'text',
    { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...attrs },
    parent
  );
  el.textContent = text;
  return el;
}

function screwArt(c, mini = false) {
  const v = CONFIG.colors[c];
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="15.5" fill="${v.dark}"/><circle cx="20" cy="19" r="15" fill="${v.fill}" stroke="${v.dark}" stroke-width="1.6"/><path d="M8 15a12 12 0 0 1 21-4" stroke="${v.light}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/><circle cx="20" cy="19" r="7.8" fill="${v.dark}" opacity=".28"/><text x="20" y="19.5" font-size="15" font-weight="900" text-anchor="middle" dominant-baseline="central" fill="#233a3a">${v.symbol}</text></svg>`;
}

function machineSVG(i) {
  const files = [
    'assets/images/machine-compressor.svg',
    'assets/images/machine-robot.svg',
    'assets/images/machine-turbine.svg',
  ];
  return `<img class="machine-art" src="${files[i]}" alt="" width="80" height="80">`;
}

export { svg, label, screwArt, machineSVG };
