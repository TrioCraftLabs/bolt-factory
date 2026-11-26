import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CONFIG } from '../src/config.js';
import {
  sanitizeProfile,
  ensureGuest,
  validGuestId,
  decodeRun,
  replay,
} from '../src/systems/storage.js';
import { normalizeSaveEntries, encodeRun } from '../src/systems/save-validation.js';
import { levels } from '../src/game/model.js';
import { defaultDraft } from '../src/game/challenges.js';

const key = CONFIG.storage;
const profile = () =>
  sanitizeProfile({
    clears: { 0: 500 },
    ratings: { 0: 3 },
    highContrast: true,
    largeText: true,
    lowEffects: true,
  });

test('automatically create valid guest ID once and preserve legacy progress', () => {
  const p = ensureGuest(profile());
  assert.ok(validGuestId(p.guestId));
  assert.equal(p.best, 500);
  assert.equal(p.unlocked, 2);
  assert.equal(ensureGuest(sanitizeProfile(JSON.parse(JSON.stringify(p)))).guestId, p.guestId);
  assert.notEqual(ensureGuest(profile()).guestId, p.guestId);
});

test('invalid guest identifiers are discarded and replaced', () => {
  const p = sanitizeProfile({ guestId: '<script>', clears: { 0: 500 } });
  assert.equal(p.guestId, undefined);
  assert.ok(validGuestId(ensureGuest(p).guestId));
});

test('removed settings discarded; high contrast retained', () => {
  const p = profile();
  assert.equal(p.highContrast, true);
  assert.ok(!('largeText' in p) && !('lowEffects' in p));
});

test('native normalization retains guest profile, moves, and draft; rejects invalid active order', () => {
  const p = ensureGuest(profile());
  const level = levels[1];
  const actions = level.witness.slice(0, 1);
  const r = { level, actions, state: replay(level, actions), undos: 2, hints: 3 };
  const d = defaultDraft();
  const entries = {
    [key]: JSON.stringify(p),
    [key + '-run']: JSON.stringify(encodeRun(r)),
    [key + '-editor']: JSON.stringify(d),
  };
  const out = normalizeSaveEntries(entries);
  assert.equal(JSON.parse(out[key]).guestId, p.guestId);
  assert.deepEqual(decodeRun(p, JSON.parse(out[key + '-run'])).state, r.state);
  assert.deepEqual(JSON.parse(out[key + '-editor']), d);
  entries[key + '-run'] = JSON.stringify({ ...encodeRun(r), actions: [999] });
  assert.throws(() => normalizeSaveEntries(entries));
});

test('manual file backup UI and Android picker methods removed', async () => {
  const ui = await readFile(new URL('../src/ui/controller.js', import.meta.url), 'utf8');
  const java = await readFile(
    new URL('../native/android/java/BoltSavePlugin.java', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(ui, /backupDialog|exportFile|importFile|Save backup & restore/);
  assert.doesNotMatch(
    java,
    /exportFile|importFile|ACTION_CREATE_DOCUMENT|ACTION_OPEN_DOCUMENT/
  );
});
