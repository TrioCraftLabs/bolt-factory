import test from 'node:test';
import assert from 'node:assert/strict';
import { AndroidAds, AdFrequency } from '../src/platform/android-ads.js';
import { AD_CONFIG, validConfig } from '../src/platform/ad-config.js';
import { wireAndroid, exitAndroid } from '../src/platform/lifecycle.js';
import { decodeRun, sanitizeProfile } from '../src/systems/storage.js';
import { encodeRun } from '../src/systems/save-validation.js';

const consent = {
  status: 'NOT_REQUIRED',
  canRequestAds: true,
  privacyOptionsRequirementStatus: 'NOT_REQUIRED',
};
const tick = () => new Promise((r) => setImmediate(r));

function fixture(platform = 'android', overrides = {}, config = {}) {
  const events = new Map();
  const calls = [];
  const emit = (n, v) => events.get(n)?.(v);
  const p = {
    requestConsentInfo: async () => {
      calls.push('consent');
      return consent;
    },
    showConsentForm: async () => {
      calls.push('form');
      return consent;
    },
    initialize: async () => {
      calls.push('init');
    },
    showPrivacyOptionsForm: async () => {},
    setApplicationMuted: async () => {},
    prepareRewardVideoAd: async (o) => calls.push(o),
    prepareInterstitial: async (o) => calls.push(o),
    addListener: async (n, f) => {
      events.set(n, f);
      return { remove: async () => events.delete(n) };
    },
    showRewardVideoAd: async () => {
      emit('onRewardedVideoAdShowed');
      emit('onRewardedVideoAdReward', { amount: 1 });
      emit('onRewardedVideoAdDismissed');
      return { amount: 1 };
    },
    showInterstitial: async () => {
      emit('interstitialAdShowed');
      emit('interstitialAdDismissed');
    },
    ...overrides,
  };
  const env = {
    Capacitor: {
      isNativePlatform: () => platform !== 'web',
      getPlatform: () => platform,
      Plugins: { AdMob: p },
    },
    document: { hidden: false },
    navigator: { onLine: true },
  };
  return { a: new AndroidAds({ ...AD_CONFIG, ...config }, env), env, p, events, emit, calls };
}

test('web and iOS never initialize native ads; demo IDs and live guard', async () => {
  for (const platform of ['web', 'ios']) {
    const { a, calls } = fixture(platform);
    assert.equal(await a.initialize(), false);
    assert.deepEqual(calls, []);
  }
  assert.equal(validConfig(AD_CONFIG), true);
  assert.equal(validConfig({ ...AD_CONFIG, mode: 'live' }), false);
  assert.equal(validConfig({ ...AD_CONFIG, rewardedId: 'bad' }), false);
});

test('consent required form precedes initialization; denied stays off', async () => {
  const { a, calls } = fixture('android', {
    requestConsentInfo: async () => ({
      ...consent,
      status: 'REQUIRED',
      canRequestAds: false,
      isConsentFormAvailable: true,
    }),
  });
  assert.equal(await a.initialize(), true);
  assert.deepEqual(calls, ['form', 'init']);
  const denied = fixture('android', {
    requestConsentInfo: async () => ({ ...consent, canRequestAds: false }),
  });
  assert.equal(await denied.a.initialize(), false);
  assert.equal(denied.a.available(), false);
});

test('reward requires SDK reward plus dismissal and blocks duplicates', async () => {
  const { a, p, emit, events } = fixture();
  await a.initialize();
  p.showRewardVideoAd = async () => {
    emit('onRewardedVideoAdShowed');
    emit('onRewardedVideoAdReward', { amount: 1 });
    return { amount: 1 };
  };
  let resolved = false;
  const r = a.request('reward').then((x) => {
    resolved = true;
    return x;
  });
  await tick();
  assert.equal(resolved, false);
  assert.equal(await a.request('reward'), false);
  emit('onRewardedVideoAdDismissed');
  assert.equal(await r, true);
  assert.equal(events.size, 0);
  assert.ok(a.lastReward > 0);
});

test('dismissed or failed ads do not reward; late reward ignored', async () => {
  const { a, p, emit, events } = fixture();
  await a.initialize();
  p.showRewardVideoAd = async () => {
    emit('onRewardedVideoAdDismissed');
    throw Error('cancel');
  };
  assert.equal(await a.request('reward'), false);
  p.showRewardVideoAd = async () => {
    emit('onRewardedVideoAdFailedToShow');
  };
  assert.equal(await a.request('reward'), false);
  emit('onRewardedVideoAdReward', { amount: 1 });
  assert.equal(a.lastReward, 0);
  assert.equal(events.size, 0);
});

test('no fill, timeout, offline and background prevent presentation', async () => {
  const { a, p, env } = fixture('android', {}, { loadTimeout: 5 });
  await a.initialize();
  p.prepareRewardVideoAd = async () => {
    throw Error('no fill');
  };
  assert.equal(await a.request('reward'), false);
  p.prepareRewardVideoAd = () => new Promise(() => {});
  assert.equal(await a.request('reward'), false);
  assert.equal(a.busy, false);
  env.navigator.onLine = false;
  assert.equal(await a.request('reward'), false);
  env.navigator.onLine = true;
  p.prepareRewardVideoAd = async () => {
    a.active = false;
  };
  p.showRewardVideoAd = () => assert.fail('should not show');
  assert.equal(await a.request('reward'), false);
});

test('interstitial waits for close and throttle requires 3 clears and 2 minutes', async () => {
  const { a, p, emit } = fixture();
  await a.initialize();
  p.showInterstitial = async () => {};
  let done = false;
  const r = a.request('interstitial').then((v) => {
    done = true;
    return v;
  });
  await tick();
  assert.equal(done, false);
  emit('interstitialAdDismissed');
  assert.equal(await r, true);
  assert.equal(a.lastReward, 0);
  const f = new AdFrequency(1000);
  f.complete();
  f.complete();
  assert.equal(f.eligible(200000, 0), false);
  f.complete();
  assert.equal(f.eligible(120000, 0), false);
  assert.equal(f.eligible(130000, 100000), false);
  assert.equal(f.eligible(130000, 0), true);
  f.shown(130000);
  assert.equal(f.eligible(300000, 0), false);
});

test('privacy form rechecks consent and disables further ads', async () => {
  let allow = true;
  const { a } = fixture('android', {
    requestConsentInfo: async () => ({
      ...consent,
      canRequestAds: allow,
      privacyOptionsRequirementStatus: 'REQUIRED',
    }),
    showPrivacyOptionsForm: async () => {
      allow = false;
    },
  });
  await a.initialize();
  assert.equal(await a.privacy(), false);
  assert.equal(a.ready, false);
  assert.equal(await a.request('reward'), false);
});

test('reward hint flag survives backups without changing free hints; expert rejects it', () => {
  const profile = sanitizeProfile(null);
  const v = { index: 0, actions: [], undos: 2, hints: 0, adHintUsed: true };
  const run = decodeRun(profile, v);
  assert.equal(run.adHintUsed, true);
  assert.equal(encodeRun(run).adHintUsed, true);
  assert.equal(decodeRun(profile, { ...v, hints: 3, difficulty: 'expert' }).adHintUsed, undefined);
  assert.equal(decodeRun(profile, { ...v, adHintUsed: undefined }).adHintUsed, undefined);
});

test('Android App lifecycle registers callbacks and exit; web is untouched', async () => {
  const { env } = fixture();
  let active;
  let backs = 0;
  let exits = 0;
  const cb = {};
  env.Capacitor.Plugins.App = {
    addListener: async (n, f) => {
      cb[n] = f;
    },
    exitApp: async () => {
      exits++;
    },
  };
  wireAndroid({ onActive: (v) => (active = v), onBack: () => backs++ }, env);
  cb.appStateChange({ isActive: false });
  cb.backButton();
  exitAndroid(env);
  assert.equal(active, false);
  assert.equal(backs, 1);
  assert.equal(exits, 1);
  wireAndroid({ onActive: () => assert.fail(), onBack: () => assert.fail() }, {});
});
