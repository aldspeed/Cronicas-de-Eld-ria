class SoundManager {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;
  public masterVolume: number = 8; // 0..10
  public sfxVolume: number = 8; // 0..10

  private getGainScale(): number {
    if (this.muted) return 0;
    const m = Math.max(0, Math.min(10, this.masterVolume)) / 10;
    const s = Math.max(0, Math.min(10, this.sfxVolume)) / 10;
    return m * s;
  }

  private getCtx(): AudioContext | null {
    if (this.getGainScale() <= 0.001 || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const volScale = this.getGainScale();
    const scaledGain = Math.max(0.0001, gainVal * volScale * 1.45);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playNoise(duration: number, gainVal = 0.06, delay = 0, filterFreq = 900) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const volScale = this.getGainScale();
    const scaledGain = Math.max(0.0001, gainVal * volScale * 1.45);
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(scaledGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  playUiTick() {
    this.playTone(580, 0.055, 'sine', 0.05, 0, 720);
  }

  playStep() {
    this.playTone(155, 0.06, 'triangle', 0.055, 0, 95);
    this.playNoise(0.04, 0.03, 0.01, 450);
  }

  playGallop() {
    this.playTone(135, 0.055, 'triangle', 0.055, 0, 75);
    this.playTone(165, 0.05, 'triangle', 0.04, 0.055, 85);
    this.playNoise(0.035, 0.028, 0.015, 520);
  }

  playGold() {
    this.playTone(880, 0.12, 'sine', 0.06);
    this.playTone(1318, 0.18, 'sine', 0.06, 0.08);
  }

  playMineCapture() {
    this.playTone(293.66, 0.16, 'triangle', 0.08, 0);
    this.playTone(369.99, 0.16, 'triangle', 0.08, 0.1);
    this.playTone(440, 0.28, 'triangle', 0.09, 0.2);
  }

  playStrike() {
    this.playTone(170, 0.12, 'sawtooth', 0.085, 0, 62);
    this.playNoise(0.11, 0.07, 0.01, 1400);
  }

  playBowShot() {
    this.playTone(540, 0.09, 'triangle', 0.05, 0, 180);
    this.playNoise(0.07, 0.055, 0.01, 2400);
  }

  playSiegeHit() {
    this.playTone(95, 0.26, 'sawtooth', 0.1, 0, 38);
    this.playNoise(0.24, 0.09, 0.01, 320);
  }

  playSpell() {
    this.playTone(440, 0.25, 'sine', 0.065);
    this.playTone(660, 0.25, 'triangle', 0.055, 0.07);
    this.playTone(990, 0.32, 'sine', 0.05, 0.14);
  }

  playLightning() {
    this.playNoise(0.26, 0.1, 0, 1800);
    this.playTone(920, 0.14, 'sawtooth', 0.07, 0, 120);
    this.playTone(640, 0.18, 'square', 0.05, 0.06, 90);
  }

  playFireball() {
    this.playNoise(0.35, 0.11, 0, 420);
    this.playTone(210, 0.3, 'sawtooth', 0.08, 0, 52);
  }

  playMorale() {
    this.playTone(523.25, 0.14, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.08, 0.09);
    this.playTone(783.99, 0.26, 'triangle', 0.09, 0.18);
  }

  playLuck() {
    this.playTone(783.99, 0.12, 'sine', 0.07, 0);
    this.playTone(1046.5, 0.22, 'sine', 0.07, 0.08);
  }

  playDefend() {
    this.playTone(240, 0.14, 'triangle', 0.065, 0, 190);
  }

  playWait() {
    this.playTone(340, 0.08, 'sine', 0.045, 0, 290);
  }

  playTurnStart() {
    this.playTone(392, 0.15, 'triangle', 0.07);
    this.playTone(523.25, 0.22, 'triangle', 0.07, 0.12);
  }

  playBattleStart() {
    this.playTone(220, 0.18, 'sawtooth', 0.075, 0);
    this.playTone(277.18, 0.18, 'sawtooth', 0.075, 0.12);
    this.playTone(329.63, 0.3, 'sawtooth', 0.085, 0.24);
  }

  playVictory() {
    this.playTone(392, 0.16, 'triangle', 0.08, 0);
    this.playTone(493.88, 0.16, 'triangle', 0.08, 0.14);
    this.playTone(587.33, 0.18, 'triangle', 0.08, 0.28);
    this.playTone(783.99, 0.45, 'triangle', 0.09, 0.42);
  }
}

export const soundFx = new SoundManager();
