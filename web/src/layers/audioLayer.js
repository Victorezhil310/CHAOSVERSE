class RunnerAudio {
  constructor() {
    this.ctx = null;
    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.voiceEnabled = true;
    this._bgmTimer = null;
    this._step = 0;
    this._coinStreak = 0;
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

  tone(freq, dur = 0.08, type = 'sine', vol = 0.12) {
    if (!this.sfxEnabled) return;
    this._ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  click() { this.tone(620, 0.045, 'triangle', 0.1); }
  lane() { this.tone(360, 0.05, 'sine', 0.08); }
  jump() {
    this.tone(320, 0.06, 'triangle', 0.12);
    setTimeout(() => this.tone(540, 0.09, 'triangle', 0.1), 40);
  }
  slide() { this.tone(210, 0.09, 'sawtooth', 0.07); }
  attack() {
    this.tone(760, 0.05, 'sawtooth', 0.12);
    setTimeout(() => this.tone(420, 0.07, 'triangle', 0.1), 30);
  }
  explosion() {
    this.tone(95, 0.28, 'sawtooth', 0.18);
    setTimeout(() => this.tone(62, 0.34, 'triangle', 0.2), 40);
  }
  coin() {
    const pitch = 880 + (this._coinStreak % 6) * 65;
    this._coinStreak++;
    this.tone(pitch, 0.06, 'sine', 0.11);
    setTimeout(() => this.tone(pitch * 1.33, 0.09, 'sine', 0.1), 45);
  }
  powerup() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 'triangle', 0.12), i * 55));
  }
  crash() {
    this._coinStreak = 0;
    this.explosion();
  }
  victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.14), i * 95));
  }

  speak(text) {
    if (!this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.15;
      utter.pitch = 1.05;
      utter.volume = 0.7;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore if speech synthesis is blocked
    }
  }

  setSettings(music, sfx, voice = true) {
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    this.voiceEnabled = voice;
    if (!music && this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    } else if (music && !this._bgmTimer) {
      this.startMusic();
    }
  }

  startMusic() {
    if (!this.musicEnabled || this._bgmTimer) return;
    const bass = [261.6, 329.6, 392.0, 523.2, 440.0, 392.0, 329.6, 293.6];
    this._bgmTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const f = bass[this._step % bass.length];
      this._step++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.024, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }, 260);
  }
}

export const audioLayer = new RunnerAudio();
