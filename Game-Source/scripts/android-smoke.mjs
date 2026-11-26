// Runs ONLY on an installed debug Android build with WebView debugging enabled.
// Real Android lifecycle and touch input via ADB/CDP; no native callback mocks.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = 'com.boltfactory.game';
const out = 'qa-output';
mkdirSync(out, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', timeout: 20000 }).trim();
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function wait(fn, label, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) {
        return v;
      }
    } catch {}
    await delay(400);
  }
  throw Error('Timed out: ' + label);
}

if (adb('shell', 'getprop', 'ro.kernel.qemu') !== '1') {
  throw Error('This destructive fresh-install test must run only on a disposable Android emulator.');
}

let ws;
let sequence = 0;
const pending = new Map();
const errors = [];
const checks = [];

async function connect() {
  const endpoint = await wait(async () => {
    const pid = adb('shell', 'pidof', app).split(/\s+/)[0];
    if (!pid) {
      return false;
    }
    adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid);
    const r = await fetch('http://127.0.0.1:9222/json/list', {
      signal: AbortSignal.timeout(1500),
    });
    const pages = await r.json();
    return pages.find((p) => p.type === 'page' && p.webSocketDebuggerUrl)?.webSocketDebuggerUrl;
  }, 'debug WebView');

  ws = new WebSocket(endpoint);
  await new Promise((res, rej) => {
    const timer = setTimeout(() => rej(Error('WebSocket timeout')), 5000);
    ws.addEventListener(
      'open',
      () => {
        clearTimeout(timer);
        res();
      },
      { once: true }
    );
    ws.addEventListener(
      'error',
      () => {
        clearTimeout(timer);
        rej(Error('WebSocket connection failed'));
      },
      { once: true }
    );
  });

  ws.addEventListener('message', (e) => {
    const v = JSON.parse(e.data);
    if (v.method === 'Runtime.exceptionThrown') {
      errors.push(
        v.params.exceptionDetails.text + ' ' + (v.params.exceptionDetails.exception?.description || '')
      );
    }
    if (v.id && pending.has(v.id)) {
      const p = pending.get(v.id);
      pending.delete(v.id);
      clearTimeout(p.timer);
      if (v.error) {
        p.reject(Error(v.error.message));
      } else {
        p.resolve(v.result);
      }
    }
  });

  await cdp('Runtime.enable');
}

function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error('CDP timeout: ' + method));
    }, 8000);
    pending.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const r = await cdp('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails) {
    throw Error(r.exceptionDetails.text);
  }
  return r.result.value;
}

async function until(expression, label) {
  return wait(() => evaluate(expression), label);
}

async function screenshot(name) {
  writeFileSync(
    `${out}/${name}.png`,
    execFileSync('adb', ['exec-out', 'screencap', '-p'], {
      timeout: 20000,
      maxBuffer: 20 * 1024 * 1024,
    })
  );
}

async function tap(selector) {
  const coords = await evaluate(
    `(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing selector');el.scrollIntoView({block:'center'});const b=el.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};})()`
  );
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [coords] });
  await delay(80);
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const pass = (name) => {
  checks.push(name);
  console.log('PASS', name);
};

try {
  adb('install', '-r', 'android/app/build/outputs/apk/debug/app-debug.apk');
  adb('shell', 'pm', 'clear', app);
  adb('logcat', '-c');

  // Airplane mode and disabled radios; assert the actual WebView offline state.
  adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable');
  adb('shell', 'svc', 'wifi', 'disable');
  adb('shell', 'svc', 'data', 'disable');
  adb('shell', 'am', 'start', '-n', app + '/.MainActivity');
  await connect();

  await until(
    "document.querySelector('#menu.active')&&!document.querySelector('#app').inert",
    'menu'
  );
  assert.equal(await evaluate('Capacitor.getPlatform()'), 'android');
  await until('navigator.onLine===false', 'offline network state');
  assert.equal(await evaluate('typeof Capacitor.Plugins.BoltSave?.loadSave'), 'function');
  await until('Capacitor.Plugins.BoltSave.loadSave().then(v=>!!v.snapshot)', 'initial native save');
  pass('Native launch offline and native save bridge');
  await screenshot('01-menu');

  await tap('#profileBtn');
  await until("!!document.querySelector('#profile.active')", 'guest profile');
  const guest = await evaluate("document.getElementById('guestId').textContent");
  assert.match(guest, /^BF-[0-9A-F]{32}$/);
  await screenshot('05-guest-profile');

  await tap('#profile [data-home]');
  await until("!!document.querySelector('#menu.active')", 'back to menu');

  await tap('#playBtn');
  await until("!!document.querySelector('#game.active .screw.exposed')", 'first order');
  const before = await evaluate("Number(document.getElementById('boltsLeft').textContent)");
  assert.equal(before, 6);

  await tap('#board .screw.exposed');
  await until(
    `Number(document.getElementById('boltsLeft').textContent)===${before - 1}&&!document.getElementById('boardWrap').hasAttribute('aria-busy')`,
    'screw removal'
  );
  pass('Touch removal on first order');
  await screenshot('02-gameplay');

  adb('shell', 'input', 'keyevent', '4');
  await until("document.querySelector('#dialogTitle')?.textContent==='Paused'", 'Android back pause');
  pass('Native back button pauses');
  await screenshot('03-paused');

  await until(
    "Capacitor.Plugins.BoltSave.loadSave().then(v=>v.sameDevice && JSON.parse(JSON.parse(v.snapshot).entries['bolt-factory-prototype-v1-run']).actions.length===1)",
    'native saved move'
  );
  await evaluate('localStorage.clear(); true');
  pass('Native snapshot contains move; WebView storage cleared');

  ws.close();
  adb('shell', 'am', 'force-stop', app);
  adb('shell', 'am', 'start', '-n', app + '/.MainActivity');
  await connect();

  await until(
    "document.querySelector('#menu.active')&&!document.querySelector('#app').inert",
    'relaunch'
  );
  assert.match(await evaluate("document.getElementById('playBtn').textContent"), /Continue level 1/);
  await tap('#profileBtn');
  await until("!!document.querySelector('#profile.active')", 'restored profile');
  assert.equal(await evaluate("document.getElementById('guestId').textContent"), guest);
  pass('Guest ID restored after WebView clearing');

  await tap('#profile [data-home]');
  await until("!!document.querySelector('#menu.active')", 'restored menu');
  await tap('#playBtn');
  await until(
    "document.querySelector('#game.active')&&Number(document.getElementById('boltsLeft').textContent)===5",
    'persisted order'
  );
  pass('Force-stop and saved order recovery');
  await screenshot('04-restored');

  assert.deepEqual(errors, []);
  pass('No uncaught JavaScript exceptions observed');
  writeFileSync(`${out}/emulator-result.json`, JSON.stringify({ passed: true, checks, errors }, null, 2));
} catch (e) {
  writeFileSync(
    `${out}/emulator-result.json`,
    JSON.stringify({ passed: false, checks, errors, error: String(e) }, null, 2)
  );
  try {
    await screenshot('failure');
  } catch {}
  throw e;
} finally {
  ws?.close();
  try {
    writeFileSync(`${out}/logcat.txt`, adb('logcat', '-d', '-t', '1500'));
  } catch {}
  try {
    adb('forward', '--remove', 'tcp:9222');
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'disable');
    adb('shell', 'svc', 'wifi', 'enable');
    adb('shell', 'svc', 'data', 'enable');
  } catch {}
}
