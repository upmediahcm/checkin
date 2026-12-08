/**
 * soundManager.js — Procedural Web Audio API BGM & SFX Engine
 * Zero external audio files required; warm lo-fi office BGM + crisp tactile SFX for every click & action.
 */

class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmEnabled = true;
    this.sfxEnabled = true;
    this.bgmTimer = null;
    this.stepIdx = 0;
    this.initialized = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.8;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmEnabled ? 0.22 : 0;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.55 : 0;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  initGlobalAudio() {
    if (this.initialized) return;
    this.initialized = true;

    const unlock = () => {
      this.ensureContext();
      if (this.bgmEnabled && !this.bgmTimer) {
        this.startBgm();
      }
    };

    document.addEventListener("pointerdown", (e) => {
      unlock();
      const interactive = e.target.closest("button, a, .btn, .btn-hud, .quick-btn, .tab-btn, select, input[type='checkbox'], .modal-close");
      if (interactive) {
        this.playClick();
      }
    }, { passive: true });

    document.addEventListener("keydown", unlock, { once: true, passive: true });
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    const ctx = this.ensureContext();
    if (ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(this.bgmEnabled ? 0.22 : 0, ctx.currentTime, 0.08);
    }
    if (this.bgmEnabled && !this.bgmTimer) this.startBgm();
    this.playClick();
    return this.bgmEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    const ctx = this.ensureContext();
    if (ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.55 : 0, ctx.currentTime, 0.04);
    }
    if (this.sfxEnabled) this.playClick();
    return this.sfxEnabled;
  }

  startBgm() {
    if (this.bgmTimer) return;
    // Cozy lo-fi office chord progression: Fmaj7 -> G6 -> Em7 -> Am7
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [220.0, 261.63, 329.63, 392.0]
    ];
    const melody = [523.25, 659.25, 587.33, 523.25, 440.0, 523.25, 659.25, 783.99];

    this.bgmTimer = setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const bar = Math.floor(this.stepIdx / 4) % chords.length;

      // Play warm electric piano pad at start of each 4-beat bar
      if (this.stepIdx % 4 === 0) {
        chords[bar].forEach((freq) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.08, now + 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
          osc.connect(gain);
          gain.connect(this.bgmGain);
          osc.start(now);
          osc.stop(now + 1.9);
        });
      }

      // Soft kalimba/marimba melody note
      const note = melody[(this.stepIdx + bar) % melody.length];
      if (this.stepIdx % 2 === 0 || this.stepIdx % 4 === 3) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.065, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain);
        gain.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.45);
      }

      this.stepIdx++;
    }, 520);
  }

  playTone(freq, duration = 0.1, type = "sine", vol = 0.25, delay = 0, slideTo = null) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(680, 0.055, "sine", 0.22, 0, 920);
  }

  playOpenModal() {
    this.playTone(523.25, 0.11, "triangle", 0.22, 0);
    this.playTone(659.25, 0.14, "triangle", 0.22, 0.06);
  }

  playCloseModal() {
    this.playTone(587.33, 0.09, "triangle", 0.18, 0, 440);
  }

  playActionSuccess() {
    this.playTone(587.33, 0.11, "sine", 0.25, 0);
    this.playTone(783.99, 0.14, "sine", 0.25, 0.07);
    this.playTone(1046.5, 0.22, "sine", 0.28, 0.14);
  }

  playCheckIn(status) {
    if (status === "late") {
      // Playful comical slide down for late trip
      this.playTone(520, 0.24, "sawtooth", 0.15, 0, 210);
      this.playTone(220, 0.18, "triangle", 0.22, 0.22, 140);
    } else {
      // Bright early/ontime fanfare
      this.playTone(523.25, 0.12, "triangle", 0.26, 0);
      this.playTone(659.25, 0.12, "triangle", 0.26, 0.08);
      this.playTone(783.99, 0.14, "triangle", 0.28, 0.16);
      this.playTone(1046.5, 0.28, "sine", 0.32, 0.24);
    }
  }

  playError() {
    this.playTone(260, 0.12, "triangle", 0.22, 0, 210);
    this.playTone(200, 0.16, "triangle", 0.22, 0.12, 160);
  }
}

export const soundManager = new SoundManager();
