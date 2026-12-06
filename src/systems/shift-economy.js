import { validDate } from '../game/challenges.js';

export const TOOL_COSTS = Object.freeze({
  undo: 25,
  hint: 30,
  drill: 45,
  salvage: 35,
});

export function calculateWinTokens(stars, kind = 'campaign', isBlitz = false) {
  if (kind === 'custom') return 0;
  const safeStars = Math.max(1, Math.min(3, Math.floor(Number(stars) || 1)));
  let total = 10 + safeStars * 5;
  if (kind === 'daily' || kind === 'weekly') {
    total += 10;
  }
  if (isBlitz) {
    total += 10;
  }
  return total;
}

export function getToolRefillCost(tool) {
  return TOOL_COSTS[tool] || 0;
}

export function canSpendTokens(profile, amount) {
  const cost = Math.max(0, Math.floor(Number(amount) || 0));
  return Number.isSafeInteger(profile?.tokens) && profile.tokens >= cost;
}

export function spendTokens(profile, amount) {
  const cost = Math.max(0, Math.floor(Number(amount) || 0));
  if (!canSpendTokens(profile, cost)) return false;
  profile.tokens -= cost;
  return true;
}

function isYesterday(prevDateStr, currDateStr) {
  if (!validDate(prevDateStr) || !validDate(currDateStr)) return false;
  const prevMs = Date.parse(prevDateStr + 'T12:00:00Z');
  const currMs = Date.parse(currDateStr + 'T12:00:00Z');
  return Math.round((currMs - prevMs) / 86400000) === 1;
}

export function canClaimShiftCheckin(profile, dateStr) {
  if (!validDate(dateStr)) return false;
  return profile?.dailyClaimDate !== dateStr;
}

export function claimShiftCheckin(profile, doubleBonus = false, dateStr) {
  if (!profile || !canClaimShiftCheckin(profile, dateStr)) {
    return { coinsAwarded: 0, newStreak: profile?.shiftStreak || 0 };
  }
  const consecutive = isYesterday(profile.dailyClaimDate, dateStr);
  const nextStreak = consecutive ? (profile.shiftStreak || 0) + 1 : 1;
  const baseCoins = Math.min(60, 25 + (nextStreak - 1) * 5);
  const coinsAwarded = doubleBonus ? baseCoins * 2 : baseCoins;
  profile.dailyClaimDate = dateStr;
  profile.shiftStreak = nextStreak;
  profile.tokens = (Number.isSafeInteger(profile.tokens) ? profile.tokens : 0) + coinsAwarded;
  return { coinsAwarded, newStreak: nextStreak };
}

export function nextPrecisionCombo(currentCombo, directToBox) {
  if (!directToBox) {
    return { streak: 0, bonus: 0 };
  }
  const streak = Math.max(0, Math.floor(Number(currentCombo) || 0)) + 1;
  const bonus = streak > 1 ? Math.min(25, (streak - 1) * 5) : 0;
  return { streak, bonus };
}

export function blitzTimeBonus(remainingMs) {
  const sec = Math.max(0, Math.floor((Number(remainingMs) || 0) / 1000));
  return sec * 10;
}
