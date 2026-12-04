// Enforces an active internet connection on startup and throughout gameplay.
export function createNetworkGate({
  appName = 'Game',
  theme = {},
  onOffline = () => {},
  onOnline = () => {},
  canRestoreApp = () => true,
  isBusy = () => false,
  probeUrls = [
    'https://clients3.google.com/generate_204',
    'https://connectivitycheck.gstatic.com/generate_204',
  ],
  timeoutMs = 5000,
  env = globalThis,
} = {}) {
  const palette = {
    backdrop: 'rgba(18, 24, 32, 0.90)',
    card: '#232b36',
    border: '#3e4c5e',
    text: '#f3f6fa',
    muted: '#aeb9c7',
    accent: '#efbc65',
    accentText: '#1c232c',
    dangerBg: 'rgba(248, 113, 113, 0.14)',
    dangerBorder: 'rgba(248, 113, 113, 0.36)',
    dangerText: '#fca5a5',
    ...theme,
  };

  let blocked = false;
  let started = false;
  let lastVerifiedAt = 0;
  let checkingPromise = null;
  let overlay = null;
  let statusEl = null;
  let retryBtn = null;
  let waitResolvers = [];

  function resolveWaiters() {
    const list = waitResolvers;
    waitResolvers = [];
    for (const resolve of list) resolve(true);
  }

  function setAppLocked(locked) {
    const app = env.document?.getElementById?.('app');
    if (!app) return;
    if (locked) {
      app.inert = true;
    } else if (canRestoreApp()) {
      app.inert = false;
    }
  }

  function ensureStyles() {
    const doc = env.document;
    if (!doc?.head || doc.getElementById('network-gate-style')) return;
    const style = doc.createElement('style');
    style.id = 'network-gate-style';
    style.textContent = `
      .net-gate-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483000;
        display: none;
        align-items: center;
        justify-content: center;
        padding: max(20px, env(safe-area-inset-top, 0px)) 20px max(20px, env(safe-area-inset-bottom, 0px));
        background: ${palette.backdrop};
        backdrop-filter: blur(10px);
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .net-gate-overlay.visible {
        display: flex;
      }
      .net-gate-card {
        width: min(100%, 360px);
        background: ${palette.card};
        color: ${palette.text};
        border: 1px solid ${palette.border};
        border-radius: 22px;
        padding: 24px 20px;
        text-align: center;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
      }
      .net-gate-icon {
        width: 56px;
        height: 56px;
        margin: 0 auto 14px;
        border-radius: 16px;
        display: grid;
        place-items: center;
        background: ${palette.dangerBg};
        border: 1px solid ${palette.dangerBorder};
        color: ${palette.dangerText};
      }
      .net-gate-card h2 {
        margin: 0 0 8px;
        font-size: 22px;
        line-height: 1.2;
        color: ${palette.text};
      }
      .net-gate-msg {
        margin: 0 0 14px;
        font-size: 14px;
        line-height: 1.5;
        color: ${palette.muted};
      }
      .net-gate-status {
        margin: 0 0 16px;
        padding: 9px 12px;
        border-radius: 12px;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.35;
        background: ${palette.dangerBg};
        border: 1px solid ${palette.dangerBorder};
        color: ${palette.dangerText};
      }
      .net-gate-btn {
        width: 100%;
        min-height: 48px;
        border: 0;
        border-radius: 14px;
        background: ${palette.accent};
        color: ${palette.accentText};
        font-size: 15px;
        font-weight: 800;
        cursor: pointer;
        transition: opacity 0.15s ease, transform 0.12s ease;
      }
      .net-gate-btn:active {
        transform: scale(0.98);
      }
      .net-gate-btn:disabled {
        opacity: 0.65;
        cursor: wait;
      }
    `;
    doc.head.appendChild(style);
  }

  function ensureOverlay() {
    const doc = env.document;
    if (!doc?.body) return null;
    if (overlay) return overlay;
    ensureStyles();
    overlay = doc.createElement('div');
    overlay.id = 'networkGateOverlay';
    overlay.className = 'net-gate-overlay';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'netGateTitle');
    overlay.setAttribute('aria-describedby', 'netGateMessage');
    overlay.innerHTML = `
      <div class="net-gate-card">
        <div class="net-gate-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 8.82a15 15 0 0 1 11.72-3.64"/>
            <path d="M5 12.86a10 10 0 0 1 6.46-2.55"/>
            <path d="M8.5 16.43a5 5 0 0 1 7 0"/>
            <circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none"/>
            <path d="M3 3l18 18"/>
          </svg>
        </div>
        <h2 id="netGateTitle">No Internet Connection</h2>
        <p class="net-gate-msg" id="netGateMessage">Network Error: An active internet connection is required to open and play ${appName}. Please turn on Wi-Fi or mobile data and try again.</p>
        <p class="net-gate-status" id="netGateStatus" role="status" aria-live="polite"></p>
        <button class="net-gate-btn" id="netGateRetry" type="button">Retry Connection</button>
      </div>
    `;
    doc.body.appendChild(overlay);
    statusEl = overlay.querySelector('#netGateStatus');
    retryBtn = overlay.querySelector('#netGateRetry');
    retryBtn.addEventListener('click', () => {
      void check({ manual: true });
    });
    return overlay;
  }

  function showPopup(reason) {
    blocked = true;
    setAppLocked(true);
    onOffline(reason);
    const el = ensureOverlay();
    if (el) {
      if (statusEl) {
        statusEl.textContent = reason || 'Error: Unable to reach the network.';
      }
      el.classList.add('visible');
      retryBtn?.focus?.({ preventScroll: true });
    }
  }

  function hidePopup() {
    const wasBlocked = blocked;
    blocked = false;
    lastVerifiedAt = env.Date?.now?.() ?? Date.now();
    setAppLocked(false);
    if (overlay) {
      overlay.classList.remove('visible');
    }
    if (wasBlocked) {
      onOnline();
    }
    resolveWaiters();
  }

  async function verify() {
    if (env.navigator?.onLine === false) {
      return { ok: false, reason: 'Network Error: Device is offline. Enable Wi-Fi or mobile data.' };
    }
    if (typeof env.fetch !== 'function') {
      return { ok: true };
    }
    const controller = typeof env.AbortController === 'function' ? new env.AbortController() : null;
    const timer = controller ? env.setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const bust = Date.now();
      const probes = probeUrls.map((url) =>
        env.fetch(`${url}${url.includes('?') ? '&' : '?'}_=${bust}`, {
          method: 'GET',
          mode: 'no-cors',
          cache: 'no-store',
          ...(controller ? { signal: controller.signal } : {}),
        })
      );
      await Promise.any(probes);
      if (env.navigator?.onLine === false) {
        return { ok: false, reason: 'Network Error: Connection lost.' };
      }
      return { ok: true };
    } catch {
      return {
        ok: false,
        reason: 'Network Error: No internet access detected. Check your connection and retry.',
      };
    } finally {
      if (timer !== null) env.clearTimeout(timer);
    }
  }

  async function check({ manual = false, maxAgeMs = 0 } = {}) {
    if (
      !manual &&
      !blocked &&
      maxAgeMs > 0 &&
      env.navigator?.onLine !== false &&
      lastVerifiedAt > 0 &&
      (env.Date?.now?.() ?? Date.now()) - lastVerifiedAt < maxAgeMs
    ) {
      return true;
    }
    if (checkingPromise) return checkingPromise;
    checkingPromise = (async () => {
      if (manual && retryBtn) {
        retryBtn.disabled = true;
        retryBtn.textContent = 'Checking...';
      }
      if (manual && statusEl) {
        statusEl.textContent = 'Checking internet connection...';
      }
      const result = await verify();
      if (manual && retryBtn) {
        retryBtn.disabled = false;
        retryBtn.textContent = 'Retry Connection';
      }
      if (result.ok) {
        hidePopup();
        return true;
      }
      showPopup(result.reason);
      return false;
    })();
    try {
      return await checkingPromise;
    } finally {
      checkingPromise = null;
    }
  }

  function handleOfflineEvent() {
    showPopup('Network Error: Internet connection lost. Turn on Wi-Fi or mobile data to continue.');
  }

  function handleOnlineEvent() {
    if (blocked) void check({ manual: false });
  }

  function handleForeground() {
    if (env.document?.hidden) return;
    if (blocked || env.navigator?.onLine === false) {
      void check({ manual: false });
    } else if (started && !isBusy()) {
      void check({ manual: false });
    }
  }

  function handleKeydown(event) {
    if (!blocked) return;
    if (event.key === 'Escape' || event.target !== retryBtn) {
      event.preventDefault();
      event.stopImmediatePropagation();
      retryBtn?.focus?.({ preventScroll: true });
    }
  }

  function start() {
    if (started) return;
    started = true;
    env.window?.addEventListener?.('offline', handleOfflineEvent);
    env.window?.addEventListener?.('online', handleOnlineEvent);
    env.window?.addEventListener?.('focus', handleForeground);
    env.document?.addEventListener?.('visibilitychange', handleForeground);
    env.window?.addEventListener?.('keydown', handleKeydown, true);
  }

  async function ensureReady() {
    start();
    const ok = await check({ manual: false });
    if (ok) return true;
    return new Promise((resolve) => {
      waitResolvers.push(resolve);
    });
  }

  return {
    get blocked() {
      return blocked;
    },
    start,
    verify,
    check,
    ensureReady,
  };
}
