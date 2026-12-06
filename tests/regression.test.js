import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('Capacitor config uses DARK SystemBars on dark industrial background', () => {
  const cfg = JSON.parse(read('capacitor.config.json'));
  assert.equal(cfg.plugins?.SystemBars?.insetsHandling, 'css');
  assert.equal(cfg.plugins?.SystemBars?.style, 'DARK');
});

test('Android adaptive icons are full-bleed with monochrome layer and dark splash window', () => {
  assert.ok(fs.existsSync(new URL('../android/app/src/main/res/drawable/ic_launcher_monochrome.xml', import.meta.url)));
  const cfgScript = read('scripts/configure-android.mjs');
  assert.match(cfgScript, /<monochrome android:drawable="@drawable\/ic_launcher_monochrome"/);
  assert.doesNotMatch(read('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml'), /inset="16\.7%"/);
  const styles = read('android/app/src/main/res/values/styles.xml');
  assert.match(styles, /#1C232C/);
});

test('index.html defines SVG icon sprite and replaces raw Unicode UI glyphs', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /user-scalable=no/i);
  for (const id of ['bf-gear', 'bf-back', 'bf-pause', 'bf-undo', 'bf-hint', 'bf-slot', 'bf-check', 'bf-diamond', 'bf-play', 'bf-bolt', 'bf-coin', 'bf-share', 'bf-star', 'bf-clock', 'bf-tools', 'bf-help']) {
    assert.ok(html.includes(`id="${id}"`), `Missing SVG symbol ${id}`);
  }
  for (const ch of ['⚙', '‹', 'Ⅱ', '↶', '◇', '＋']) {
    assert.ok(!html.includes(ch), `Unexpected raw glyph ${ch} in index.html`);
  }
});

test('controller handles window blur/focus audio suspend and build-web excludes branding templates', () => {
  const ctrl = read('src/ui/controller.js');
  assert.match(ctrl, /addEventListener\('blur'/);
  assert.match(ctrl, /addEventListener\('focus'/);
  assert.match(ctrl, /#bf-check/);
  const buildScript = read('scripts/build-web.mjs');
  assert.match(buildScript, /assets\/branding/);
});
