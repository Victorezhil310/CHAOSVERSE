class AudioService {
  private ctx: AudioContext | null = null;
  public musicEnabled = true;
  public sfxEnabled = true;
  public voiceEnabled = true;
  public hapticsEnabled = true;
  private bgmTimer: number | null = null;
  private step = 0;
  private coinStreak = 0;

  public unlock(): void {
    this.ensure();
  }

  private ensure(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public haptic(ms = 14): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // ignore if unsupported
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

  public click() {
    this.tone(660, 0.04, 'triangle', 0.09);
  }
  public lane() {
    this.tone(390, 0.045, 'sine', 0.075);
    this.haptic(8);
  }
  public jump() {
    this.tone(340, 0.06, 'triangle', 0.12);
    setTimeout(() => this.tone(580, 0.09, 'triangle', 0.1), 40);
    this.haptic(12);
  }
  public slide() {
    this.tone(220, 0.09, 'sawtooth', 0.065);
    this.haptic(10);
  }
  public attack() {
    this.tone(780, 0.05, 'sawtooth', 0.12);
    setTimeout(() => this.tone(440, 0.07, 'triangle', 0.1), 30);
    this.haptic(16);
  }
  public explosion() {
    this.tone(95, 0.28, 'sawtooth', 0.18);
    setTimeout(() => this.tone(62, 0.34, 'triangle', 0.2), 40);
    this.haptic(35);
  }
  public coin() {
    const pitch = 880 + (this.coinStreak % 8) * 58;
    this.coinStreak++;
    this.tone(pitch, 0.055, 'sine', 0.1);
    setTimeout(() => this.tone(pitch * 1.33, 0.085, 'sine', 0.09), 40);
  }
  public powerup() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 'triangle', 0.12), i * 50));
    this.haptic(20);
  }
  public crash() {
    this.coinStreak = 0;
    this.explosion();
    this.haptic(55);
  }
  public victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.13), i * 90));
  }

  public speak(text: string): void {
    if (!this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.12;
      u.volume = 0.65;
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
    this.ensure();
    if (!this.musicEnabled || this.bgmTimer !== null || typeof window === 'undefined') return;
    const arp = [220, 261.6, 329.6, 392, 440, 392, 329.6, 293.6];
    const bass = [110, 110, 130.8, 130.8, 146.8, 146.8, 98, 123.5];
    this.bgmTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.step % arp.length;
      const f = arp[idx];
      const b = bass[idx];
      this.step++;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.02, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);

      if (this.step % 2 === 1) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(b, now);
        sg.gain.setValueAtTime(0.026, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        sub.connect(sg);
        sg.connect(this.ctx.destination);
        sub.start(now);
        sub.stop(now + 0.3);
      }
    }, 220);
  }
}

export const audioService = new AudioService();
