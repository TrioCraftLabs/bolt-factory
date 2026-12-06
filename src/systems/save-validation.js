import { SAVE_KEYS } from './save-store.js';
import { sanitizeProfile, decodeRun } from './storage.js';
import { cleanDraft } from '../game/challenges.js';

// Validate internal Android system snapshots. No manual file import/export.
export function encodeRun(run) {
  if (!run || run.state.status === 'won') {
    return null;
  }
  return {
    index: run.level.index,
    kind: run.kind || 'campaign',
    date: run.date,
    difficulty: run.difficulty,
    draft: run.draft,
    actions: run.actions,
    undos: run.undos,
    hints: run.hints,
    ...(run.adHintUsed ? { adHintUsed: true } : {}),
  };
}

export function normalizeSaveEntries(entries, strict = true) {
  const [p, r, d] = SAVE_KEYS.map((k) => {
    try {
      return entries[k] === null ? null : JSON.parse(entries[k]);
    } catch (e) {
      if (strict) {
        throw e;
      }
      return null;
    }
  });
  const profile = sanitizeProfile(p);
  const run = r === null ? null : decodeRun(profile, r);
  const draft = d === null ? null : cleanDraft(d);
  if (strict && r !== null && !run) {
    throw Error('Invalid stored order');
  }
  if (strict && d !== null && !draft) {
    throw Error('Invalid stored draft');
  }
  return Object.fromEntries(
    SAVE_KEYS.map((k, i) => [k, JSON.stringify([profile, encodeRun(run), draft][i])])
  );
}
