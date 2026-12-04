import { isAndroid } from './android-ads.js';

export function wireAndroid({ onActive, onBack }, env = globalThis) {
  if (!isAndroid(env)) {
    return;
  }
  const app = env.Capacitor?.Plugins?.App;
  if (!app) {
    return;
  }
  for (const [name, fn] of [
    ['appStateChange', (v) => onActive(v.isActive === true)],
    ['backButton', () => onBack()],
  ]) {
    try {
      Promise.resolve(app.addListener(name, fn)).catch(() => {});
    } catch {}
  }
}

export function exitAndroid(env = globalThis) {
  if (isAndroid(env)) {
    try {
      Promise.resolve(env.Capacitor?.Plugins?.App?.exitApp()).catch(() => {});
    } catch {}
  }
}
