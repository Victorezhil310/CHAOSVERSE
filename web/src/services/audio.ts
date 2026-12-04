class AudioService {
  private ctx: AudioContext | null = null;
  public musicEnabled = true;
  public sfxEnabled = true;
  public voiceEnabled = true;
  private bgmTimer: number | null = null;
  private step = 0;
  private coinStreak = 0;

  private ensure(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public tone(freq: number, dur = 0.08, type: OscillatorType = 'sine', vol = 0.12): void {
    if (!this.sfxEnabled) return;
    this.ensure();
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

  public click() { this.tone(620, 0.045, 'triangle', 0.1); }
  public lane() { this.tone(360, 0.05, 'sine', 0.08); }
  public jump() {
    this.tone(320, 0.06, 'triangle', 0.12);
    setTimeout(() => this.tone(540, 0.09, 'triangle', 0.1), 40);
  }
  public slide() { this.tone(210, 0.09, 'sawtooth', 0.07); }
  public attack() {
    this.tone(760, 0.05, 'sawtooth', 0.12);
    setTimeout(() => this.tone(420, 0.07, 'triangle', 0.1), 30);
  }
  public explosion() {
    this.tone(95, 0.28, 'sawtooth', 0.18);
    setTimeout(() => this.tone(62, 0.34, 'triangle', 0.2), 40);
  }
  public coin() {
    const pitch = 880 + (this.coinStreak % 6) * 65;
    this.coinStreak++;
    this.tone(pitch, 0.06, 'sine', 0.11);
    setTimeout(() => this.tone(pitch * 1.33, 0.09, 'sine', 0.1), 45);
  }
  public powerup() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 'triangle', 0.12), i * 55));
  }
  public crash() {
    this.coinStreak = 0;
    this.explosion();
  }
  public victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.14), i * 95));
  }

  public speak(text: string): void {
    if (!this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.12;
      u.volume = 0.7;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore if speech synthesis is blocked
    }
  }

  public setSettings(music: boolean, sfx: boolean, voice: boolean): void {
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    this.voiceEnabled = voice;
    if (!music && this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    } else if (music && this.bgmTimer === null) {
      this.startMusic();
    }
  }

  public startMusic(): void {
    if (!this.musicEnabled || this.bgmTimer !== null || typeof window === 'undefined') return;
    const notes = [220, 261.6, 329.6, 392, 440, 392, 329.6, 293.6];
    this.bgmTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const f = notes[this.step % notes.length];
      this.step++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.022, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }, 250);
  }
}

export const audioService = new AudioService();
