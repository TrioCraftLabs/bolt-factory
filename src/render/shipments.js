import { CONFIG } from '../config.js';
import { screwArt } from './art.js';

// Ship the completed color, not the new color that replaced it in the queue.
// At most two overlay cards and 12 small particles are alive per action.
async function celebrateShipments(shipments) {
  if (!shipments.length || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const groups = new Map();
  for (const event of shipments) {
    if (!groups.has(event.index)) {
      groups.set(event.index, []);
    }
    groups.get(event.index).push(event.c);
  }
  await Promise.all(
    [...groups].map(async ([index, colors]) => {
      const target = document.getElementById('box' + index);
      if (!target) {
        return;
      }
      const rect = target.getBoundingClientRect();
      const color = colors.at(-1);
      const v = CONFIG.colors[color];
      const el = document.createElement('div');
      el.className = 'shipment-effect';
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;--ship:${v.fill};--ship-light:${v.light}`;
      const title =
        colors.length > 1 ? colors.length + ' BOXES SHIPPED' : v.name.toUpperCase() + ' SHIPPED';
      el.innerHTML = `<div class="shipment-lid"><span>✓ ${title}</span><div class="shipment-bolts">${screwArt(color).repeat(3)}</div></div>`;
      for (let i = 0; i < 6; i++) {
        const p = document.createElement('i');
        p.className = 'shipment-particle';
        p.style.setProperty('--dx', Math.cos((i * Math.PI) / 3) * 44 + 'px');
        p.style.setProperty('--dy', Math.sin((i * Math.PI) / 3) * 35 + 'px');
        el.append(p);
      }
      document.body.append(el);
      let timer;
      let hidden;
      try {
        await new Promise((resolve) => {
          hidden = () => {
            if (document.hidden) {
              resolve();
            }
          };
          document.addEventListener('visibilitychange', hidden);
          timer = setTimeout(resolve, 560);
        });
      } finally {
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', hidden);
        el.remove();
      }
    })
  );
}

export { celebrateShipments };
