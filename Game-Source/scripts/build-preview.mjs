// A deliberately small standalone exporter for this project's fixed module graph.
// The modular files remain the editable source of truth. No external bundler needed.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const order = [
  'src/game/generated-levels.js',
  'src/config.js',
  'src/game/shapes.js',
  'src/game/geometry.js',
  'src/game/contact.js',
  'src/game/rigid-body.js',
  'src/game/model.js',
  'src/game/level-generator.js',
  'src/game/challenges.js',
  'src/game/showcase.js',
  'src/systems/polish.js',
  'src/systems/progression.js',
  'src/systems/i18n.js',
  'src/systems/shift-economy.js',
  'src/systems/save-store.js',
  'src/systems/storage.js',
  'src/systems/save-validation.js',
  'src/systems/audio.js',
  'src/systems/music.js',
  'src/render/art.js',
  'src/render/components.js',
  'src/render/bench.js',
  'src/render/shipments.js',
  'src/render/assembly.js',
  'src/ui/editor.js',
  'src/platform/ad-config.js',
  'src/platform/android-ads.js',
  'src/platform/lifecycle.js',
  'src/platform/network-gate.js',
  'src/ui/controller.js',
];

let bundle = '(()=>{const mods={};\n';
const assets = new Map();

for (const file of await readdir(path.join(root, 'assets/images'))) {
  const name = 'assets/images/' + file;
  assets.set(
    name,
    'data:image/svg+xml;base64,' + (await readFile(path.join(root, name))).toString('base64')
  );
}

for (const [file, mime] of [
  ['precision-loop.ogg', 'audio/ogg'],
  ['precision-loop.mp3', 'audio/mpeg'],
]) {
  const name = 'assets/audio/' + file;
  assets.set(
    name,
    'data:' + mime + ';base64,' + (await readFile(path.join(root, name))).toString('base64')
  );
}

for (const file of order) {
  let code = await readFile(path.join(root, file), 'utf8');
  const names = [];

  code = code
    .replace(/import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/g, (_, list, spec) => {
      const dest = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
      if (!order.slice(0, order.indexOf(file)).includes(dest)) {
        throw Error('Unexpected module dependency: ' + dest);
      }
      const bindings = list
        .split(',')
        .map((item) => item.trim().replace(/\s+as\s+/g, ': '))
        .filter(Boolean)
        .join(', ');
      return `const { ${bindings} } = mods[${JSON.stringify(dest)}];`;
    })
    .replace(/export\s*\{([\s\S]*?)\}\s*;?/g, (_, list) => {
      for (const entry of list.split(',')) {
        const trimmed = entry.trim();
        if (!trimmed) continue;
        const asMatch = /^(\w+)\s+as\s+(\w+)$/.exec(trimmed);
        names.push(asMatch ? `${asMatch[2]}: ${asMatch[1]}` : trimmed);
      }
      return '';
    })
    .replace(/export\s+((?:async\s+)?(?:const|function|class))\s+(\w+)/g, (_, decl, name) => {
      names.push(name);
      return `${decl} ${name}`;
    });

  if (/^\s*(import|export)\s/m.test(code)) {
    throw Error('Unsupported module syntax in ' + file);
  }

  for (const [name, url] of assets) {
    code = code.replaceAll(name, url);
  }

  bundle += `mods[${JSON.stringify(file)}]=(()=>{\n${code}\nreturn { ${names.join(', ')} };})();\n`;
}

bundle += '})();';

let html = (await readFile(path.join(root, 'index.html'), 'utf8'))
  .replace(
    '<link rel="stylesheet" href="styles/main.css">',
    '<style>' + (await readFile(path.join(root, 'styles/main.css'), 'utf8')) + '</style>'
  )
  .replace(
    '<script type="module" src="src/main.js"></script>',
    '<script>' + bundle.replace(/<\/script/gi, '<\\/script') + '</script>'
  );

for (const [name, url] of assets) {
  html = html.replaceAll(name, url);
}

const dest = path.resolve(process.argv[2] || path.join(root, 'bolt-factory-preview.html'));
await writeFile(dest, html);
console.log(dest);
