import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('www/', root);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const entry of ['src', 'styles', 'assets', 'index.html', 'privacy.html']) {
  await cp(new URL(entry, root), new URL(entry, out), {
    recursive: true,
    filter: (src) => {
      const normalized = src.replace(/\\/g, '/');
      if (normalized.includes('/assets/branding')) return false;
      if (normalized.endsWith('play-store-icon-512.png')) return false;
      if (normalized.endsWith('.txt')) return false;
      return true;
    },
  });
}

console.log('Offline web build ready: www/');
