import { CONFIG } from '../config.js';

// A single looping media element. Playback requires a real gesture and respects screen state.
export class WorkshopMusic {
  constructor(element) {
    this.element = element;
    this.enabled = true;
    this.wanted = false;
    this.unlocked = false;
    this.pending = false;
    if (element) {
      element.loop = true;
      element.volume = CONFIG.physics.musicVolume;
    }
  }

  unlock() {
    this.unlocked = true;
    this.sync();
  }

  update(enabled, wanted) {
    this.enabled = Boolean(enabled);
    this.wanted = Boolean(wanted);
    this.sync();
  }

  sync() {
    const a = this.element;
    if (!a) {
      return;
    }
    if (!this.unlocked || !this.enabled || !this.wanted) {
      a.pause();
      return;
    }
    if (!a.paused || this.pending) {
      return;
    }
    this.pending = true;
    try {
      Promise.resolve(a.play()).then(
        () => {
          this.pending = false;
          if (!this.enabled || !this.wanted) {
            a.pause();
          }
        },
        () => {
          this.pending = false;
        }
      );
    } catch {
      this.pending = false;
    }
  }
}
