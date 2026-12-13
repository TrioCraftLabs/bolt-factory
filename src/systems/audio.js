let audio = null;
let masterBus = null;

// Reuse short mechanical noise textures rather than allocating a new sample on every removal.
const textures = new Map();

const getMasterBus = (a) => {
  if (masterBus && masterBus.context === a) {
    return masterBus;
  }
  if (typeof a.createDynamicsCompressor === 'function' && typeof a.createGain === 'function') {
    const comp = a.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 6;
    comp.ratio.value = 4;
    comp.attack.value = 0.002;
    comp.release.value = 0.09;
    const g = a.createGain();
    g.gain.value = 0.92;
    comp.connect(g).connect(a.destination);
    masterBus = comp;
    return masterBus;
  }
  return a.destination;
};

function mechanicalTexture(a, kind) {
  if (textures.has(kind)) {
    return textures.get(kind);
  }
  const extraction = kind.startsWith('extract');
  const duration = extraction ? 0.37 : 0.18;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * duration), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / a.sampleRate;
    const decay = Math.pow(1 - i / data.length, 2);
    const freq = kind === 'extract-torx' ? 84 : kind === 'extract-hex' ? 65 : 49;
    data[i] =
      (Math.random() * 2 - 1) *
      decay *
      (extraction ? 0.35 + 0.65 * Math.pow(Math.sin(t * 2 * Math.PI * freq), 4) : 0.7);
  }
  textures.set(kind, buffer);
  return buffer;
}

const getAudio = () => {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) {
    return null;
  }
  audio ||= new C();
  if (audio.state === 'suspended') {
    audio.resume().catch(() => {});
  }
  return audio;
};

export function sound(profile, kind) {
  if (!profile.sound || document.hidden) {
    return;
  }
  try {
    const a = getAudio();
    if (!a) {
      return;
    }
    const isExtract = kind.startsWith('extract');
    const notes = {
      tap: [310],
      extract: [185, 215, 245, 280, 340],
      'extract-cross': [185, 215, 245, 280, 340],
      'extract-hex': [170, 190, 215, 240, 270, 300],
      'extract-torx': [250, 270, 295, 315, 345, 375, 400],
      'extract-slot': [140, 200, 255, 320],
      remove: [480, 620],
      box: [523, 659, 880],
      contact: [720, 425, 230],
      plate: [155, 90],
      gear: [420, 360, 280],
      bearing: [650, 510, 410],
      piston: [170, 230, 160],
      spring: [400, 260, 340],
      win: [523, 659, 784, 1047],
      fail: [260, 180],
    }[kind] || [360];
      if (a) {
        masterBus = null;
      }
    const now = a.currentTime;
    const dest = getMasterBus(a);
    for (let i = 0; i < notes.length; i++) {
      const t = now + i * (isExtract ? 0.075 : 0.065);
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = isExtract || ['plate', 'contact'].includes(kind) ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(notes[i], t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(isExtract ? 0.15 : 0.22, t + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + 0.115);
    }
    if (isExtract || ['plate', 'contact', 'box'].includes(kind)) {
      const src = a.createBufferSource();
      const filter = a.createBiquadFilter();
      const gain = a.createGain();
      src.buffer = mechanicalTexture(a, kind);
      filter.type = 'bandpass';
      filter.frequency.value = isExtract
        ? 1800
        : kind === 'contact'
          ? 2400
          : kind === 'box'
            ? 1100
            : 430;
      filter.Q.value = kind === 'contact' ? 2.2 : 1;
      gain.gain.value = isExtract ? 0.26 : 0.20;
      src.connect(filter).connect(gain).connect(dest);
      src.start();
    }
  } catch {}
}

export function vibrate(profile, ms) {
  if (profile.vibration) {
    try {
      navigator.vibrate?.(ms);
    } catch {}
  }
}

export function suspendAudio() {
  audio?.suspend().catch(() => {});
}
