import { AD_CONFIG, validConfig } from './ad-config.js';

export function isAndroid(env = globalThis) {
  return env.Capacitor?.isNativePlatform?.() === true && env.Capacitor?.getPlatform?.() === 'android';
}

function bounded(p, ms) {
  let timer;
  return Promise.race([
    p,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Native request timed out')), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export class AndroidAds {
  constructor(config = AD_CONFIG, env = globalThis) {
    this.config = config;
    this.env = env;
    this.enabled = isAndroid(env) && config.mode !== 'off' && validConfig(config);
    this.ready = false;
    this.busy = false;
    this.initialized = false;
    this.consent = null;
    this.active = true;
    this.lastReward = 0;
  }

  get plugin() {
    return this.env.Capacitor?.Plugins?.AdMob;
  }

  get foreground() {
    return this.active && !this.env.document?.hidden && this.env.navigator?.onLine !== false;
  }

  available() {
    return this.enabled && this.ready && !this.busy && this.foreground;
  }

  async consentUpdate() {
    this.ready = false;
    const p = this.plugin;
    const c = this.config;
    this.consent = await bounded(
      p.requestConsentInfo({ tagForUnderAgeOfConsent: c.underAgeOfConsent }),
      15000
    );
    if (this.consent?.status === 'REQUIRED' && this.consent.isConsentFormAvailable) {
      if (!this.foreground) {
        return false;
      }
      this.consent = await p.showConsentForm();
    }
    if (this.consent?.canRequestAds !== true) {
      return false;
    }
    if (!this.initialized) {
      await bounded(
        p.initialize({
          initializeForTesting: c.mode === 'test',
          tagForChildDirectedTreatment: c.childDirected,
          tagForUnderAgeOfConsent: c.underAgeOfConsent,
          maxAdContentRating: c.maxAdContentRating,
        }),
        15000
      );
      this.initialized = true;
    }
    this.ready = true;
    return true;
  }

  async initialize() {
    if (!this.enabled || !this.plugin || !this.foreground || this.busy) {
      return false;
    }
    if (this.ready) {
      return true;
    }
    this.busy = true;
    try {
      return await this.consentUpdate();
    } catch {
      return false;
    } finally {
      this.busy = false;
    }
  }

  async privacy() {
    if (!this.enabled || !this.plugin || this.busy || !this.foreground) {
      return false;
    }
    this.busy = true;
    try {
      if (!this.consent) {
        await this.consentUpdate();
      }
      if (this.consent?.privacyOptionsRequirementStatus !== 'REQUIRED') {
        return false;
      }
      this.ready = false;
      await this.plugin.showPrivacyOptionsForm();
      return await this.consentUpdate();
    } catch {
      this.ready = false;
      return false;
    } finally {
      this.busy = false;
    }
  }

  async request(kind, { sound = false } = {}) {
    if (!['reward', 'interstitial'].includes(kind) || !this.available()) {
      return false;
    }
    this.busy = true;
    try {
      const p = this.plugin;
      const c = this.config;
      const reward = kind === 'reward';
      const adId = reward ? c.rewardedId : c.interstitialId;
      await bounded(p.setApplicationMuted({ muted: !sound }), 3000);
      const opts = { adId, isTesting: c.mode === 'test', immersiveMode: true };
      await bounded(reward ? p.prepareRewardVideoAd(opts) : p.prepareInterstitial(opts), c.loadTimeout);
      if (!this.foreground) {
        return false;
      }
      const ok = await this.show(kind, adId);
      if (ok && reward) {
        this.lastReward = Date.now();
      }
      return ok;
    } catch {
      return false;
    } finally {
      this.busy = false;
    }
  }

  async show(kind, adId) {
    const p = this.plugin;
    const reward = kind === 'reward';
    const handles = [];
    let finish;
    let earned = false;
    let displayed = false;
    const done = new Promise((r) => {
      finish = r;
    });
    try {
      const listen = async (n, fn) => handles.push(await p.addListener(n, fn));
      await listen(reward ? 'onRewardedVideoAdShowed' : 'interstitialAdShowed', () => {
        displayed = true;
      });
      if (reward) {
        await listen('onRewardedVideoAdReward', (r) => {
          if (Number(r?.amount) > 0) {
            earned = true;
          }
        });
      }
      await listen(reward ? 'onRewardedVideoAdDismissed' : 'interstitialAdDismissed', () =>
        finish(reward ? earned : true)
      );
      await listen(reward ? 'onRewardedVideoAdFailedToShow' : 'interstitialAdFailedToShow', () =>
        finish(false)
      );
      if (!this.foreground) {
        return false;
      }
      // Reward callback and dismissal are separate. A resolved show promise alone is not sufficient.
      Promise.resolve()
        .then(() => (reward ? p.showRewardVideoAd({ adId }) : p.showInterstitial({ adId })))
        .then(
          (r) => {
            if (reward && Number(r?.amount) > 0) {
              earned = true;
            }
          },
          () => {
            if (!displayed) {
              finish(false);
            }
          }
        );
      return await done;
    } finally {
      await Promise.allSettled(handles.map((h) => Promise.resolve().then(() => h.remove())));
    }
  }
}

export const ads = new AndroidAds();

// Session-only throttle: never interrupt active play or the first two campaign clears.
export class AdFrequency {
  constructor(now = Date.now()) {
    this.clears = 0;
    this.last = now;
  }

  complete() {
    this.clears++;
  }

  eligible(now, lastReward) {
    return this.clears >= 3 && now - this.last >= 120000 && now - lastReward >= 120000;
  }

  shown(now) {
    this.last = now;
    this.clears = 0;
  }
}
