class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicEnabled = true;
    this.sfxEnabled = true;
    this._bgmTimer = null;
    this._step = 0;
  }

  _ensure() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playTone(freq, duration = 0.08, type = 'sine', vol = 0.12) {
    if (!this.sfxEnabled) return;
    this._ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  click() {
    this.playTone(580, 0.05, 'triangle', 0.1);
  }

  coin() {
    this.playTone(987, 0.07, 'sine', 0.12);
    setTimeout(() => this.playTone(1318, 0.11, 'sine', 0.12), 55);
  }

  jump() {
    this.playTone(320, 0.07, 'triangle', 0.12);
    setTimeout(() => this.playTone(520, 0.09, 'triangle', 0.1), 40);
  }

  dash() {
    this.playTone(220, 0.12, 'sawtooth', 0.09);
  }

  hit() {
    this.playTone(140, 0.12, 'square', 0.11);
  }

  victory() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.14), i * 110);
    });
  }

  setSettings(music, sfx) {
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    if (!music && this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    } else if (music && !this._bgmTimer) {
      this.startMusic();
    }
  }

  startMusic() {
    if (!this.musicEnabled || this._bgmTimer) return;
    const notes = [261.6, 329.6, 392.0, 523.2, 392.0, 329.6, 293.6, 349.2];
    this._bgmTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const f = notes[this._step % notes.length];
      this._step++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }, 320);
  }
}

export const sound = new SoundEngine();
