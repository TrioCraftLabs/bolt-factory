import { CONFIG } from '../config.js';

// No identity leaves the native plugin. Browser storage remains offline and account-free.
export const SAVE_KEYS = [CONFIG.storage, CONFIG.storage + '-run', CONFIG.storage + '-editor'];

const JOURNAL = CONFIG.storage + '-native-journal';
const LIMIT = 1024 * 1024;

function decode(text) {
  if (typeof text !== 'string' || !text || text.length > LIMIT) {
    return null;
  }
  try {
    const v = JSON.parse(text);
    if (
      v.format !== 'bolt-factory-device-save' ||
      v.version !== 1 ||
      !Number.isSafeInteger(v.revision) ||
      v.revision < 0 ||
      !v.entries ||
      SAVE_KEYS.some((k) => !(k in v.entries) || !(v.entries[k] === null || typeof v.entries[k] === 'string'))
    ) {
      return null;
    }
    return {
      revision: v.revision,
      entries: Object.fromEntries(SAVE_KEYS.map((k) => [k, v.entries[k]])),
    };
  } catch {
    return null;
  }
}

function pack(revision, entries) {
  return JSON.stringify({ format: 'bolt-factory-device-save', version: 1, revision, entries });
}

function deadline(p, ms = 10000) {
  let id;
  return Promise.race([
    p,
    new Promise((_, reject) => {
      id = setTimeout(() => reject(Error('Native save timed out')), ms);
    }),
  ]).finally(() => clearTimeout(id));
}

export class SaveStore {
  constructor(env = globalThis) {
    this.env = env;
    this.native = null;
    this.entries = null;
    this.revision = 0;
    this.pending = false;
    this.writing = null;
    this.scheduled = false;
    this.status = 'browser';
    this.scoped = false;
  }

  isAndroid() {
    return (
      this.env.Capacitor?.isNativePlatform?.() === true &&
      this.env.Capacitor?.getPlatform?.() === 'android'
    );
  }

  get filePlugin() {
    return this.isAndroid() ? this.env.Capacitor?.Plugins?.BoltSave : null;
  }

  browserGet(key) {
    try {
      return this.env.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  browserPut(key, val) {
    try {
      if (val === null) {
        this.env.localStorage.removeItem(key);
      } else {
        this.env.localStorage.setItem(key, val);
      }
    } catch {
      /* native journal remains available in memory */
    }
  }

  getItem(key) {
    return this.entries && SAVE_KEYS.includes(key)
      ? this.entries[key]
      : this.env.localStorage.getItem(key);
  }

  setItem(key, val) {
    val = String(val);
    if (!this.entries || !SAVE_KEYS.includes(key)) {
      this.env.localStorage.setItem(key, val);
      return;
    }
    this.update(key, val);
  }

  removeItem(key) {
    if (!this.entries || !SAVE_KEYS.includes(key)) {
      this.env.localStorage.removeItem(key);
      return;
    }
    this.update(key, null);
  }

  update(key, val) {
    if (this.entries[key] === val) {
      return;
    }
    this.entries[key] = val;
    this.browserPut(key, val);
    this.revision++;
    this.pending = true;
    this.journal();
    this.schedule();
  }

  journal() {
    this.browserPut(JOURNAL, pack(this.revision, this.entries));
  }

  async initialize(validate) {
    if (!this.isAndroid()) {
      return false;
    }
    const native = this.filePlugin;
    this.status = 'unavailable';
    if (!native) {
      this.useFallback();
      return false;
    }
    try {
      const info = await deadline(native.loadSave());
      const remote = decode(info?.snapshot);
      const local = decode(this.browserGet(JOURNAL));
      if (info?.snapshot && !remote) {
        throw Error('Invalid native snapshot');
      }
      const checked = (v) => {
        if (!v) {
          return null;
        }
        const entries = validate(v.entries);
        return { ...v, entries };
      };
      // A native portable restore wins on a new device. A newer same-device journal recovers interrupted writes.
      const candidate =
        remote && info.sameDevice && local && local.revision > remote.revision ? local : remote;
      let chosen;
      try {
        chosen = checked(candidate);
      } catch {
        if (candidate !== remote) {
          chosen = checked(remote);
        } else {
          throw Error('Invalid native save contents');
        }
      }
      chosen ||= {
        revision: local?.revision || 0,
        entries: validate(
          Object.fromEntries(SAVE_KEYS.map((k) => [k, this.browserGet(k)])),
          false
        ),
      };
      this.native = native;
      this.entries = chosen.entries;
      this.revision = chosen.revision;
      this.scoped = info.deviceScoped === true;
      this.status = 'pending';
      for (const k of SAVE_KEYS) {
        this.browserPut(k, this.entries[k]);
      }
      this.journal();
      this.pending = true;
      this.schedule();
      return true;
    } catch {
      this.useFallback();
      return false;
    }
  }

  useFallback() {
    this.status = 'unavailable';
    this.native = null;
    this.entries = Object.fromEntries(SAVE_KEYS.map((k) => [k, this.browserGet(k)]));
    this.revision = decode(this.browserGet(JOURNAL))?.revision || 0;
  }

  schedule() {
    if (this.scheduled) {
      return;
    }
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      void this.flush();
    });
  }

  async flush() {
    if (!this.native) {
      return false;
    }
    if (this.writing) {
      return this.writing;
    }
    this.writing = (async () => {
      try {
        while (this.pending) {
          this.pending = false;
          const snapshot = pack(this.revision, this.entries);
          if (new TextEncoder().encode(snapshot).length > LIMIT) {
            throw Error('Save too large');
          }
          const result = await deadline(this.native.writeSave({ snapshot }));
          this.scoped = result?.deviceScoped === true;
          this.status = 'saved';
        }
        return true;
      } catch {
        this.pending = true;
        this.status = 'pending';
        return false;
      }
    })();
    try {
      return await this.writing;
    } finally {
      this.writing = null;
    }
  }

  description() {
    if (!this.isAndroid()) {
      return 'Progress is saved in this browser when storage is available. It is not synced to other devices.';
    }
    if (this.status === 'saved') {
      return this.scoped
        ? 'Saved automatically on this Android device. System backup or device transfer depends on Android settings.'
        : 'Saved automatically in Android app storage. Device ID is unavailable.';
    }
    return this.native
      ? 'Android save is not yet confirmed. The game will retry on the next save.'
      : 'Native storage could not be opened. Local browser storage is used when available; restart to retry.';
  }
}

export const gameStorage = new SaveStore();
