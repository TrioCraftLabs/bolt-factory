import { gameStorage } from './save-store.js';
import { cleanPolish } from './polish.js';
import { showcaseLevel } from '../game/showcase.js';
import { CONFIG } from '../config.js';
import { levels, initialModel, applyRemoval } from '../game/model.js';
import { dailyLevel, weeklyLevel, validateDraft, cleanDraft, validDate } from '../game/challenges.js';
import { cleanProgress } from './progression.js';
import { SUPPORTED_LANGUAGES } from './i18n.js';

function validGuestId(id) {
  return typeof id === 'string' && /^BF-[0-9A-F]{32}$/.test(id);
}

// Create a local pseudonymous profile, not a server account or authentication token.
function ensureGuest(profile, random = globalThis.crypto) {
  if (validGuestId(profile.guestId)) {
    return profile;
  }
  const bytes = new Uint8Array(16);
  random.getRandomValues(bytes);
  profile.guestId =
    'BF-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return profile;
}

function sanitizeProfile(v) {
  const base = {
    best: 0,
    unlocked: 1,
    clears: {},
    ratings: {},
    daily: {},
    weekly: {},
    expert: {},
    difficulty: 'standard',
    ...cleanPolish(null, {}),
    tokens: 50,
    blitzBest: 0,
    blitzClears: 0,
    dailyClaimDate: '',
    shiftStreak: 0,
    language: 'en',
    sound: true,
    music: true,
    vibration: true,
  };
  try {
    if (!v || typeof v !== 'object') {
      return base;
    }
    const clears = {};
    for (let i = 0; i < levels.length; i++) {
      const n = v.clears?.[i];
      if (Number.isSafeInteger(n) && n > 0) {
        clears[i] = n;
      }
    }
    let unlocked = 1;
    while (unlocked < levels.length && clears[unlocked - 1]) {
      unlocked++;
    }
    const langCodes = SUPPORTED_LANGUAGES.map((l) => l.code);
    return {
      ...(validGuestId(v.guestId) ? { guestId: v.guestId } : {}),
      best: Math.max(0, ...Object.values(clears), Number.isSafeInteger(v.best) ? v.best : 0),
      unlocked,
      clears,
      ...cleanProgress(v, clears),
      ...cleanPolish(v, clears),
      difficulty: v.difficulty === 'expert' ? 'expert' : 'standard',
      tokens: Number.isSafeInteger(v.tokens) && v.tokens >= 0 ? v.tokens : 50,
      blitzBest: Number.isSafeInteger(v.blitzBest) && v.blitzBest >= 0 ? v.blitzBest : 0,
      blitzClears: Number.isSafeInteger(v.blitzClears) && v.blitzClears >= 0 ? v.blitzClears : 0,
      dailyClaimDate: validDate(v.dailyClaimDate) ? v.dailyClaimDate : '',
      shiftStreak: Number.isSafeInteger(v.shiftStreak) && v.shiftStreak >= 0 ? v.shiftStreak : 0,
      language: langCodes.includes(v.language) ? v.language : 'en',
      sound: v.sound !== false,
      music: v.music !== false,
      vibration: v.vibration !== false,
    };
  } catch {
    return base;
  }
}

function loadProfile() {
  try {
    return sanitizeProfile(JSON.parse(gameStorage.getItem(CONFIG.storage) || 'null'));
  } catch {
    return sanitizeProfile(null);
  }
}

function saveProfile(profile) {
  try {
    gameStorage.setItem(CONFIG.storage, JSON.stringify(profile));
  } catch {}
}

function saveRun(run) {
  try {
    const payload =
      run && run.state.status !== 'won'
        ? {
            index: run.level.index,
            kind: run.kind || 'campaign',
            date: run.date,
            difficulty: run.difficulty,
            draft: run.draft,
            actions: run.actions,
            undos: run.undos,
            hints: run.hints,
            ...(run.adHintUsed ? { adHintUsed: true } : {}),
          }
        : null;
    gameStorage.setItem(CONFIG.storage + '-run', JSON.stringify(payload));
  } catch {}
}

function replay(level, actions) {
  let s = initialModel(level);
  for (const a of actions) {
    if (a === 'drill') {
      if (s.status !== 'playing' || s.capacity !== CONFIG.traySize) {
        return null;
      }
      s.capacity += CONFIG.extraSlots;
    } else {
      s = applyRemoval(level, s, a);
      if (!s) {
        return null;
      }
    }
  }
  return s;
}

function decodeRun(profile, v) {
  try {
    if (
      !v ||
      !Array.isArray(v.actions) ||
      !Number.isInteger(v.undos) ||
      v.undos < 0 ||
      v.undos > CONFIG.undos ||
      !Number.isInteger(v.hints) ||
      v.hints < 0 ||
      v.hints > CONFIG.hints
    ) {
      return null;
    }
    const kind = v.kind || 'campaign';
    let level;
    let draft;
    if (kind === 'showcase') {
      level = showcaseLevel(v.index);
      if (!level) {
        return null;
      }
    } else if (kind === 'daily') {
      level = dailyLevel(v.date);
    } else if (kind === 'weekly') {
      level = weeklyLevel(v.date);
    } else if (kind === 'custom') {
      draft = cleanDraft(v.draft);
      if (!draft) {
        return null;
      }
      level = validateDraft(draft).level;
    } else if (
      kind === 'campaign' &&
      Number.isInteger(v.index) &&
      v.index >= 0 &&
      v.index < profile.unlocked &&
      v.index < levels.length
    ) {
      level = levels[v.index];
    } else {
      return null;
    }
    if (v.actions.length > level.screws.length + CONFIG.extraSlots) {
      return null;
    }
    const difficulty = kind === 'campaign' && v.difficulty === 'expert' ? 'expert' : 'standard';
    if (
      difficulty === 'expert' &&
      (v.actions.includes('drill') || v.undos !== CONFIG.undos || v.hints !== CONFIG.hints)
    ) {
      return null;
    }
    const state = replay(level, v.actions);
    if (!state || state.status === 'won') {
      return null;
    }
    return {
      level,
      state,
      ...(difficulty === 'expert' ? { difficulty } : {}),
      ...(kind === 'campaign' ? {} : { kind, date: v.date, draft }),
      actions: v.actions.slice(),
      undos: v.undos,
      hints: v.hints,
      ...(v.adHintUsed === true && v.hints === 0 && difficulty !== 'expert' && kind !== 'custom'
        ? { adHintUsed: true }
        : {}),
    };
  } catch {
    return null;
  }
}

function restoreRun(profile) {
  try {
    return decodeRun(profile, JSON.parse(gameStorage.getItem(CONFIG.storage + '-run') || 'null'));
  } catch {
    return null;
  }
}

function parts(profile) {
  return Object.keys(profile.clears).reduce((n, k) => n + levels[+k].plates.length, 0);
}

export {
  loadProfile,
  saveProfile,
  saveRun,
  replay,
  restoreRun,
  parts,
  sanitizeProfile,
  decodeRun,
  ensureGuest,
  validGuestId,
};
