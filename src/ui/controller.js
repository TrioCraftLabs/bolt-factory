import { gameStorage } from '../systems/save-store.js';
import { ads, AdFrequency } from '../platform/android-ads.js';
import { wireAndroid, exitAndroid } from '../platform/lifecycle.js';
import { createNetworkGate } from '../platform/network-gate.js';
import { SHOWCASE } from '../game/showcase.js';
import { BENCHES, benchUnlocked, selectedBench, guideText } from '../systems/polish.js';
import { CONFIG, FASTENERS } from '../config.js';
import { has } from '../game/geometry.js';
import { levels, initialModel, boxIndex, isExposed, applyRemoval, solve, stageInfo, stageLocked } from '../game/model.js';
import { loadProfile, saveProfile, saveRun, replay, restoreRun, parts, ensureGuest } from '../systems/storage.js';
import { WorkshopMusic } from '../systems/music.js';
import { sound, vibrate, suspendAudio } from '../systems/audio.js';
import { screwArt, machineSVG } from '../render/art.js';
import { BenchRenderer } from '../render/bench.js';
import { machineAssembly } from '../render/assembly.js';
import { celebrateShipments } from '../render/shipments.js';
import { dailyLevel, dateKey, weeklyLevel, weekKey, CHAPTERS, chapterFor } from '../game/challenges.js';
import { efficiency, ratingTarget, recordEfficiency, totals, achievements } from '../systems/progression.js';
import {
  calculateWinTokens,
  getToolRefillCost,
  canSpendTokens,
  spendTokens,
  canClaimShiftCheckin,
  claimShiftCheckin,
  nextPrecisionCombo,
  blitzTimeBonus,
} from '../systems/shift-economy.js';
import { i18n, SUPPORTED_LANGUAGES } from '../systems/i18n.js';
import { LevelEditor } from './editor.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('en-US');

let profile = ensureGuest(loadProfile());
i18n.setLanguage(profile.language || 'en');
let lobbyMode = profile.difficulty === 'expert' ? 'expert' : 'standard';
let blitzTimerId = null;
let run = restoreRun(profile);
let screen = 'splash';
let modal = null;
let previousFocus = null;
let hinted = -1;
let resultTimer = null;
let busy = false;
let pausePending = false;

saveProfile(profile);
void gameStorage.flush();

let adBusy = false;
let nativeActive = true;
let adStarted = false;
const frequency = new AdFrequency();
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const mode = () => run?.kind || 'campaign';
const editor = new LevelEditor((level, draft) => chooseSpecial('custom', level, { draft }));
const renderer = new BenchRenderer($('board'));

renderer.onComponent = (kind) => sound(profile, kind);
renderer.onContact = () => {
  sound(profile, 'contact');
  vibrate(profile, 12);
};
renderer.finish = () => selectedBench(profile);

applyPreferences();

function applyI18nDOM() {
  for (const el of document.querySelectorAll('[data-i18n]')) {
    if (el.dataset.i18n === 'app_title' && el.tagName === 'H1' && i18n.getLanguage() === 'en') {
      el.innerHTML = 'RIVET &amp; <span>BOLT</span>';
    } else {
      el.textContent = i18n.t(el.dataset.i18n);
    }
  }
}
applyI18nDOM();

function applyPreferences() {
  document.documentElement.classList.toggle('high-contrast', profile.highContrast);
}

const music = new WorkshopMusic($('workshopMusic'));
let networkGate;

function syncMusic() {
  music.update(
    profile.music,
    screen !== 'splash' &&
      !modal &&
      !adBusy &&
      !networkGate?.blocked &&
      nativeActive &&
      !document.hidden &&
      (screen !== 'game' || run?.state.status === 'playing')
  );
}

// Repeated gestures are safe; they also recover from a rejected browser play request.
document.addEventListener('pointerdown', () => music.unlock(), { passive: true });
document.addEventListener('keydown', () => music.unlock());

function showScreen(id) {
  for (const el of document.querySelectorAll('.screen')) {
    el.classList.toggle('active', el.id === id);
  }
  screen = id;
  if (id === 'menu') refreshMenu();
  if (id === 'levels') refreshLevels();
  if (id === 'workshop') refreshWorkshop();
  if (id === 'daily') refreshDaily();
  if (id === 'weekly') refreshWeekly();
  if (id === 'achievements') refreshAchievements();
  if (id === 'editor') editor.refresh();
  if (id === 'finishes') refreshFinishes();
  if (id === 'showcase') refreshShowcase();
  if (id === 'profile') refreshGuestProfile();
  syncMusic();
  window.scrollTo(0, 0);
  if (id === 'menu' && !adStarted && ads.enabled) {
    adStarted = true;
    void adOperation(() => ads.initialize());
  }
}

function stopBlitzTimer() {
  if (blitzTimerId !== null) {
    clearInterval(blitzTimerId);
    blitzTimerId = null;
  }
}

function updateBlitzPill() {
  const el = $('blitzTimer');
  if (!el) return;
  if (!run?.blitz) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const sec = Math.max(0, Math.ceil((run.blitzLeftMs || 0) / 1000));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  el.textContent = `${m}:${s}`;
  el.classList.toggle('warn', sec <= 15);
}

function startBlitzTimer() {
  stopBlitzTimer();
  if (!run?.blitz || run.state.status !== 'playing' || screen !== 'game' || modal || adBusy) {
    return;
  }
  let lastTick = Date.now();
  updateBlitzPill();
  blitzTimerId = setInterval(() => {
    if (!run?.blitz || screen !== 'game' || modal || adBusy || run.state.status !== 'playing') {
      lastTick = Date.now();
      return;
    }
    const now = Date.now();
    run.blitzLeftMs = Math.max(0, (run.blitzLeftMs || 0) - (now - lastTick));
    lastTick = now;
    updateBlitzPill();
    if (run.blitzLeftMs <= 0) {
      stopBlitzTimer();
      run.state = { ...run.state, status: 'lost' };
      run.blitzTimedOut = true;
      sound(profile, 'fail');
      showResult(false);
    }
  }, 250);
}

async function shareOrderResult(scoreValue, starsCount, levelTitle) {
  const text = `Rivet & Bolt: ${levelTitle} · Score ${fmt(scoreValue)} (${starsCount}/3 Stars)!`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Rivet & Bolt', text });
      return true;
    }
  } catch {
    // Fallback to clipboard
  }
  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    // Ignore clipboard unavailability
  }
  return true;
}

function refreshMenu() {
  if (lobbyMode === 'expert' || lobbyMode === 'standard') {
    $('difficultySelect').value = profile.difficulty;
  }
  const t = totals(profile);
  const p = parts(profile);
  const clearsCount = Object.keys(profile.clears).length;
  const assembled = CONFIG.machines.filter((m) => p >= m.parts).length;

  $('menu').dataset.mode = lobbyMode;
  for (const seg of document.querySelectorAll('[data-bf-mode]')) {
    const activeMode = seg.dataset.bfMode === lobbyMode;
    seg.classList.toggle('active', activeMode);
    seg.setAttribute('aria-selected', String(activeMode));
  }
  applyI18nDOM();

  $('menuAwards').textContent = `${t.stars} stars · ${t.seals} gold seals · ${t.stamps} daily stamps`;
  $('menuBest').textContent = fmt(lobbyMode === 'blitz' ? profile.blitzBest || 0 : profile.best);
  if ($('menuTokens')) $('menuTokens').textContent = fmt(profile.tokens || 0);
  $('menuParts').textContent = p;
  $('menuClears').textContent = clearsCount + ' / ' + levels.length;
  if ($('railLevelSub')) $('railLevelSub').textContent = 'Lv ' + profile.unlocked;
  if ($('railWorkshopSub')) $('railWorkshopSub').textContent = `${assembled}/${CONFIG.machines.length}`;
  if ($('menuAwardsShort')) $('menuAwardsShort').textContent = i18n.t('seals_short', { n: t.seals });

  const todayStr = dateKey();
  const dailyBonusReady = canClaimShiftCheckin(profile, todayStr) || !profile.daily[todayStr];
  $('dailyBtn')?.classList.toggle('has-badge', dailyBonusReady);
  if ($('railDailySub')) {
    $('railDailySub').textContent = canClaimShiftCheckin(profile, todayStr)
      ? i18n.t('daily_bonus')
      : profile.daily[todayStr]
        ? i18n.t('daily_stamped')
        : i18n.t('daily_ready');
  }
  const wkReady = !profile.weekly[weekKey()];
  $('weeklyBtn')?.classList.toggle('has-badge', wkReady);
  if ($('railWeeklySub')) $('railWeeklySub').textContent = wkReady ? i18n.t('weekly_new') : i18n.t('weekly_done');

  const showcaseSlot = $('lobbyShowcaseSlot');
  if (showcaseSlot) {
    if (assembled >= 3) {
      showcaseSlot.innerHTML = machineSVG(2);
    } else if (assembled >= 2) {
      showcaseSlot.innerHTML = machineSVG(1);
    } else if (assembled >= 1) {
      showcaseSlot.innerHTML = machineSVG(0);
    } else {
      showcaseSlot.innerHTML = '<img class="logo" src="assets/images/launcher-mark.svg" alt="">';
    }
  }

  const pageStart = Math.max(0, Math.floor((profile.unlocked - 1) / 30) * 30);
  $('menuOrders').innerHTML = levels
    .slice(pageStart, pageStart + 30)
    .map(
      (l) =>
        `<span class="${profile.clears[l.index] ? 'done' : l.index === profile.unlocked - 1 ? 'current' : ''}">${profile.clears[l.index] ? '✓' : l.index + 1}</span>`
    )
    .join('');

  const next = CONFIG.machines.find((m) => p < m.parts);
  $('menuNextMachine').textContent = next
    ? `${next.name} (${p}/${next.parts})`
    : i18n.t('all_machines_ready', { n: CONFIG.machines.length });

  if ($('menuModeContext')) {
    $('menuModeContext').textContent =
      lobbyMode === 'blitz'
        ? i18n.t('blitz_ctx', { n: profile.blitzClears || 0, best: fmt(profile.blitzBest || 0) })
        : lobbyMode === 'expert'
          ? i18n.t('expert_ctx')
          : i18n.t('standard_ctx', { lv: profile.unlocked, parts: p });
  }

  const hasSavedRun = !!(run && run.state.status === 'playing' && !run.blitz);
  const newBtn = $('newOrderBtn');
  if (newBtn) {
    newBtn.hidden = !hasSavedRun || lobbyMode === 'blitz';
    newBtn.textContent = i18n.t('new_order');
  }
  $('playBtn').textContent =
    hasSavedRun && lobbyMode !== 'blitz'
      ? i18n.t('continue_order') +
        ' ' +
        (mode() === 'campaign'
          ? 'Lv ' + (run.level.index + 1)
          : mode() === 'daily'
            ? i18n.t('daily')
            : mode() === 'weekly'
              ? i18n.t('weekly')
              : mode() === 'showcase'
                ? i18n.t('showcase')
                : i18n.t('test_order_title'))
      : lobbyMode === 'blitz'
        ? i18n.t('mode_blitz') + ' · Lv ' + (clearsCount === levels.length ? 1 : profile.unlocked)
        : clearsCount === levels.length
          ? i18n.t('play')
          : i18n.t('play_lv', { lv: profile.unlocked });
}

const chapterArt = [
  'assets/images/chapter-foundry.svg',
  'assets/images/chapter-hydraulic.svg',
  'assets/images/chapter-transmission.svg',
  'assets/images/chapter-robotics.svg',
  'assets/images/chapter-power.svg',
];
let selectedChapter = null;

function refreshLevels() {
  if (selectedChapter === null) {
    selectedChapter = Math.min(4, Math.floor((profile.unlocked - 1) / 20));
  }
  const ch = CHAPTERS[selectedChapter];
  $('chapterNav').innerHTML = CHAPTERS.map(
    (c, i) => `<button aria-pressed="${i === selectedChapter}" data-chapter="${i}">${i + 1}</button>`
  ).join('');
  $('chapterNav')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          selectedChapter = +b.dataset.chapter;
          refreshLevels();
        })
    );
  const from = selectedChapter * 20;
  const to = Math.min(levels.length, from + 20);
  const done = levels.slice(from, to).filter((l) => profile.clears[l.index]).length;
  $('chapterCard').innerHTML = `<img src="${chapterArt[selectedChapter]}" alt=""><div><span class="eyebrow">CHAPTER ${selectedChapter + 1} · ${done}/${to - from} CLEARED</span><h2>${ch.name}</h2><p class="small">${ch.desc}</p></div>`;
  const grid = $('levelGrid');
  grid.replaceChildren();
  $('levelProgress').textContent = Object.keys(profile.clears).length + ' / ' + levels.length;
  for (const level of levels.slice(from, to)) {
    const i = level.index;
    const b = document.createElement('button');
    b.className =
      'level-tile' +
      (profile.clears[i] ? ' done' : '') +
      (i === profile.unlocked - 1 ? ' current' : '');
    b.disabled = i >= profile.unlocked;
    b.innerHTML =
      `<b>${String(i + 1).padStart(2, '0')}</b><span>${level.name}</span>` +
      (level.generated ? `<span class="order-family">${level.screws.length} bolts · ${level.family}</span>` : '') +
      `<span>${b.disabled ? 'Locked' : profile.clears[i] ? '✓ Cleared' : 'Ready'}</span>` +
      (profile.expert[i] ? '<span>Expert certified</span>' : '') +
      (profile.clears[i]
        ? `<span class="tile-stars">${profile.ratings[i] ? starText(profile.ratings[i]) : 'Unrated'}</span>`
        : '');
    b.onclick = () => chooseLevel(i);
    grid.append(b);
  }
}

function refreshWorkshop() {
  const p = parts(profile);
  $('partsPill').textContent = i18n.t('parts_count', { n: p });
  $('machineList').innerHTML = CONFIG.machines
    .map(
      (m, i) =>
        `<article class="machine ${p < m.parts ? 'locked' : ''}">${i < 3 ? machineSVG(i) : machineAssembly(i, false)}<div><h3>${m.name}</h3><p class="small">${m.desc}</p><div class="progress"><div style="width:${Math.min(100, (p / m.parts) * 100)}%"></div></div><p class="small">${p >= m.parts ? '✓ Assembled' : p + ' / ' + m.parts + ' parts'}</p>${p >= m.parts ? `<button class="assembly-btn" data-assembly="${i}">Replay assembly</button>` : ''}</div></article>`
    )
    .join('');
  $('machineList')
    .querySelectorAll('[data-assembly]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const i = Number(b.dataset.assembly);
          const body = document.createElement('div');
          body.className = 'assembly-stage';
          body.innerHTML = machineAssembly(i);
          openModal('assembly', CONFIG.machines[i].name, body, [
            {
              text: 'Replay',
              fn: () => {
                body.innerHTML = machineAssembly(i);
              },
            },
            { text: 'Done', primary: true, fn: closeModal },
          ]);
        })
    );
}

function startLevel(i) {
  if (busy || i < 0 || i >= profile.unlocked || i >= levels.length) {
    return;
  }
  startOrder(levels[i], 'campaign', { difficulty: profile.difficulty });
}

function startOrder(level, kind = 'campaign', meta = {}) {
  if (busy || networkGate?.blocked) {
    return;
  }
  void networkGate?.check({ maxAgeMs: 15000 });
  clearTimeout(resultTimer);
  stopBlitzTimer();
  closeModal();
  run = {
    level,
    state: initialModel(level),
    actions: [],
    undos: CONFIG.undos,
    hints: CONFIG.hints,
    streak: 0,
    comboBonus: 0,
    kind,
    difficulty: 'standard',
    ...meta,
    ...(meta.blitz ? { blitz: true, blitzLeftMs: 90000, blitzBonus: 0, blitzTimedOut: false } : {}),
  };
  hinted = -1;
  if (!run.blitz) {
    saveRun(run);
  }
  showScreen('game');
  renderer.build(run, hinted);
  renderHUD();
  if (run.blitz) {
    startBlitzTimer();
  }
  const i = level.index;
  setNote(
    stageInfo(level, run.state)?.hint ||
      (kind === 'custom'
        ? 'Test your mechanical layout. No campaign rewards.'
        : i >= 14
          ? 'Precision assembly: four screw drives, shaped plates and shared contact planes.'
          : i === 0
            ? 'Tap an exposed bolt. Match its color or symbol to a toolbox.'
            : i >= 12
              ? 'Plates on the same plane collide. Free the obstructing plate to let its neighbor swing.'
              : i >= 8
                ? 'New machined profiles: guide posts stop swinging plates. Use cutouts to reach bolts.'
                : 'Clear upper plates to reveal hidden bolts. Keep space in the tray.')
  );
}

function restartOrder() {
  if (!run) {
    return;
  }
  startOrder(run.level, mode(), {
    date: run.date,
    draft: run.draft,
    difficulty: run.difficulty,
    blitz: !!run.blitz,
  });
}

function chooseSpecial(kind, level, meta) {
  if (run?.state.status === 'playing') {
    openModal('confirm', i18n.t('start_new_order_q'), i18n.t('unfinished_order_replaced'), [
      { text: i18n.t('start_order_btn'), primary: true, fn: () => startOrder(level, kind, meta) },
      { text: i18n.t('cancel'), fn: closeModal },
    ]);
  } else {
    startOrder(level, kind, meta);
  }
}

let currentDaily = null;

function refreshDaily() {
  const date = dateKey();
  $('dailyDate').textContent = date;
  const shiftReady = canClaimShiftCheckin(profile, date);
  const nextStreak = shiftReady ? (profile.shiftStreak || 0) + 1 : profile.shiftStreak || 0;
  const previewCoins = Math.min(60, 25 + Math.max(0, nextStreak - 1) * 5);
  if ($('dailyShiftStatus')) {
    $('dailyShiftStatus').textContent = shiftReady
      ? `Streak ${profile.shiftStreak || 0}d · Today's Factory Bonus: +${previewCoins} Tokens`
      : i18n.t('daily_shift_done', { n: profile.shiftStreak || 1 });
  }
  if ($('dailyShiftClaimBtn')) {
    $('dailyShiftClaimBtn').disabled = !shiftReady;
    $('dailyShiftClaimBtn').textContent = shiftReady
      ? i18n.t('daily_shift_claim', { n: previewCoins })
      : i18n.t('daily_shift_done', { n: profile.shiftStreak || 1 });
  }
  if ($('dailyShiftAdBtn')) {
    $('dailyShiftAdBtn').hidden = !(shiftReady && ads.enabled);
    $('dailyShiftAdBtn').textContent = i18n.t('daily_shift_2x', { n: previewCoins * 2 });
  }
  try {
    if (currentDaily?.date !== date) {
      currentDaily = { date, level: dailyLevel(date) };
    }
    const { level } = currentDaily;
    const old = profile.daily[date];
    $('dailyName').textContent = level.name;
    $('dailyDetails').textContent = `${level.plates.length} plates · ${level.screws.length} bolts · ${level.family}`;
    $('dailyStars').textContent = starText(old?.stars || 0);
    $('dailyReward').textContent = old
      ? `Dispatch stamped · best score ${fmt(old.score)}`
      : 'First clear awards one dispatch stamp.';
    $('dailyPlay').disabled = false;
    $('dailyPlay').textContent =
      run?.kind === 'daily' && run.date === date && run.state.status === 'playing'
        ? i18n.t('daily_continue_btn')
        : old
          ? i18n.t('daily_replay_btn')
          : i18n.t('daily_start_btn');
  } catch (e) {
    $('dailyName').textContent = 'Order unavailable';
    $('dailyDetails').textContent = 'Try again later.';
    $('dailyReward').textContent = '';
    $('dailyStars').textContent = '';
    $('dailyPlay').disabled = true;
  }
}

function refreshAchievements() {
  $('weeklyCount').textContent = Object.keys(profile.weekly).length;
  $('expertCount').textContent = Object.keys(profile.expert).length;
  const t = totals(profile);
  $('sealCount').textContent = t.seals;
  $('stampCount').textContent = t.stamps;
  $('achievementList').innerHTML = achievements(profile, parts(profile))
    .map(
      (a) =>
        `<article class="achievement-card ${a.value >= a.target ? 'earned' : ''}"><div class="achievement-mark">${
          a.value >= a.target
            ? '<svg class="ui-icon" aria-hidden="true"><use href="#bf-check"/></svg>'
            : '<svg class="ui-icon" aria-hidden="true"><use href="#bf-diamond"/></svg>'
        }</div><div><h3>${a.name}</h3><p class="small">${a.desc}</p><div class="progress"><div style="width:${Math.min(100, (a.value / a.target) * 100)}%"></div></div><p class="small">${Math.min(a.value, a.target)} / ${a.target}${a.value >= a.target ? ' · Certified' : ''}</p></div></article>`
    )
    .join('');
}

let currentWeekly = null;

function refreshWeekly() {
  const date = weekKey();
  $('weeklyDate').textContent = date;
  try {
    if (currentWeekly?.date !== date) {
      currentWeekly = { date, level: weeklyLevel(date) };
    }
    const { level } = currentWeekly;
    const old = profile.weekly[date];
    $('weeklyName').textContent = level.name;
    $('weeklyDetails').textContent = `${level.plates.length} plates · ${level.screws.length} bolts · ${level.family}`;
    $('weeklyStars').textContent = starText(old?.stars || 0);
    $('weeklyReward').textContent = old
      ? `Certificate earned · best ${fmt(old.score)}`
      : 'First clear awards one weekly certificate.';
    $('weeklyPlay').disabled = false;
    $('weeklyPlay').textContent =
      run?.kind === 'weekly' && run.date === date && run.state.status === 'playing'
        ? i18n.t('weekly_continue_btn')
        : old
          ? i18n.t('weekly_replay_btn')
          : i18n.t('weekly_start_btn');
  } catch {
    $('weeklyName').textContent = 'Order unavailable';
    $('weeklyDetails').textContent = 'Try again later.';
    $('weeklyPlay').disabled = true;
  }
}

function resumeLevel() {
  if (!run) {
    return startLevel(profile.unlocked - 1);
  }
  closeModal();
  showScreen('game');
  hinted = -1;
  renderer.build(run, hinted);
  renderHUD();
  if (run.state.status === 'lost') {
    showResult(false);
  } else {
    setNote(stageInfo(run.level, run.state)?.hint || 'Your order is saved. Keep sorting!');
  }
}

function chooseLevel(i) {
  if (run && run.state.status === 'playing') {
    openModal('confirm', i18n.t('start_new_order_q'), i18n.t('unfinished_order_replaced'), [
      { text: i18n.t('start_level_n', { n: i + 1 }), primary: true, fn: () => startLevel(i) },
      { text: i18n.t('cancel'), fn: closeModal },
    ]);
  } else {
    startLevel(i);
  }
}

function renderHUD() {
  refreshAdHint();
  refreshGuide();
  updateBlitzPill();
  const { level, state: s } = run;
  const totalDisplayed = s.score + (run.comboBonus || 0) + (run.blitzBonus || 0);
  $('score').textContent = fmt(totalDisplayed);
  const streakEl = $('streakPill');
  if (streakEl) {
    const st = run.streak || 0;
    streakEl.hidden = st < 2;
    if (st >= 2) streakEl.textContent = i18n.t('streak_label', { n: st });
  }
  $('boltsLeft').textContent = level.screws.length - s.removed;
  $('boxesFilled').textContent = s.filled + '/' + level.queue.length;
  $('gameTitle').textContent =
    mode() === 'weekly'
      ? i18n.t('weekly_order_title')
      : mode() === 'daily'
        ? i18n.t('daily_order_title')
        : mode() === 'custom'
          ? i18n.t('test_order_title')
          : mode() === 'showcase'
            ? i18n.t('showcase_title')
            : i18n.t('level_n', { n: String(level.index + 1).padStart(2, '0') });
  $('levelName').textContent =
    level.name +
    (mode() === 'campaign' ? ' · ' + chapterFor(level.index).name : '') +
    (run.difficulty === 'expert' ? ' · ' + i18n.t('expert_tag') : '');
  $('perfectTarget').textContent = i18n.t('perfect_target_fmt', { n: ratingTarget(level) });
  $('bestPill').textContent = run.blitz
    ? i18n.t('blitz_pill', { n: fmt(Math.max(profile.blitzBest || 0, totalDisplayed)) })
    : mode() === 'custom'
      ? i18n.t('design_test_pill')
      : mode() === 'showcase'
        ? i18n.t('showcase_pill')
        : mode() === 'weekly'
          ? i18n.t('weekly_pill', { n: fmt(profile.weekly[run.date]?.score || 0) })
          : mode() === 'daily'
            ? i18n.t('daily_pill', { n: fmt(profile.daily[run.date]?.score || 0) })
            : i18n.t('best_pill', { n: fmt(profile.best) });
  const stage = stageInfo(level, s);
  $('benchLabel').textContent = stage
    ? i18n.t('stage_n', { step: stage.step, name: stage.name })
    : i18n.t('disassembly_bench');
  $('plateCount').textContent = i18n.t('plates_n', { n: level.plates.length - s.plates });
  $('boxes').innerHTML = s.boxes
    .map((b, i) => {
      if (!b) {
        return `<div class="toolbox closed" id="box${i}"><div class="box-title">${i18n.t('shipped')}</div><div class="slots">${'<div class="socket"></div>'.repeat(3)}</div></div>`;
      }
      const v = CONFIG.colors[b.c];
      return `<div class="toolbox" id="box${i}" style="--c:${v.fill};--bg:${v.light}"><div class="box-title"><span><b class="color-key">${v.symbol}</b> ${v.name.toUpperCase()}</span><span>${b.n}/3</span></div><div class="slots">${Array.from({ length: CONFIG.boxSize }, (_, j) => `<div class="socket ${j < b.n ? 'filled' : ''}">${j < b.n ? screwArt(b.c) : ''}</div>`).join('')}</div></div>`;
    })
    .join('');
  const upcoming = level.queue.slice(s.next);
  $('queue').innerHTML =
    i18n.t('next_boxes') + ' ' +
    (upcoming.length
      ? upcoming
          .map(
            (c) =>
              `<span class="queue-chip" title="${CONFIG.colors[c].name}" style="background:${CONFIG.colors[c].fill}">${CONFIG.colors[c].symbol}</span>`
          )
          .join('')
      : i18n.t('final_shipment'));
  $('trayCount').textContent = s.tray.length + ' / ' + s.capacity;
  $('tray').classList.toggle('warn', s.tray.length >= s.capacity - 2);
  $('traySlots').innerHTML = Array.from(
    { length: s.capacity },
    (_, j) => `<div class="socket ${j < s.tray.length ? 'filled' : ''}">${j < s.tray.length ? screwArt(s.tray[j]) : ''}</div>`
  ).join('');
  const undoCost = getToolRefillCost('undo');
  const hintCost = getToolRefillCost('hint');
  const canBuyUndo = run.undos <= 0 && canSpendTokens(profile, undoCost);
  const canBuyHint = run.hints <= 0 && canSpendTokens(profile, hintCost);
  $('undoCount').textContent = run.undos > 0 ? i18n.t('left_n', { n: run.undos }) : `${undoCost} ${i18n.t('tokens')}`;
  $('hintCount').textContent = run.hints > 0 ? i18n.t('left_n', { n: run.hints }) : `${hintCost} ${i18n.t('tokens')}`;
  $('drillCount').textContent = s.capacity === CONFIG.traySize ? i18n.t('left_n', { n: 1 }) : i18n.t('used_lbl');
  $('undoBtn').disabled =
    (!canBuyUndo && run.undos <= 0) || typeof run.actions.at(-1) !== 'number' || s.status === 'won';
  $('hintBtn').disabled = (!canBuyHint && run.hints <= 0) || s.status !== 'playing';
  $('drillBtn').disabled = s.capacity !== CONFIG.traySize || s.status !== 'playing';
  if (run.difficulty === 'expert') {
    for (const id of ['undoBtn', 'hintBtn', 'drillBtn']) {
      $(id).disabled = true;
    }
    for (const id of ['undoCount', 'hintCount', 'drillCount']) {
      $(id).textContent = i18n.t('expert_tag');
    }
  }
}

function refreshGuide() {
  const text = profile.guide ? guideText(run) : '';
  $('trainingTip').hidden = !text;
  $('trainingTip').textContent = text;
}

function setNote(msg, kind = '') {
  $('note').textContent = msg;
  $('note').className = 'note' + (kind ? ' ' + kind : '');
}

async function removeBolt(id) {
  if (adBusy || busy || screen !== 'game' || modal || !run || run.state.status !== 'playing') {
    return;
  }
  const { level, state: before } = run;
  const q = level.screws[id];
  if (!q || has(before.mask, id)) {
    return;
  }
  if (!isExposed(level, before, id)) {
    setNote(
      stageLocked(level, before, q.plate)
        ? stageInfo(level, before).hint
        : 'This bolt is covered. Remove the upper plate first.',
      'bad'
    );
    return;
  }
  const n = applyRemoval(level, before, id);
  if (!n) {
    return;
  }
  busy = true;
  $('boardWrap').setAttribute('aria-busy', 'true');
  const currentRun = run;
  const from = renderer.bolts[id]?.getBoundingClientRect();
  const targetIndex = boxIndex(before, q.c);
  const destIndex = targetIndex >= 0 ? before.boxes[targetIndex].n : before.tray.length;
  const destSlot = (targetIndex >= 0 ? $('box' + targetIndex) : $('traySlots')).querySelectorAll(
    '.socket'
  )[destIndex];
  const dest = destSlot?.getBoundingClientRect();
  sound(profile, 'extract-' + q.type);
  setNote('Unscrewing ' + FASTENERS[q.type].name.toLowerCase() + ' fastener…');
  try {
    const lifted = await renderer.extract(run, id);
    if (run !== currentRun) {
      return;
    }
    run.state = n;
    run.actions.push(id);
    const comboStep = nextPrecisionCombo(run.streak || 0, targetIndex >= 0);
    run.streak = comboStep.streak;
    if (comboStep.bonus > 0) {
      run.comboBonus = (run.comboBonus || 0) + comboStep.bonus;
    }
    hinted = -1;
    const plateMotion = renderer.refresh(run, hinted, before);
    // Persist the completed order before a backgrounded animation can suspend.
    let winFirst = false;
    let winPrev = 0;
    if (n.status === 'won') {
      stopBlitzTimer();
      const campaign = mode() === 'campaign';
      winFirst = campaign && !profile.clears[level.index];
      winPrev = parts(profile);
      if (run.blitz) {
        run.blitzBonus = blitzTimeBonus(run.blitzLeftMs || 0);
      }
      const totalWinScore = n.score + (run.comboBonus || 0) + (run.blitzBonus || 0);
      if (campaign) {
        profile.clears[level.index] = Math.max(profile.clears[level.index] || 0, totalWinScore);
        profile.unlocked = Math.min(levels.length, Math.max(profile.unlocked, level.index + 2));
        if (!run.blitz) {
          profile.best = Math.max(profile.best, totalWinScore);
        }
      }
      run.award = recordEfficiency(profile, run);
      if (run.blitz) {
        profile.blitzBest = Math.max(profile.blitzBest || 0, totalWinScore);
        profile.blitzClears = (profile.blitzClears || 0) + 1;
      }
      const starsWon = efficiency(run);
      const earnedTokens = calculateWinTokens(starsWon, mode(), !!run.blitz);
      run.tokensEarned = earnedTokens;
      run.doubledTokens = false;
      profile.tokens = (profile.tokens || 0) + earnedTokens;
      saveProfile(profile);
    }
    if (!run.blitz) {
      saveRun(run);
    }
    // Finish the actual socket arrival before replacing a completed toolbox.
    await renderer.fly(q, lifted || from, dest);
    renderHUD();
    const seat = (targetIndex >= 0 ? $('box' + targetIndex) : $('traySlots')).querySelectorAll(
      '.socket'
    )[destIndex];
    if (seat?.classList.contains('filled') && !n.shipments.some((e) => e.index === targetIndex)) {
      seat.classList.add('socket-seat');
    }
    const motion = Promise.all([plateMotion, celebrateShipments(n.shipments)]);
    if (n.filled > before.filled) {
      sound(profile, 'box');
      vibrate(profile, 24);
      if (targetIndex >= 0) {
        $('box' + targetIndex).classList.add('box-pop');
      }
      setNote(
        `${n.filled - before.filled} toolbox${n.filled - before.filled > 1 ? 'es' : ''} shipped! New colors are ready.`,
        'good'
      );
    } else if (n.plates > before.plates) {
      sound(profile, 'plate');
      vibrate(profile, 18);
      setNote('Plate released! More bolts are exposed.', 'good');
    } else {
      sound(profile, 'remove');
      vibrate(profile, 8);
      setNote(
        targetIndex >= 0
          ? 'Bolt sorted. +10 points'
          : `No matching box. Bolt stored in waiting tray (${n.tray.length}/${n.capacity}).`,
        targetIndex >= 0 ? 'good' : ''
      );
    }
    const oldStage = stageInfo(level, before);
    const newStage = stageInfo(level, n);
    if (newStage && n.status === 'playing' && (oldStage.step !== newStage.step || oldStage.hint !== newStage.hint)) {
      setNote(newStage.hint, 'good');
    }
    syncMusic();
    if (n.status === 'won') {
      if (mode() === 'campaign' && run.difficulty !== 'expert') {
        frequency.complete();
      }
      const first = winFirst;
      const prev = winPrev;
      renderHUD();
      await motion;
      sound(profile, 'win');
      const current = run;
      resultTimer = setTimeout(() => {
        if (run === current && screen === 'game' && run.state.status === 'won') {
          showResult(true, first ? level.plates.length : 0, prev);
        }
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420);
    } else if (n.status === 'lost') {
      saveRun(run);
      await motion;
      sound(profile, 'fail');
      const current = run;
      resultTimer = setTimeout(() => {
        if (run === current && screen === 'game' && run.state.status === 'lost') {
          showResult(false);
        }
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
    } else {
      saveRun(run);
      await motion;
    }
  } finally {
    busy = false;
    $('boardWrap').removeAttribute('aria-busy');
    if (pausePending) {
      pausePending = false;
      pause();
    }
  }
}

function undo(salvageAdFree = false) {
  const isAdSalvage = salvageAdFree === true;
  const undoCost = getToolRefillCost('undo');
  const hasFree = run?.undos > 0;
  const canPay = !isAdSalvage && !hasFree && canSpendTokens(profile, undoCost);
  if (
    busy ||
    !run ||
    run.difficulty === 'expert' ||
    (!hasFree && !canPay && !isAdSalvage) ||
    typeof run.actions.at(-1) !== 'number' ||
    run.state.status === 'won'
  ) {
    return;
  }
  clearTimeout(resultTimer);
  run.actions.pop();
  if (hasFree) {
    run.undos--;
  } else if (canPay) {
    spendTokens(profile, undoCost);
    saveProfile(profile);
  }
  run.streak = 0;
  run.blitzTimedOut = false;
  run.state = replay(run.level, run.actions);
  closeModal();
  hinted = -1;
  renderer.build(run, hinted);
  renderHUD();
  if (!run.blitz) saveRun(run);
  else startBlitzTimer();
  sound(profile, 'tap');
  setNote('Last bolt restored. Try a different order.', 'good');
}

function hint() {
  const hintCost = getToolRefillCost('hint');
  const hasFree = run?.hints > 0;
  const canPay = !hasFree && canSpendTokens(profile, hintCost);
  if (
    busy ||
    !run ||
    run.difficulty === 'expert' ||
    modal ||
    (!hasFree && !canPay) ||
    run.state.status !== 'playing'
  ) {
    return;
  }
  const solution = solve(run.level, run.state);
  if (!solution?.length) {
    setNote('No solution found from here. Try Undo or Extra slot.', 'bad');
    return;
  }
  if (hasFree) {
    run.hints--;
  } else {
    spendTokens(profile, hintCost);
    saveProfile(profile);
  }
  hinted = solution[0];
  renderer.refresh(run, hinted);
  renderHUD();
  if (!run.blitz) saveRun(run);
  const q = run.level.screws[hinted];
  setNote('Hint: remove the highlighted ' + CONFIG.colors[q.c].name.toLowerCase() + ' bolt.', 'good');
  sound(profile, 'tap');
}

function drill() {
  if (
    busy ||
    !run ||
    run.difficulty === 'expert' ||
    modal ||
    run.state.status !== 'playing' ||
    run.state.capacity !== CONFIG.traySize
  ) {
    return;
  }
  run.state.capacity += CONFIG.extraSlots;
  run.actions.push('drill');
  saveRun(run);
  renderHUD();
  setNote('One extra waiting slot opened!', 'good');
  sound(profile, 'box');
}

$('board').addEventListener('click', (e) => {
  const q = e.target.closest('.screw');
  if (q) {
    removeBolt(Number(q.dataset.id));
  } else if (e.target.closest('.plate')) {
    setNote(
      (run && stageInfo(run.level, run.state)?.hint) || 'Tap a visible bolt head. Covered bolts must wait.'
    );
  }
});

$('board').addEventListener('keydown', (e) => {
  const q = e.target.closest('.screw');
  if (q && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    removeBolt(Number(q.dataset.id));
  }
});

function openModal(name, title, content, actions) {
  if (!modal) {
    previousFocus = document.activeElement;
  }
  modal = name;
  stopBlitzTimer();
  const d = $('dialog');
  d.replaceChildren();
  const h = document.createElement('h2');
  h.id = 'dialogTitle';
  h.textContent = title;
  d.append(h);
  if (typeof content === 'string') {
    const p = document.createElement('p');
    p.className = 'small';
    p.textContent = content;
    d.append(p);
  } else if (content) {
    d.append(content);
  }
  const buttons = document.createElement('div');
  buttons.className = 'actions';
  for (const a of actions) {
    const b = document.createElement('button');
    if (a.id) b.id = a.id;
    b.textContent = a.text;
    b.className = a.primary ? 'primary' : '';
    b.onclick = a.fn;
    buttons.append(b);
  }
  d.append(buttons);
  $('overlay').classList.add('open');
  $('app').inert = true;
  syncMusic();
  buttons.querySelector('button')?.focus();
}

function closeModal() {
  if (!modal) {
    return;
  }
  modal = null;
  $('overlay').classList.remove('open');
  $('app').inert = false;
  syncMusic();
  if (previousFocus?.isConnected) {
    previousFocus.focus({ preventScroll: true });
  }
  previousFocus = null;
  if (screen === 'game' && run?.blitz && run.state.status === 'playing' && !adBusy) {
    startBlitzTimer();
  }
}

function home() {
  if (busy) {
    return;
  }
  stopBlitzTimer();
  closeModal();
  if (run?.blitz) {
    run = restoreRun(profile);
  } else {
    saveRun(run);
  }
  showScreen('menu');
}

function pause() {
  if (adBusy) {
    return;
  }
  if (busy) {
    pausePending = true;
    return;
  }
  if (screen !== 'game' || modal || run?.state.status !== 'playing') {
    return;
  }
  if (!run?.blitz) {
    saveRun(run);
  }
  openModal('pause', i18n.t('paused_title'), i18n.t('paused_body'), [
    { text: i18n.t('resume'), primary: true, fn: closeModal },
    { text: i18n.t('restart_level'), fn: restartOrder },
    { text: i18n.t('settings'), fn: () => settings(true) },
    { text: i18n.t('save_home'), fn: home },
  ]);
}

function settings(fromPause = false) {
  const body = document.createElement('div');
  for (const [key, labelKey] of [
    ['sound', 'sound_effects'],
    ['music', 'workshop_music'],
    ['vibration', 'vibration'],
    ['guide', 'training_guidance'],
    ['highContrast', 'high_contrast_symbols'],
  ]) {
    const labelText = i18n.t(labelKey);
    const row = document.createElement('div');
    row.className = 'setting';
    const label = document.createElement('span');
    label.textContent = labelText;
    const b = document.createElement('button');
    function refresh() {
      b.textContent = profile[key] ? i18n.t('on_lbl') : i18n.t('off_lbl');
      b.classList.toggle('on', profile[key]);
      b.setAttribute('aria-pressed', String(profile[key]));
      b.setAttribute('aria-label', labelText);
    }
    refresh();
    b.onclick = () => {
      profile[key] = !profile[key];
      applyPreferences();

function applyI18nDOM() {
  for (const el of document.querySelectorAll('[data-i18n]')) {
    if (el.dataset.i18n === 'app_title' && el.tagName === 'H1' && i18n.getLanguage() === 'en') {
      el.innerHTML = 'RIVET &amp; <span>BOLT</span>';
    } else {
      el.textContent = i18n.t(el.dataset.i18n);
    }
  }
}
applyI18nDOM();
      if (run) {
        refreshGuide();
      }
      saveProfile(profile);
      refresh();
      syncMusic();
      if (key === 'sound' && profile.sound) {
        sound(profile, 'tap');
      }
      if (key === 'vibration' && profile.vibration) {
        vibrate(profile, 20);
      }
    };
    row.append(label, b);
    body.append(row);
  }

  const langRow = document.createElement('div');
  langRow.className = 'setting';
  const langLbl = document.createElement('span');
  langLbl.textContent = i18n.t('language');
  const langSelect = document.createElement('select');
  langSelect.id = 'langSelect';
  langSelect.className = 'lang-select';
  langSelect.setAttribute('aria-label', i18n.t('language'));
  for (const l of SUPPORTED_LANGUAGES) {
    const opt = document.createElement('option');
    opt.value = l.code;
    opt.textContent = l.label;
    opt.selected = (profile.language || 'en') === l.code;
    langSelect.append(opt);
  }
  langSelect.onchange = () => {
    profile.language = langSelect.value;
    i18n.setLanguage(profile.language);
    saveProfile(profile);
    applyI18nDOM();
    refreshMenu();
    if (run) renderHUD();
    settings(fromPause);
  };
  langRow.append(langLbl, langSelect);
  body.append(langRow);

  if (ads.enabled) {
    const b = document.createElement('button');
    b.className = 'settings-entry';
    b.textContent = i18n.t('ad_privacy_options');
    const notice = document.createElement('p');
    notice.className = 'small';
    notice.setAttribute('role', 'status');
    b.onclick = async () => {
      const ok = await adOperation(() => ads.privacy());
      if (body.isConnected) {
        notice.textContent = ok ? i18n.t('privacy_updated') : i18n.t('privacy_unavailable');
      }
    };
    body.append(b, notice);
  }

  const privacy = document.createElement('button');
  privacy.className = 'settings-entry';
  privacy.textContent = i18n.t('privacy_notice');
  privacy.onclick = () =>
    openModal(
      'privacy',
      i18n.t('privacy_notice'),
      'Rivet & Bolt stores your local guest profile, campaign progress, Workshop parts, custom puzzles, and settings on your device without login or a remote gameplay server. On Android, an app-scoped device key binds local saves (excluded from system backups), and Google Mobile Ads with UMP consent may process advertising identifiers, IP addresses, diagnostics, and ad interactions. Review regional choices via Ad privacy options or open the full Privacy Policy below.',
      [
        { text: i18n.t('full_privacy_policy'), fn: () => { window.location.assign('./privacy.html'); } },
        { text: i18n.t('back_to_settings'), primary: true, fn: () => settings(fromPause) },
      ]
    );
  body.append(privacy);

  openModal(fromPause ? 'pause-settings' : 'settings', i18n.t('settings'), body, [
    {
      text: i18n.t('done'),
      primary: true,
      fn: () => {
        closeModal();
        if (fromPause) {
          pause();
        }
      },
    },
  ]);
}

function refreshGuestProfile() {
  const id = profile.guestId;
  const t = totals(profile);
  $('guestName').textContent = 'Guest ' + id.slice(-6);
  $('guestId').textContent = id;
  $('guestClears').textContent = Object.keys(profile.clears).length + ' / ' + levels.length;
  $('guestBest').textContent = fmt(profile.best);
  $('guestParts').textContent = fmt(parts(profile));
  $('guestStars').textContent = fmt(t.stars);
  $('guestMachines').textContent =
    CONFIG.machines.filter((m) => parts(profile) >= m.parts).length + ' / ' + CONFIG.machines.length;
  $('guestExpert').textContent = Object.keys(profile.expert).length;
  $('guestSaveStatus').textContent = gameStorage.description();
  void gameStorage.flush().then(() => {
    if (screen === 'profile') {
      $('guestSaveStatus').textContent = gameStorage.description();
    }
  });
}

function showResult(win, newParts = 0, oldParts = 0) {
  const { level, state: s } = run;
  const body = document.createElement('div');
  const campaign = mode() === 'campaign';
  const daily = mode() === 'daily';
  const weekly = mode() === 'weekly';
  const showcase = mode() === 'showcase';
  const stars = win ? efficiency(run) : 0;
  const award = run.award || {};
  const newMachines =
    win && newParts
      ? CONFIG.machines.filter((m) => oldParts < m.parts && parts(profile) >= m.parts)
      : [];
  const totalScore = s.score + (run.comboBonus || 0) + (run.blitzBonus || 0);
  const best = run.blitz
    ? Math.max(profile.blitzBest || 0, totalScore)
    : campaign
      ? profile.best
      : daily
        ? profile.daily[run.date]?.score || 0
        : weekly
          ? profile.weekly[run.date]?.score || 0
          : totalScore;
  const tokensEarned = win ? run.tokensEarned || 0 : 0;

  const summary = win
    ? i18n.t('eff_summary', { bonus: Math.max(0, CONFIG.traySize - s.peak) * CONFIG.freeSlotBonus }) +
      (run.comboBonus ? i18n.t('combo_streak_bonus', { n: run.comboBonus }) : '') +
      (run.blitzBonus ? i18n.t('blitz_speed_bonus', { n: run.blitzBonus }) : '') +
      '.<br>' +
      (campaign
        ? newParts
          ? i18n.t('parts_recovered_msg', { n: newParts })
          : i18n.t('replay_parts_done')
        : daily
          ? award.newStamp
            ? i18n.t('daily_stamp_earned')
            : i18n.t('daily_replay_done')
          : weekly
            ? award.newStamp
              ? i18n.t('weekly_cert_earned')
              : i18n.t('weekly_replay_done')
            : showcase
              ? i18n.t('showcase_recorded')
              : i18n.t('design_validated')) +
      (tokensEarned > 0 ? i18n.t('tokens_earned_html', { n: run.doubledTokens ? tokensEarned * 2 : tokensEarned }) : '') +
      (award.newSeal ? i18n.t('gold_seal_earned') : '') +
      (campaign && run.difficulty === 'expert' ? i18n.t('expert_cert_recorded') : '') +
      (newMachines.length ? i18n.t('new_machine_assembled', { names: newMachines.map((m) => m.name).join(', ') }) : '')
    : run.blitzTimedOut
      ? i18n.t('blitz_timeout_body')
      : i18n.t('tray_full_body');

  body.innerHTML =
    `<div class="result-icon ${win ? '' : 'fail'}">${win ? '✓' : '!'}</div>` +
    (win
      ? `<div class="award-stars" aria-label="${stars} out of 3 stars">${starText(stars)}</div><p class="small rating-rule">${i18n.t('peak_tray_rule', { peak: s.peak, target: ratingTarget(level) })}</p>`
      : '') +
    `<div class="stats" style="margin:10px 0"><div class="stat"><small>${i18n.t('score_hdr')}</small><strong>${fmt(totalScore)}</strong></div><div class="stat"><small>${run.blitz ? i18n.t('blitz_best') : campaign ? i18n.t('best') : daily ? i18n.t('daily_best_lbl') : weekly ? i18n.t('weekly_best_lbl') : showcase ? i18n.t('showcase_score_lbl') : i18n.t('test_score_lbl')}</small><strong>${fmt(best)}</strong></div></div>` +
    `<p class="small" style="text-align:center">${summary}</p>`;

  if (newMachines.length) {
    const stage = document.createElement('div');
    stage.className = 'assembly-stage certified-stage';
    stage.innerHTML =
      newMachines.map((m) => machineAssembly(CONFIG.machines.indexOf(m))).join('') +
      `<div class="certified-label">${i18n.t('quality_passed')}</div>`;
    body.append(stage);
  }

  let actions = [];
  if (win) {
    if (tokensEarned > 0 && ads.enabled && !run.doubledTokens) {
      actions.push({
        text: i18n.t('double_win_ad', { n: tokensEarned }),
        fn: async () => {
          const ok = await adOperation(async () => {
            if (!ads.ready && !(await ads.initialize())) return false;
            return ads.request('reward', { sound: profile.music || profile.sound });
          });
          if (ok && run && !run.doubledTokens) {
            run.doubledTokens = true;
            profile.tokens = (profile.tokens || 0) + tokensEarned;
            saveProfile(profile);
            showResult(true, newParts, oldParts);
          }
        },
      });
    }
    actions.push({
      text: i18n.t('share_result'),
      id: 'shareResultBtn',
      fn: async () => {
        await shareOrderResult(totalScore, stars, level.name);
        setNote(i18n.t('share_copied'), 'good');
      },
    });
    if (campaign) {
      actions.push(
        {
          text: run.blitz ? i18n.t('next_blitz') : level.index < levels.length - 1 ? i18n.t('next_level') : i18n.t('play_again'),
          primary: true,
          fn: () => advanceCampaign(level),
        },
        {
          text: i18n.t('workshop'),
          fn: () => {
            if (run?.blitz) {
              run = restoreRun(profile);
            } else {
              run = null;
              saveRun(run);
            }
            closeModal();
            showScreen('workshop');
          },
        },
        { text: i18n.t('replay_level'), fn: restartOrder }
      );
    } else {
      actions.push(
        {
          text: daily ? i18n.t('daily_orders_btn') : weekly ? i18n.t('weekly_orders_btn') : showcase ? i18n.t('showcase_orders_btn') : i18n.t('back_to_editor'),
          primary: true,
          fn: () => {
            run = null;
            saveRun(run);
            closeModal();
            showScreen(daily ? 'daily' : weekly ? 'weekly' : showcase ? 'showcase' : 'editor');
          },
        },
        { text: i18n.t('replay_order'), fn: restartOrder }
      );
    }
  } else {
    if (!run.blitzTimedOut && run.difficulty !== 'expert' && typeof run.actions.at(-1) === 'number') {
      const salvageCost = getToolRefillCost('salvage');
      if (run.undos > 0) {
        actions.push({ text: i18n.t('undo_last_bolt'), primary: true, fn: () => undo(false) });
      } else {
        if (canSpendTokens(profile, salvageCost)) {
          actions.push({
            text: i18n.t('salvage_tokens', { n: salvageCost }),
            primary: true,
            fn: () => {
              if (spendTokens(profile, salvageCost)) {
                saveProfile(profile);
                undo(true);
              }
            },
          });
        }
        if (ads.enabled) {
          actions.push({
            text: i18n.t('salvage_ad'),
            primary: !canSpendTokens(profile, salvageCost),
            fn: async () => {
              const ok = await adOperation(async () => {
                if (!ads.ready && !(await ads.initialize())) return false;
                return ads.request('reward', { sound: profile.music || profile.sound });
              });
              if (ok) undo(true);
            },
          });
        }
      }
    }
    actions.push({ text: i18n.t('retry_level'), primary: actions.length === 0, fn: restartOrder });
  }
  actions.push({
    text: i18n.t('home_btn'),
    fn: () => {
      if (run?.blitz) {
        run = restoreRun(profile);
      } else {
        run = null;
        saveRun(run);
      }
      home();
    },
  });

  openModal(
    win ? 'win' : 'loss',
    win
      ? campaign
        ? level.index === levels.length - 1
          ? i18n.t('factory_complete')
          : run.blitz
            ? i18n.t('blitz_clear')
            : i18n.t('order_complete')
        : daily
          ? i18n.t('daily_complete')
          : weekly
            ? i18n.t('weekly_complete')
            : showcase
              ? i18n.t('showcase_complete')
              : i18n.t('test_complete')
      : run.blitzTimedOut
        ? i18n.t('blitz_timeout_title')
        : i18n.t('tray_full_title'),
    body,
    actions
  );
}

function help() {
  const body = document.createElement('div');
  body.innerHTML =
    '<p class="small">1. Tap exposed bolts to unscrew them. Threads lift out before sorting. A bolt under an upper plate cannot be removed.<br><br>2. Match bolt colors or symbols to the two active toolboxes. Three matching bolts ship a box; the next box opens automatically.<br><br>3. Unmatched bolts wait in the tray. They move into matching boxes when those open. If the tray reaches capacity after sorting, the order fails.<br><br>4. A plate with one remaining fastener pivots under gravity until it meets the frame or a steel guide post. Plates sharing a physical plane can block each other and swing again when the obstacle is released. Shaped plates may expose bolts through cutouts. Removing the last bolt releases the plate into the recovery chute, where detached pieces bounce and slide. Screw drives have distinct extraction animations; colors and symbols still determine sorting. Clear every plate and ship every bolt to win.<br><br>5. In sealed machinery (orders 17 and onward), remove the entire cover, service the internal carriers, then release the base. On Hydraulic Governor, the gear carrier retains the piston and spring banks until released. Generated orders 19 and onward add longer chains of retaining assemblies. Follow the highlighted accessible fasteners. The final screw of a component triggers its release motion.<br><br>6. Use Undo, Hint, or Extra slot if needed. No time limit. Score 10 per bolt, 60 per box, 30 per plate, and up to 100 bonus points for keeping the waiting tray clear. Each first-time clear recovers parts for your workshop.<br><br>7. Earn three stars by using no boosters and keeping peak waiting storage at or below the order’s reference target. Two stars require no extra slot and at most one above the target (maximum four). Every clear earns at least one star. Perfect clears award one gold seal; daily orders award one stamp per date. Custom test orders do not award permanent rewards.</p>';
  openModal('help', i18n.t('how_to_play'), body, [{ text: i18n.t('got_it'), primary: true, fn: closeModal }]);
}

function refreshFinishes() {
  const picked = selectedBench(profile);
  $('finishList').innerHTML = BENCHES.map(
    (b) =>
      `<button class="finish-card" data-finish="${b.id}" aria-pressed="${picked.id === b.id}" ${benchUnlocked(profile, b) ? '' : 'disabled'}><span class="finish-sample" style="--f1:${b.colors?.[0] || '#534539'};--f2:${b.colors?.[2] || '#201c1b'}"></span><span><b>${b.name}</b><small>${b.desc}</small><small>${picked.id === b.id ? 'Equipped' : benchUnlocked(profile, b) ? 'Select finish' : `Clear ${b.required} campaign orders`}</small></span></button>`
  ).join('');
  $('finishList')
    .querySelectorAll('[data-finish]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const f = BENCHES.find((x) => x.id === b.dataset.finish);
          if (benchUnlocked(profile, f)) {
            profile.bench = f.id;
            saveProfile(profile);
            refreshFinishes();
            sound(profile, 'tap');
          }
        })
    );
}

const showcaseArt = [
  'assets/images/showcase-1.svg',
  'assets/images/showcase-2.svg',
  'assets/images/showcase-3.svg',
  'assets/images/showcase-4.svg',
];

function refreshShowcase() {
  $('showcaseList').innerHTML = SHOWCASE.map(
    (l, i) =>
      `<button class="showcase-card" data-showcase="${i}"><img src="${showcaseArt[i]}" alt=""><span><b>${l.name}</b><small>${l.screws.length} fasteners · Handcrafted</small><small class="tile-stars">${starText(profile.showcase[l.index]?.stars || 0)}</small></span></button>`
  ).join('');
  $('showcaseList')
    .querySelectorAll('[data-showcase]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const l = SHOWCASE[+b.dataset.showcase];
          if (run?.kind === 'showcase' && run.level.index === l.index && run.state.status === 'playing') {
            resumeLevel();
          } else {
            chooseSpecial('showcase', l, {});
          }
        })
    );
}

$('finishesBtn').onclick = () => showScreen('finishes');
$('showcaseBtn').onclick = () => showScreen('showcase');
$('tokenPill')?.addEventListener('click', () => showScreen('daily'));
for (const seg of document.querySelectorAll('[data-bf-mode]')) {
  seg.addEventListener('click', () => {
    const nextMode = seg.dataset.bfMode;
    lobbyMode = nextMode;
    if (nextMode === 'expert' || nextMode === 'standard') {
      profile.difficulty = nextMode;
      saveProfile(profile);
    }
    refreshMenu();
  });
}
$('playBtn').onclick = () => {
  if (lobbyMode === 'blitz') {
    const idx = Object.keys(profile.clears).length === levels.length ? 0 : profile.unlocked - 1;
    startOrder(levels[idx], 'campaign', { difficulty: 'standard', blitz: true });
    return;
  }
  if (run && run.state.status === 'playing' && !run.blitz) {
    resumeLevel();
  } else {
    startLevel(Object.keys(profile.clears).length === levels.length ? 0 : profile.unlocked - 1);
  }
};
$('newOrderBtn')?.addEventListener('click', () => {
  const idx = Object.keys(profile.clears).length === levels.length ? 0 : profile.unlocked - 1;
  const freshFn = () =>
    lobbyMode === 'blitz'
      ? startOrder(levels[idx], 'campaign', { difficulty: 'standard', blitz: true })
      : startLevel(idx);
  if (run?.state.status === 'playing' && !run.blitz) {
    openModal('confirm', i18n.t('start_new_order_q'), i18n.t('unfinished_order_replaced'), [
      { text: i18n.t('start_order_btn'), primary: true, fn: freshFn },
      { text: i18n.t('cancel'), fn: closeModal },
    ]);
  } else {
    freshFn();
  }
});
$('dailyShiftClaimBtn')?.addEventListener('click', () => {
  const todayStr = dateKey();
  const res = claimShiftCheckin(profile, false, todayStr);
  if (res.coinsAwarded > 0) {
    saveProfile(profile);
    sound(profile, 'box');
    refreshDaily();
    refreshMenu();
  }
});
$('dailyShiftAdBtn')?.addEventListener('click', async () => {
  const todayStr = dateKey();
  if (!canClaimShiftCheckin(profile, todayStr)) return;
  const ok = await adOperation(async () => {
    if (!ads.ready && !(await ads.initialize())) return false;
    return ads.request('reward', { sound: profile.music || profile.sound });
  });
  if (ok) {
    const res = claimShiftCheckin(profile, true, todayStr);
    if (res.coinsAwarded > 0) {
      saveProfile(profile);
      sound(profile, 'win');
      refreshDaily();
      refreshMenu();
    }
  }
});
$('levelsBtn').onclick = () => {
  selectedChapter = null;
  showScreen('levels');
};
$('difficultySelect').onchange = () => {
  profile.difficulty = $('difficultySelect').value;
  lobbyMode = profile.difficulty;
  saveProfile(profile);
  refreshMenu();
};
$('weeklyBtn').onclick = () => showScreen('weekly');
$('weeklyPlay').onclick = () => {
  refreshWeekly();
  if ($('weeklyPlay').disabled) {
    return;
  }
  const { date, level } = currentWeekly;
  if (run?.kind === 'weekly' && run.date === date && run.state.status === 'playing') {
    resumeLevel();
  } else {
    chooseSpecial('weekly', level, { date });
  }
};
$('workshopBtn').onclick = () => showScreen('workshop');
$('dailyBtn').onclick = () => showScreen('daily');
$('achievementsBtn').onclick = () => showScreen('achievements');
$('editorBtn').onclick = () => showScreen('editor');
$('dailyPlay').onclick = () => {
  refreshDaily();
  if ($('dailyPlay').disabled) {
    return;
  }
  const { date, level } = currentDaily;
  if (run?.kind === 'daily' && run.date === date && run.state.status === 'playing') {
    resumeLevel();
  } else {
    chooseSpecial('daily', level, { date });
  }
};
$('settingsBtn').onclick = () => settings();
$('profileBtn').onclick = () => showScreen('profile');
$('helpBtn').onclick = help;
$('pauseBtn').onclick = pause;
$('undoBtn').onclick = () => undo(false);
$('hintBtn').onclick = hint;
$('drillBtn').onclick = drill;
document.querySelectorAll('[data-home]').forEach((b) => (b.onclick = home));

document.addEventListener('keydown', (e) => {
  if (adBusy) {
    e.preventDefault();
    return;
  }
  if (e.key === 'Tab' && modal) {
    const buttons = [...$('dialog').querySelectorAll('button:not(:disabled)')];
    if (e.shiftKey && document.activeElement === buttons[0]) {
      e.preventDefault();
      buttons.at(-1)?.focus();
    } else if (!e.shiftKey && document.activeElement === buttons.at(-1)) {
      e.preventDefault();
      buttons[0]?.focus();
    }
    return;
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (modal === 'pause-settings') {
      closeModal();
      pause();
    } else if (modal === 'win' || modal === 'loss') {
      return;
    } else if (modal) {
      closeModal();
    } else if (screen === 'game') {
      pause();
    } else if (screen !== 'menu' && screen !== 'splash') {
      home();
    }
  } else if (screen === 'game' && !modal) {
    if (e.key.toLowerCase() === 'h') {
      hint();
    }
    if (e.key.toLowerCase() === 'u') {
      undo(false);
    }
  }
});

document.addEventListener('visibilitychange', () => {
  syncMusic();
  if (document.hidden) {
    saveRun(run);
    if (screen === 'game' && !modal && !adBusy) {
      pause();
    }
    suspendAudio();
  }
});
window.addEventListener('pagehide', () => {
  music.update(profile.music, false);
  saveRun(run);
});
window.addEventListener('blur', () => {
  music.update(profile.music, false);
  suspendAudio();
});
window.addEventListener('focus', syncMusic);
window.addEventListener('pageshow', syncMusic);

networkGate = createNetworkGate({
  appName: 'Rivet & Bolt',
  canRestoreApp: () => !modal && !adBusy,
  isBusy: () => adBusy,
  onOffline() {
    saveProfile(profile);
    saveRun(run);
    void gameStorage.flush();
    suspendAudio();
    $('overlay').inert = true;
    if (!adBusy && screen === 'game' && !modal) {
      pause();
    }
    syncMusic();
  },
  onOnline() {
    $('overlay').inert = adBusy;
    if (screen !== 'splash' && ads.enabled && (!adStarted || !ads.ready)) {
      adStarted = true;
      void adOperation(() => ads.initialize());
    }
    syncMusic();
  },
});

document
  .querySelectorAll('.logo-slot')
  .forEach((el) => (el.innerHTML = '<img class="logo" src="assets/images/launcher-mark.svg" alt="">'));
const startupReady = networkGate.ensureReady();
Promise.all([
  new Promise((resolve) => setTimeout(resolve, CONFIG.splashMs)),
  startupReady,
]).then(() => {
  if (screen === 'splash') {
    showScreen('menu');
  }
});
$('skipIntro').onclick = () => {
  if (screen === 'splash') {
    void startupReady.then(() => {
      if (screen === 'splash') {
        showScreen('menu');
      }
    });
  }
};

// Advertising changes neither puzzle rules nor rewards for completed orders.
function refreshAdHint() {
  const b = $('adHintBtn');
  b.hidden = !(
    ads.enabled &&
    run?.kind !== 'custom' &&
    run?.difficulty !== 'expert' &&
    run?.hints === 0 &&
    !run?.adHintUsed &&
    run?.state.status === 'playing'
  );
  b.disabled = adBusy;
}

async function adOperation(fn) {
  if (adBusy) {
    return false;
  }
  adBusy = true;
  const app = $('app');
  const overlay = $('overlay');
  const status = $('adWait');
  const focus = document.activeElement;
  app.inert = true;
  overlay.inert = true;
  status.hidden = false;
  status.focus();
  syncMusic();
  suspendAudio();
  saveRun(run);
  try {
    return await fn();
  } catch {
    return false;
  } finally {
    adBusy = false;
    app.inert = !!modal;
    overlay.inert = false;
    status.hidden = true;
    syncMusic();
    if (focus?.isConnected) {
      focus.focus({ preventScroll: true });
    }
    if (run && screen === 'game') {
      refreshAdHint();
    }
    if (!nativeActive || document.hidden) {
      pause();
    }
  }
}

async function rewardedHint() {
  if (
    busy ||
    adBusy ||
    modal ||
    screen !== 'game' ||
    run?.hints !== 0 ||
    run.adHintUsed ||
    run.difficulty === 'expert' ||
    mode() === 'custom' ||
    run.state.status !== 'playing'
  ) {
    return;
  }
  const current = run;
  const solution = solve(run.level, run.state);
  if (!solution?.length) {
    setNote('No solution found. Try Undo or restart.', 'bad');
    return;
  }
  const ok = await adOperation(async () => {
    if (!ads.ready && !(await ads.initialize())) {
      return false;
    }
    return ads.request('reward', { sound: profile.music || profile.sound });
  });
  if (run !== current) {
    return;
  }
  if (ok) {
    run.adHintUsed = true;
    hinted = solution[0];
    saveRun(run);
    renderer.refresh(run, hinted);
    renderHUD();
    setNote('Ad reward: remove the highlighted bolt.', 'good');
  } else {
    setNote('Ad unavailable or not completed. No reward granted.', 'bad');
  }
}

async function advanceCampaign(level) {
  if (adBusy || busy) {
    return;
  }
  const current = run;
  if (
    run.difficulty !== 'expert' &&
    ads.available() &&
    frequency.eligible(Date.now(), ads.lastReward)
  ) {
    const shown = await adOperation(() =>
      ads.request('interstitial', { sound: profile.music || profile.sound })
    );
    if (shown) {
      frequency.shown(Date.now());
    }
  }
  if (run === current) {
    startOrder(levels[level.index < levels.length - 1 ? level.index + 1 : 0], 'campaign', {
      difficulty: run.difficulty || 'standard',
      blitz: !!run.blitz,
    });
  }
}

$('adHintBtn').onclick = () =>
  openModal(
    'ad-hint',
    'Optional rewarded ad',
    'Watch an ad to reveal one recommended bolt. This bonus is limited to once per attempt.',
    [
      {
        text: 'Watch ad · 1 hint',
        primary: true,
        fn: () => {
          closeModal();
          void rewardedHint();
        },
      },
      { text: 'No thanks', fn: closeModal },
    ]
  );

wireAndroid({
  onActive(active) {
    nativeActive = active;
    ads.active = active;
    if (!active) {
      saveProfile(profile);
      saveRun(run);
      void gameStorage.flush();
      suspendAudio();
      if (!adBusy && screen === 'game' && !modal) {
        pause();
      }
    }
    syncMusic();
  },
  onBack() {
    if (networkGate?.blocked || adBusy) {
      return;
    }
    if (busy) {
      pausePending = true;
      return;
    }
    if (screen === 'splash') {
      showScreen('menu');
      return;
    }
    if (modal === 'win' || modal === 'loss') {
      run = null;
      saveRun(run);
      home();
      return;
    }
    if (modal === 'pause-settings' || modal === 'privacy') {
      closeModal();
      if (screen === 'game') {
        pause();
      }
      return;
    }
    if (modal) {
      closeModal();
      return;
    }
    if (screen === 'game') {
      pause();
      return;
    }
    if (screen !== 'menu') {
      home();
      return;
    }
    openModal('exit', 'Exit Rivet & Bolt?', 'Your progress is saved.', [
      { text: 'Keep playing', primary: true, fn: closeModal },
      {
        text: 'Exit game',
        fn: () => {
          saveProfile(profile);
          saveRun(run);
          closeModal();
          void gameStorage.flush().finally(exitAndroid);
        },
      },
    ]);
  },
});
