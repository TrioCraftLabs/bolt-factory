import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('www/', root);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const entry of ['src', 'styles', 'assets', 'index.html', 'privacy.html']) {
  await cp(new URL(entry, root), new URL(entry, out), { recursive: true });
}

console.log('Offline web build ready: www/');
