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
import { LevelEditor } from './editor.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('en-US');

let profile = ensureGuest(loadProfile());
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

function refreshMenu() {
  $('difficultySelect').value = profile.difficulty;
  const t = totals(profile);
  $('menuAwards').textContent = `${t.stars} stars · ${t.seals} gold seals · ${t.stamps} daily stamps`;
  $('menuBest').textContent = fmt(profile.best);
  $('menuParts').textContent = parts(profile);
  const count = Object.keys(profile.clears).length;
  $('menuClears').textContent = count + ' / ' + levels.length + ' orders';
  const pageStart = Math.max(0, Math.floor((profile.unlocked - 1) / 30) * 30);
  $('menuOrders').innerHTML = levels
    .slice(pageStart, pageStart + 30)
    .map(
      (l) =>
        `<span class="${profile.clears[l.index] ? 'done' : l.index === profile.unlocked - 1 ? 'current' : ''}">${profile.clears[l.index] ? '✓' : l.index + 1}</span>`
    )
    .join('');
  const next = CONFIG.machines.find((m) => parts(profile) < m.parts);
  $('menuNextMachine').textContent = next
    ? 'Next machine: ' + next.name + ' · ' + parts(profile) + '/' + next.parts + ' parts'
    : 'All workshop machines assembled!';
  $('playBtn').textContent =
    run && run.state.status === 'playing'
      ? 'Continue ' +
        (mode() === 'campaign'
          ? 'level ' + (run.level.index + 1)
          : mode() === 'daily'
            ? 'daily order'
            : mode() === 'weekly'
              ? 'weekly order'
              : mode() === 'showcase'
                ? 'showcase order'
                : 'custom order')
      : Object.keys(profile.clears).length === levels.length
        ? 'Play again'
        : 'Play level ' + profile.unlocked;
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
  $('partsPill').textContent = p + ' parts';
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
  void networkGate?.check();
  clearTimeout(resultTimer);
  closeModal();
  run = {
    level,
    state: initialModel(level),
    actions: [],
    undos: CONFIG.undos,
    hints: CONFIG.hints,
    kind,
    difficulty: 'standard',
    ...meta,
  };
  hinted = -1;
  saveRun(run);
  showScreen('game');
  renderer.build(run, hinted);
  renderHUD();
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
  });
}

function chooseSpecial(kind, level, meta) {
  if (run?.state.status === 'playing') {
    openModal('confirm', 'Start a new order?', 'Your unfinished order will be replaced.', [
      { text: 'Start order', primary: true, fn: () => startOrder(level, kind, meta) },
      { text: 'Cancel', fn: closeModal },
    ]);
  } else {
    startOrder(level, kind, meta);
  }
}

let currentDaily = null;

function refreshDaily() {
  const date = dateKey();
  $('dailyDate').textContent = date;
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
        ? 'Continue daily order'
        : old
          ? 'Replay daily order'
          : 'Start daily order';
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
        ? 'Continue weekly order'
        : old
          ? 'Replay weekly order'
          : 'Start weekly order';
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
    openModal('confirm', 'Start a new order?', 'Your unfinished order will be replaced.', [
      { text: 'Start level ' + (i + 1), primary: true, fn: () => startLevel(i) },
      { text: 'Cancel', fn: closeModal },
    ]);
  } else {
    startLevel(i);
  }
}

function renderHUD() {
  refreshAdHint();
  refreshGuide();
  const { level, state: s } = run;
  $('score').textContent = fmt(s.score);
  $('boltsLeft').textContent = level.screws.length - s.removed;
  $('boxesFilled').textContent = s.filled + '/' + level.queue.length;
  $('gameTitle').textContent =
    mode() === 'weekly'
      ? 'Weekly order'
      : mode() === 'daily'
        ? 'Daily order'
        : mode() === 'custom'
          ? 'Test order'
          : mode() === 'showcase'
            ? 'Showcase'
            : 'Level ' + String(level.index + 1).padStart(2, '0');
  $('levelName').textContent =
    level.name +
    (mode() === 'campaign' ? ' · ' + chapterFor(level.index).name : '') +
    (run.difficulty === 'expert' ? ' · Expert' : '');
  $('perfectTarget').textContent = `3★: tray peak ≤${ratingTarget(level)}, no tools`;
  $('bestPill').textContent =
    mode() === 'custom'
      ? 'DESIGN TEST'
      : mode() === 'showcase'
        ? 'SHOWCASE'
        : mode() === 'weekly'
          ? 'WEEKLY ' + fmt(profile.weekly[run.date]?.score || 0)
          : mode() === 'daily'
            ? 'DAILY ' + fmt(profile.daily[run.date]?.score || 0)
            : 'BEST ' + fmt(profile.best);
  const stage = stageInfo(level, s);
  $('benchLabel').textContent = stage ? `STAGE ${stage.step}/3 · ${stage.name}` : 'DISASSEMBLY BENCH';
  $('plateCount').textContent = level.plates.length - s.plates + ' plates';
  $('boxes').innerHTML = s.boxes
    .map((b, i) => {
      if (!b) {
        return `<div class="toolbox closed" id="box${i}"><div class="box-title">SHIPPED ✓</div><div class="slots">${'<div class="socket"></div>'.repeat(3)}</div></div>`;
      }
      const v = CONFIG.colors[b.c];
      return `<div class="toolbox" id="box${i}" style="--c:${v.fill};--bg:${v.light}"><div class="box-title"><span><b class="color-key">${v.symbol}</b> ${v.name.toUpperCase()}</span><span>${b.n}/3</span></div><div class="slots">${Array.from({ length: CONFIG.boxSize }, (_, j) => `<div class="socket ${j < b.n ? 'filled' : ''}">${j < b.n ? screwArt(b.c) : ''}</div>`).join('')}</div></div>`;
    })
    .join('');
  const upcoming = level.queue.slice(s.next);
  $('queue').innerHTML =
    'NEXT BOXES ' +
    (upcoming.length
      ? upcoming
          .map(
            (c) =>
              `<span class="queue-chip" title="${CONFIG.colors[c].name}" style="background:${CONFIG.colors[c].fill}">${CONFIG.colors[c].symbol}</span>`
          )
          .join('')
      : '· Final shipment');
  $('trayCount').textContent = s.tray.length + ' / ' + s.capacity;
  $('tray').classList.toggle('warn', s.tray.length >= s.capacity - 2);
  $('traySlots').innerHTML = Array.from(
    { length: s.capacity },
    (_, j) => `<div class="socket ${j < s.tray.length ? 'filled' : ''}">${j < s.tray.length ? screwArt(s.tray[j]) : ''}</div>`
  ).join('');
  $('undoCount').textContent = run.undos + ' left';
  $('hintCount').textContent = run.hints + ' left';
  $('drillCount').textContent = s.capacity === CONFIG.traySize ? '1 left' : 'Used';
  $('undoBtn').disabled =
    run.undos <= 0 || typeof run.actions.at(-1) !== 'number' || s.status === 'won';
  $('hintBtn').disabled = run.hints <= 0 || s.status !== 'playing';
  $('drillBtn').disabled = s.capacity !== CONFIG.traySize || s.status !== 'playing';
  if (run.difficulty === 'expert') {
    for (const id of ['undoBtn', 'hintBtn', 'drillBtn']) {
      $(id).disabled = true;
    }
    for (const id of ['undoCount', 'hintCount', 'drillCount']) {
      $(id).textContent = 'Expert';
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
    hinted = -1;
    const plateMotion = renderer.refresh(run, hinted, before);
    if (mode() === 'campaign' && n.status !== 'won' && n.score > profile.best) {
      profile.best = n.score;
      saveProfile(profile);
    }
    // Persist the completed order before a backgrounded animation can suspend.
    let winFirst = false;
    let winPrev = 0;
    if (n.status === 'won') {
      const campaign = mode() === 'campaign';
      winFirst = campaign && !profile.clears[level.index];
      winPrev = parts(profile);
      if (campaign) {
        profile.clears[level.index] = Math.max(profile.clears[level.index] || 0, n.score);
        profile.unlocked = Math.min(levels.length, Math.max(profile.unlocked, level.index + 2));
        profile.best = Math.max(profile.best, n.score);
      }
      run.award = recordEfficiency(profile, run);
      saveProfile(profile);
    }
    saveRun(run);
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

function undo() {
  if (
    busy ||
    !run ||
    run.difficulty === 'expert' ||
    run.undos <= 0 ||
    typeof run.actions.at(-1) !== 'number' ||
    run.state.status === 'won'
  ) {
    return;
  }
  clearTimeout(resultTimer);
  run.actions.pop();
  run.undos--;
  run.state = replay(run.level, run.actions);
  closeModal();
  hinted = -1;
  renderer.build(run, hinted);
  renderHUD();
  saveRun(run);
  sound(profile, 'tap');
  setNote('Last bolt restored. Try a different order.', 'good');
}

function hint() {
  if (busy || !run || run.difficulty === 'expert' || modal || run.hints <= 0 || run.state.status !== 'playing') {
    return;
  }
  const solution = solve(run.level, run.state);
  if (!solution?.length) {
    setNote('No solution found from here. Try Undo or Extra slot.', 'bad');
    return;
  }
  run.hints--;
  hinted = solution[0];
  renderer.refresh(run, hinted);
  renderHUD();
  saveRun(run);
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
}

function home() {
  if (busy) {
    return;
  }
  closeModal();
  saveRun(run);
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
  saveRun(run);
  openModal('pause', 'Paused', 'Your factory order is saved.', [
    { text: 'Resume', primary: true, fn: closeModal },
    { text: 'Restart level', fn: restartOrder },
    { text: 'Settings', fn: () => settings(true) },
    { text: 'Save & home', fn: home },
  ]);
}

function settings(fromPause = false) {
  const body = document.createElement('div');
  for (const [key, name] of [
    ['sound', 'Sound effects'],
    ['music', 'Workshop music'],
    ['vibration', 'Vibration'],
    ['guide', 'Training guidance'],
    ['highContrast', 'High-contrast bolt symbols'],
  ]) {
    const row = document.createElement('div');
    row.className = 'setting';
    const label = document.createElement('span');
    label.textContent = name;
    const b = document.createElement('button');
    function refresh() {
      b.textContent = profile[key] ? 'On' : 'Off';
      b.classList.toggle('on', profile[key]);
      b.setAttribute('aria-pressed', String(profile[key]));
      b.setAttribute('aria-label', name);
    }
    refresh();
    b.onclick = () => {
      profile[key] = !profile[key];
      applyPreferences();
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

  if (ads.enabled) {
    const b = document.createElement('button');
    b.className = 'settings-entry';
    b.textContent = 'Ad privacy options';
    const notice = document.createElement('p');
    notice.className = 'small';
    notice.setAttribute('role', 'status');
    b.onclick = async () => {
      const ok = await adOperation(() => ads.privacy());
      if (body.isConnected) {
        notice.textContent = ok
          ? 'Privacy choices updated.'
          : 'No privacy form available or ads are not permitted.';
      }
    };
    body.append(b, notice);
  }

  const privacy = document.createElement('button');
  privacy.className = 'settings-entry';
  privacy.textContent = 'Privacy notice';
  privacy.onclick = () =>
    openModal(
      'privacy',
      'Privacy notice',
      'An automatic local guest profile stores a random player ID and game progress. No login or online game account is created. Android may back up or transfer the profile if system settings permit. The app-scoped Android ID is used only for local save binding and is excluded from system-backup snapshots. Android test ads use Google Mobile Ads and UMP, which may process device identifiers, IP addresses and ad interactions. Browser play does not request ads. Use Ad privacy options when available. This is a development build; a complete publisher privacy policy is required before release.',
      [{ text: 'Back to settings', primary: true, fn: () => settings(fromPause) }]
    );
  body.append(privacy);

  openModal(fromPause ? 'pause-settings' : 'settings', 'Settings', body, [
    {
      text: 'Done',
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
  const best = campaign
    ? profile.best
    : daily
      ? profile.daily[run.date]?.score || 0
      : weekly
        ? profile.weekly[run.date]?.score || 0
        : s.score;

  const summary = win
    ? `All bolts shipped! +${Math.max(0, CONFIG.traySize - s.peak) * CONFIG.freeSlotBonus} efficiency bonus.<br>` +
      (campaign
        ? newParts
          ? `+${newParts} machine parts recovered.`
          : 'Replay complete. Parts already collected.'
        : daily
          ? award.newStamp
            ? 'Dispatch stamp earned!'
            : 'Daily order replay complete.'
          : weekly
            ? award.newStamp
              ? 'Weekly certificate earned!'
              : 'Weekly replay complete.'
            : showcase
              ? 'Showcase result recorded. No campaign parts.'
              : 'Design validated in play. No campaign rewards.') +
      (award.newSeal ? '<br>Gold seal earned!' : '') +
      (campaign && run.difficulty === 'expert' ? '<br>Expert certification recorded.' : '') +
      (newMachines.length ? '<br>New machine assembled: ' + newMachines.map((m) => m.name).join(', ') + '!' : '')
    : 'Waiting tray is full. Plan your next attempt carefully.';

  body.innerHTML =
    `<div class="result-icon ${win ? '' : 'fail'}">${win ? '✓' : '!'}</div>` +
    (win
      ? `<div class="award-stars" aria-label="${stars} out of 3 stars">${starText(stars)}</div><p class="small rating-rule">Peak tray: ${s.peak} · Perfect target: ${ratingTarget(level)} or less, no boosters.</p>`
      : '') +
    `<div class="stats" style="margin:10px 0"><div class="stat"><small>Score</small><strong>${fmt(s.score)}</strong></div><div class="stat"><small>${campaign ? 'Best' : daily ? 'Daily best' : weekly ? 'Weekly best' : showcase ? 'Showcase score' : 'Test score'}</small><strong>${fmt(best)}</strong></div></div>` +
    `<p class="small" style="text-align:center">${summary}</p>`;

  if (newMachines.length) {
    const stage = document.createElement('div');
    stage.className = 'assembly-stage certified-stage';
    stage.innerHTML =
      newMachines.map((m) => machineAssembly(CONFIG.machines.indexOf(m))).join('') +
      '<div class="certified-label">✓ QUALITY INSPECTION PASSED</div>';
    body.append(stage);
  }

  let actions = [];
  if (win) {
    if (campaign) {
      actions = [
        { text: level.index < levels.length - 1 ? 'Next level' : 'Play again', primary: true, fn: () => advanceCampaign(level) },
        {
          text: 'Workshop',
          fn: () => {
            run = null;
            closeModal();
            showScreen('workshop');
          },
        },
        { text: 'Replay level', fn: restartOrder },
      ];
    } else {
      actions = [
        {
          text: daily ? 'Daily orders' : weekly ? 'Weekly orders' : showcase ? 'Showcase orders' : 'Back to editor',
          primary: true,
          fn: () => {
            run = null;
            saveRun(run);
            closeModal();
            showScreen(daily ? 'daily' : weekly ? 'weekly' : showcase ? 'showcase' : 'editor');
          },
        },
        { text: 'Replay order', fn: restartOrder },
      ];
    }
  } else {
    if (run.difficulty !== 'expert' && run.undos > 0 && typeof run.actions.at(-1) === 'number') {
      actions.push({ text: 'Undo last bolt', primary: true, fn: undo });
    }
    actions.push({ text: 'Retry level', primary: actions.length === 0, fn: restartOrder });
  }
  actions.push({
    text: 'Home',
    fn: () => {
      run = null;
      saveRun(run);
      home();
    },
  });

  openModal(
    win ? 'win' : 'loss',
    win
      ? campaign
        ? level.index === levels.length - 1
          ? 'Factory complete!'
          : 'Order complete!'
        : daily
          ? 'Daily order complete!'
          : weekly
            ? 'Weekly order complete!'
            : showcase
              ? 'Showcase complete!'
              : 'Test order complete!'
      : 'Tray full — Game over',
    body,
    actions
  );
}

function help() {
  const body = document.createElement('div');
  body.innerHTML =
    '<p class="small">1. Tap exposed bolts to unscrew them. Threads lift out before sorting. A bolt under an upper plate cannot be removed.<br><br>2. Match bolt colors or symbols to the two active toolboxes. Three matching bolts ship a box; the next box opens automatically.<br><br>3. Unmatched bolts wait in the tray. They move into matching boxes when those open. If the tray reaches capacity after sorting, the order fails.<br><br>4. A plate with one remaining fastener pivots under gravity until it meets the frame or a steel guide post. Plates sharing a physical plane can block each other and swing again when the obstacle is released. Shaped plates may expose bolts through cutouts. Removing the last bolt releases the plate into the recovery chute, where detached pieces bounce and slide. Screw drives have distinct extraction animations; colors and symbols still determine sorting. Clear every plate and ship every bolt to win.<br><br>5. In sealed machinery (orders 17 and onward), remove the entire cover, service the internal carriers, then release the base. On Hydraulic Governor, the gear carrier retains the piston and spring banks until released. Generated orders 19 and onward add longer chains of retaining assemblies. Follow the highlighted accessible fasteners. The final screw of a component triggers its release motion.<br><br>6. Use Undo, Hint, or Extra slot if needed. No time limit. Score 10 per bolt, 60 per box, 30 per plate, and up to 100 bonus points for keeping the waiting tray clear. Each first-time clear recovers parts for your workshop.<br><br>7. Earn three stars by using no boosters and keeping peak waiting storage at or below the order’s reference target. Two stars require no extra slot and at most one above the target (maximum four). Every clear earns at least one star. Perfect clears award one gold seal; daily orders award one stamp per date. Custom test orders do not award permanent rewards.</p>';
  openModal('help', 'How to play', body, [{ text: 'Got it', primary: true, fn: closeModal }]);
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
$('playBtn').onclick = () =>
  run && run.state.status === 'playing'
    ? resumeLevel()
    : startLevel(Object.keys(profile.clears).length === levels.length ? 0 : profile.unlocked - 1);
$('levelsBtn').onclick = () => {
  selectedChapter = null;
  showScreen('levels');
};
$('difficultySelect').onchange = () => {
  profile.difficulty = $('difficultySelect').value;
  saveProfile(profile);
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
$('undoBtn').onclick = undo;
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
      undo();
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
  appName: 'Bolt Factory',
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
    openModal('exit', 'Exit Bolt Factory?', 'Your progress is saved.', [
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
