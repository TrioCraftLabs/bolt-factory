import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetworkGate } from '../src/platform/network-gate.js';

function mockEnv({ onLine = true, fetchImpl } = {}) {
  return {
    navigator: { onLine },
    fetch: fetchImpl,
    AbortController,
    setTimeout,
    clearTimeout,
    window: { addEventListener() {} },
    document: { hidden: false, addEventListener() {} },
  };
}

test('network gate enforces internet access on startup and reconnect', async () => {
  let allow = false;
  let off = 0;
  let on = 0;
  const env = mockEnv({
    onLine: false,
    fetchImpl: async () => {
      if (!allow) throw new Error('OFFLINE');
      return { type: 'opaque' };
    },
  });

  const gate = createNetworkGate({
    env,
    timeoutMs: 200,
    onOffline: () => off++,
    onOnline: () => on++,
  });

  let ready = false;
  const p = gate.ensureReady().then(() => {
    ready = true;
  });
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(gate.blocked, true);
  assert.equal(ready, false);
  assert.equal(off, 1);

  env.navigator.onLine = true;
  assert.equal(await gate.check(), false);
  assert.equal(gate.blocked, true);

  allow = true;
  assert.equal(await gate.check(), true);
  await p;
  assert.equal(ready, true);
  assert.equal(gate.blocked, false);
  assert.equal(on, 1);
});
