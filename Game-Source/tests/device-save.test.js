import test from 'node:test';
import assert from 'node:assert/strict';
import { SaveStore, SAVE_KEYS } from '../src/systems/save-store.js';
import { normalizeSaveEntries, encodeRun } from '../src/systems/save-validation.js';
import { levels } from '../src/game/model.js';
import { sanitizeProfile, replay, ensureGuest } from '../src/systems/storage.js';
import { defaultDraft } from '../src/game/challenges.js';
import { configureNativeSave } from '../scripts/configure-native-save.mjs';
import { mkdtemp, mkdir, writeFile, readFile, cp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const [P, R, D] = SAVE_KEYS;
const journal = P + '-native-journal';

const entries = (score = 100) => ({
  [P]: JSON.stringify({
    clears: { 0: score },
    best: score,
    lowEffects: true,
    largeText: true,
    highContrast: true,
  }),
  [R]: null,
  [D]: JSON.stringify(defaultDraft()),
});

const packed = (revision, e) =>
  JSON.stringify({ format: 'bolt-factory-device-save', version: 1, revision, entries: e });

function mock({ local = {}, remote = '', sameDevice = false, fail = false } = {}) {
  const m = new Map(Object.entries(local));
  const writes = [];
  let snapshot = remote;
  const plugin = {
    async loadSave() {
      if (fail) {
        throw Error('read failed');
      }
      return { snapshot, sameDevice, deviceScoped: true };
    },
    async writeSave({ snapshot: s }) {
      writes.push(s);
      snapshot = s;
      return { deviceScoped: true };
    },
  };
  const env = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: { BoltSave: plugin },
    },
    localStorage: {
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
    },
  };
  return { m, writes, plugin, env, store: new SaveStore(env), snapshot: () => snapshot };
}

const best = (s) => JSON.parse(s.getItem(P)).best;

test('migrate legacy WebView progress to Android storage; no online account or retired preferences', async () => {
  const m = mock({ local: entries(450) });
  await m.store.initialize(normalizeSaveEntries);
  await m.store.flush();
  assert.equal(best(m.store), 450);
  const p = JSON.parse(m.store.getItem(P));
  assert.equal(p.highContrast, true);
  assert.ok(!('lowEffects' in p) && !('largeText' in p));
  assert.ok(!('guest' in p));
  assert.ok(!('deviceId' in JSON.parse(m.snapshot())));
  assert.equal(m.store.scoped, true);
});

test('replacement device uses portable Android restore, not stale local journal', async () => {
  const m = mock({
    remote: packed(12, entries(800)),
    sameDevice: false,
    local: { ...entries(200), [journal]: packed(99, entries(200)) },
  });
  await m.store.initialize(normalizeSaveEntries);
  await m.store.flush();
  assert.equal(best(m.store), 800);
  assert.equal(JSON.parse(m.snapshot()).revision, 12);
});

test('same-device journal recovers latest uncommitted save; older journal cannot roll back', async () => {
  for (const rev of [3, 20]) {
    const m = mock({
      remote: packed(10, entries(100)),
      sameDevice: true,
      local: { ...entries(800), [journal]: packed(rev, entries(800)) },
    });
    await m.store.initialize(normalizeSaveEntries);
    await m.store.flush();
    assert.equal(best(m.store), rev > 10 ? 800 : 100);
  }
});

test('active order and draft survive native snapshot and automatic system restore', async () => {
  const p = sanitizeProfile({ clears: { 0: 500 } });
  const level = levels[1];
  const actions = level.witness.slice(0, 1);
  const run = { level, actions, state: replay(level, actions), undos: 2, hints: 3 };
  const draft = defaultDraft();
  const b = { profile: p, run: encodeRun(run), draft };
  const m = mock({
    remote: packed(1, {
      [P]: JSON.stringify(b.profile),
      [R]: JSON.stringify(b.run),
      [D]: JSON.stringify(b.draft),
    }),
  });
  await m.store.initialize(normalizeSaveEntries);
  await m.store.flush();
  assert.deepEqual(JSON.parse(m.store.getItem(R)).actions, actions);
  assert.deepEqual(JSON.parse(m.store.getItem(D)), draft);
  assert.deepEqual(JSON.parse(m.store.getItem(R)), JSON.parse(JSON.stringify(b.run)));
});

test('writes are serialized and grouped; failed native write is retried without losing local journal', async () => {
  const m = mock();
  await m.store.initialize(normalizeSaveEntries);
  await m.store.flush();
  let unblock;
  const real = m.plugin.writeSave;
  let first = true;
  m.plugin.writeSave = async (v) => {
    if (first) {
      first = false;
      await new Promise((r) => (unblock = r));
    }
    return real(v);
  };
  m.store.setItem(P, JSON.stringify({ best: 600, clears: { 0: 600 } }));
  const write = m.store.flush();
  m.store.setItem(P, JSON.stringify({ best: 700, clears: { 0: 700 } }));
  m.store.setItem(D, JSON.stringify(defaultDraft()));
  unblock();
  assert.equal(await write, true);
  assert.equal(JSON.parse(JSON.parse(m.snapshot()).entries[P]).best, 700);
  m.plugin.writeSave = async () => {
    throw Error('disk');
  };
  m.store.setItem(P, JSON.stringify({ best: 900, clears: { 0: 900 } }));
  assert.equal(await m.store.flush(), false);
  assert.equal(best(m.store), 900);
  assert.equal(m.store.pending, true);
  m.plugin.writeSave = real;
  assert.equal(await m.store.flush(), true);
  assert.equal(JSON.parse(JSON.parse(m.snapshot()).entries[P]).best, 900);
});

test('native read failure never overwrites unknown backup; browser fallback still saves locally', async () => {
  const m = mock({ fail: true, local: entries(600) });
  assert.equal(await m.store.initialize(normalizeSaveEntries), false);
  m.store.setItem(P, JSON.stringify({ best: 900 }));
  assert.equal(best(m.store), 900);
  assert.equal(m.writes.length, 0);
  assert.equal(await m.store.flush(), false);
  assert.equal(JSON.parse(m.m.get(P)).best, 900);
});

test('browser play creates no native request; corrupt native snapshot is preserved instead of overwritten', async () => {
  const m = mock({ remote: '{bad', local: entries(200) });
  assert.equal(await m.store.initialize(normalizeSaveEntries), false);
  assert.equal(best(m.store), 200);
  assert.equal(m.writes.length, 0);
  const b = mock();
  delete b.env.Capacitor;
  assert.equal(await b.store.initialize(normalizeSaveEntries), false);
  b.store.setItem(P, 'browser');
  assert.equal(b.store.getItem(P), 'browser');
  assert.equal(b.writes.length, 0);
});

test('native generator is idempotent and backup rules contain only portable snapshot', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'bolt-native-'));
  try {
    await cp(new URL('../native', import.meta.url), path.join(root, 'native'), {
      recursive: true,
    });
    await writeFile(
      path.join(root, 'capacitor.config.json'),
      JSON.stringify({ appId: 'com.boltfactory.game' })
    );
    const base = path.join(root, 'android/app/src/main');
    const java = path.join(base, 'java/com/boltfactory/game');
    await mkdir(java, { recursive: true });
    await writeFile(
      path.join(java, 'MainActivity.java'),
      'package com.boltfactory.game;\nimport com.getcapacitor.BridgeActivity;\npublic class MainActivity extends BridgeActivity {}'
    );
    await writeFile(
      path.join(base, 'AndroidManifest.xml'),
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:allowBackup="false"><activity /></application></manifest>'
    );
    await configureNativeSave(root);
    await configureNativeSave(root);
    const a = await readFile(path.join(java, 'MainActivity.java'), 'utf8');
    const xml = await readFile(path.join(base, 'AndroidManifest.xml'), 'utf8');
    assert.equal(a.match(/registerPlugin\(BoltSavePlugin.class\)/g).length, 1);
    assert.ok(a.indexOf('registerPlugin') < a.indexOf('super.onCreate'));
    assert.equal(xml.match(/android:allowBackup=/g).length, 1);
    assert.match(xml, /android:allowBackup="true"/);
    for (const f of ['bolt_backup_rules.xml', 'bolt_data_extraction_rules.xml']) {
      const s = await readFile(path.join(base, 'res/xml', f), 'utf8');
      assert.match(s, /bolt_factory_backup.xml/);
      assert.doesNotMatch(s, /bolt_factory_device|WebView|\broot\b/);
    }
    assert.match(
      await readFile(path.join(java, 'BoltSavePlugin.java'), 'utf8'),
      /Settings.Secure.ANDROID_ID/
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('guest ID follows automatically restored snapshot and never uses raw Android ID', async () => {
  const e = entries(500);
  const p = ensureGuest(JSON.parse(e[P]));
  e[P] = JSON.stringify(p);
  const m = mock({ remote: packed(12, e), sameDevice: false });
  await m.store.initialize(normalizeSaveEntries);
  await m.store.flush();
  assert.equal(JSON.parse(m.store.getItem(P)).guestId, p.guestId);
  assert.equal(ensureGuest(sanitizeProfile(JSON.parse(m.store.getItem(P)))).guestId, p.guestId);
});
