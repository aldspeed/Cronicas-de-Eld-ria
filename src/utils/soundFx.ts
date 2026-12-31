export type MusicTrack = 'menu' | 'map' | 'town' | 'battle' | null;

// MIDI note number to frequency (Hz)
function midi(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

interface MusicNoteEvent {
  note: number;
  dur: number; // in steps
  vel: number;
}

class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public muted: boolean = false;
  public masterVolume: number = 8; // 0..10
  public musicVolume: number = 7; // 0..10
  public sfxVolume: number = 8; // 0..10

  // Music scheduler state
  private currentTrack: MusicTrack = null;
  private desiredTrack: MusicTrack = null;
  private trackGeneration = 0;
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private fanfareEndTime = 0;
  private battlePhase: 'fanfare' | 'loop' = 'loop';
  private activeMusicNodes: AudioNode[] = [];
  private activeMusicOscs: (AudioScheduledSourceNode)[] = [];

  private getMasterScale(): number {
    if (this.muted) return 0;
    return Math.max(0, Math.min(10, this.masterVolume)) / 10;
  }

  private getMusicScale(): number {
    return Math.max(0, Math.min(10, this.musicVolume)) / 10;
  }

  private getSfxScale(): number {
    return Math.max(0, Math.min(10, this.sfxVolume)) / 10;
  }

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.18;
      compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.getMasterScale();
      this.masterGain.connect(compressor);

      // Separate SFX bus
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.getSfxScale() * 1.15;
      this.sfxGain.connect(this.masterGain);

      // Separate Music bus
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.getMusicScale() * 0.55;
      this.musicGain.connect(this.masterGain);

      // Warm medieval stone-hall / valley reverb send
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.buildImpulseResponse(this.ctx, 2.2, 2.6);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.34;
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.masterGain);

      // Shared white-noise buffer for drums/flute breath/effects
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
    }
    return this.ctx;
  }

  private buildImpulseResponse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * seconds));
    const buffer = ctx.createBuffer(2, length, rate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // Soft low-pass smoothing so the reverb feels warm like timber & stone
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  private getCtx(forMusic = false): AudioContext | null {
    const scale = forMusic
      ? this.getMasterScale() * this.getMusicScale()
      : this.getMasterScale() * this.getSfxScale();
    if (scale <= 0.001 && !forMusic) return null;
    const ctx = this.ensureGraph();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  /** Called on first user gesture (click / keydown) to unlock Web Audio autoplay */
  unlock(): void {
    const ctx = this.ensureGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume()
        .then(() => {
          this.updateGains();
          if (this.desiredTrack && this.desiredTrack !== this.currentTrack) {
            this.startMusicTrack(this.desiredTrack);
          } else if (this.desiredTrack && this.schedulerId === null) {
            this.startMusicTrack(this.desiredTrack);
          }
        })
        .catch(() => {});
    } else if (this.desiredTrack && this.desiredTrack !== this.currentTrack) {
      this.startMusicTrack(this.desiredTrack);
    }
  }

  /** Smoothly apply live slider / mute changes without pops */
  updateGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.getMasterScale(), now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.getSfxScale() * 1.15, now, 0.04);
    const trackTrim =
      this.currentTrack === 'menu'
        ? 0.34
        : this.currentTrack === 'town'
          ? 0.48
          : this.currentTrack === 'battle'
            ? 0.56
            : 0.5;
    this.musicGain.gain.setTargetAtTime(this.getMusicScale() * trackTrim, now, 0.08);
  }

  // ============================================================
  // MEDIEVAL MUSIC ENGINE
  // ============================================================

  setMusicTrack(track: MusicTrack): void {
    this.desiredTrack = track;
    if (track === this.currentTrack && (track === null || this.schedulerId !== null)) {
      this.updateGains();
      return;
    }
    const ctx = this.ensureGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      // Wait for unlock() from the user's first pointer/key gesture
      this.currentTrack = null;
      return;
    }
    this.startMusicTrack(track);
  }

  stopMusic(): void {
    this.setMusicTrack(null);
  }

  private clearMusicScheduler(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    const ctx = this.ctx;
    const now = ctx ? ctx.currentTime : 0;
    for (const osc of this.activeMusicOscs) {
      try {
        osc.stop(now + 0.08);
      } catch {
        // already stopped
      }
    }
    this.activeMusicOscs = [];
    this.activeMusicNodes = [];
  }

  private startMusicTrack(track: MusicTrack): void {
    const ctx = this.ensureGraph();
    if (!ctx || !this.musicGain) return;

    this.trackGeneration += 1;
    const gen = this.trackGeneration;

    // Gracefully fade down previous music and stop its scheduler
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    const now = ctx.currentTime;
    const prevOscs = this.activeMusicOscs;
    this.activeMusicOscs = [];
    this.activeMusicNodes = [];
    for (const osc of prevOscs) {
      try {
        osc.stop(now + 0.16);
      } catch {
        // ignore
      }
    }

    this.currentTrack = track;
    this.currentStep = 0;

    if (!track) {
      this.musicGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    this.updateGains();

    if (track === 'battle') {
      this.battlePhase = 'fanfare';
      this.playCallToBattleFanfare(ctx, now + 0.03);
      // Fanfare lasts ~2.65s then transitions seamlessly into fast driving medieval combat music
      this.fanfareEndTime = now + 2.65;
      this.nextStepTime = this.fanfareEndTime;
    } else {
      this.battlePhase = 'loop';
      this.nextStepTime = now + 0.06;
    }

    const lookaheadSec = 0.28;
    const tickMs = 95;
    this.schedulerId = window.setInterval(() => {
      if (gen !== this.trackGeneration || !this.ctx || this.currentTrack !== track) return;
      if (this.ctx.state !== 'running') return;
      if (this.getMasterScale() * this.getMusicScale() <= 0.001) {
        // Keep step clock gentle while muted so unmuting resumes smoothly
        this.nextStepTime = Math.max(this.nextStepTime, this.ctx.currentTime + 0.05);
        return;
      }

      if (track === 'battle' && this.battlePhase === 'fanfare') {
        if (this.ctx.currentTime + lookaheadSec < this.fanfareEndTime) return;
        this.battlePhase = 'loop';
        this.currentStep = 0;
      }

      const stepDur = this.getStepDuration(track);
      while (this.nextStepTime < this.ctx.currentTime + lookaheadSec) {
        if (track === 'map') this.scheduleMapStep(this.ctx, this.currentStep, this.nextStepTime, stepDur);
        else if (track === 'town') this.scheduleTownStep(this.ctx, this.currentStep, this.nextStepTime, stepDur);
        else if (track === 'menu') this.scheduleMenuStep(this.ctx, this.currentStep, this.nextStepTime, stepDur);
        else if (track === 'battle') this.scheduleBattleStep(this.ctx, this.currentStep, this.nextStepTime, stepDur);

        this.nextStepTime += stepDur;
        this.currentStep += 1;
      }
    }, tickMs);
  }

  private getStepDuration(track: MusicTrack): number {
    // Eighth-note step durations (seconds per 8th note)
    switch (track) {
      case 'battle':
        return 60 / 146 / 2; // 146 BPM driving battle gallop
      case 'map':
        return 60 / 96 / 2; // 96 BPM noble wandering march
      case 'town':
        return 60 / 70 / 2; // 70 BPM calm serene sanctuary
      case 'menu':
        return 60 / 64 / 2; // 64 BPM gentle title harp
      default:
        return 0.25;
    }
  }

  private trackMusicOsc(osc: AudioScheduledSourceNode, endTime: number) {
    this.activeMusicOscs.push(osc);
    // Periodically prune finished nodes
    if (this.activeMusicOscs.length > 96) {
      this.activeMusicOscs = this.activeMusicOscs.slice(-48);
    }
    osc.onended = () => {
      const idx = this.activeMusicOscs.indexOf(osc);
      if (idx >= 0) this.activeMusicOscs.splice(idx, 1);
    };
    try {
      osc.stop(endTime);
    } catch {
      // ignore
    }
  }

  private connectMusic(node: AudioNode, reverbAmount = 0.28) {
    if (!this.ctx || !this.musicGain) return;
    node.connect(this.musicGain);
    if (this.reverbNode && reverbAmount > 0) {
      const send = this.ctx.createGain();
      send.gain.value = reverbAmount;
      node.connect(send);
      send.connect(this.reverbNode);
    }
  }

  // ---- Medieval Instrument Synthesizers ----

  private playLuteNote(ctx: AudioContext, freq: number, time: number, dur: number, vel = 0.14, reverb = 0.26) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.18, time);
    osc2Gain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(dur * 0.65, 0.22));

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.4), time + dur * 0.9);
    filter.Q.value = 1.2;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vel, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    this.connectMusic(gain, reverb);

    osc1.start(time);
    osc2.start(time);
    this.trackMusicOsc(osc1, time + dur + 0.05);
    this.trackMusicOsc(osc2, time + dur + 0.05);
  }

  private playStringPad(ctx: AudioContext, freq: number, time: number, dur: number, vel = 0.065, reverb = 0.52) {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(freq * 0.997, time);
    oscB.frequency.setValueAtTime(freq * 1.003, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.linearRampToValueAtTime(920, time + dur * 0.35);
    filter.frequency.linearRampToValueAtTime(480, time + dur);

    const attack = Math.min(0.45, dur * 0.25);
    const release = Math.min(0.65, dur * 0.35);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vel, time + attack);
    gain.gain.setValueAtTime(vel * 0.85, Math.max(time + attack, time + dur - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    this.connectMusic(gain, reverb);

    oscA.start(time);
    oscB.start(time);
    this.trackMusicOsc(oscA, time + dur + 0.08);
    this.trackMusicOsc(oscB, time + dur + 0.08);
  }

  private playFluteNote(ctx: AudioContext, freq: number, time: number, dur: number, vel = 0.11, reverb = 0.42) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, time);

    const overGain = ctx.createGain();
    overGain.gain.value = 0.12;

    // Gentle medieval flute vibrato
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.1, time);
    lfoGain.gain.setValueAtTime(0, time);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.008, time + Math.min(0.28, dur * 0.4));
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfoGain.connect(overtone.frequency);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2800, freq * 3.8), time);

    const attack = Math.min(0.09, dur * 0.22);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vel, time + attack);
    gain.gain.setValueAtTime(vel * 0.86, Math.max(time + attack, time + dur - 0.1));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);

    // Subtle airy breath transient on note onset
    if (this.noiseBuffer) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(2600, freq * 2.2), time);
      bp.Q.value = 2.6;
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.0001, time);
      bGain.gain.linearRampToValueAtTime(vel * 0.18, time + 0.025);
      bGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
      breath.connect(bp);
      bp.connect(bGain);
      bGain.connect(filter);
      breath.start(time);
      this.trackMusicOsc(breath, time + 0.14);
    }

    filter.connect(gain);
    this.connectMusic(gain, reverb);

    osc.start(time);
    overtone.start(time);
    lfo.start(time);
    this.trackMusicOsc(osc, time + dur + 0.06);
    this.trackMusicOsc(overtone, time + dur + 0.06);
    this.trackMusicOsc(lfo, time + dur + 0.06);
  }

  private playBrassHornNote(
    ctx: AudioContext,
    freq: number,
    time: number,
    dur: number,
    vel = 0.17,
    toMusic = true,
    reverb = 0.58
  ) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc3.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.005, time); // warm chorus beat
    osc3.frequency.setValueAtTime(freq * 0.5, time); // deep horn body

    const subGain = ctx.createGain();
    subGain.gain.value = 0.42;

    filter.type = 'lowpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(Math.max(240, freq * 1.3), time);
    filter.frequency.exponentialRampToValueAtTime(Math.min(2600, freq * 6.2), time + Math.min(0.18, dur * 0.25));
    filter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 2.1), time + dur);

    const attack = Math.min(0.11, dur * 0.2);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vel, time + attack);
    gain.gain.setValueAtTime(vel * 0.85, Math.max(time + attack, time + dur - 0.18));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);

    if (toMusic) {
      this.connectMusic(gain, reverb);
    } else if (this.sfxGain) {
      gain.connect(this.sfxGain);
      if (this.reverbNode) {
        const send = ctx.createGain();
        send.gain.value = reverb;
        gain.connect(send);
        send.connect(this.reverbNode);
      }
    }

    osc1.start(time);
    osc2.start(time);
    osc3.start(time);
    this.trackMusicOsc(osc1, time + dur + 0.08);
    this.trackMusicOsc(osc2, time + dur + 0.08);
    this.trackMusicOsc(osc3, time + dur + 0.08);
  }

  private playDrumHit(
    ctx: AudioContext,
    time: number,
    baseFreq = 92,
    dur = 0.24,
    vel = 0.22,
    slap = true,
    reverb = 0.22
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.45, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(34, baseFreq * 0.62), time + Math.min(0.14, dur));

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vel, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    this.connectMusic(gain, reverb);
    osc.start(time);
    this.trackMusicOsc(osc, time + dur + 0.04);

    if (slap && this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(baseFreq * 4.2, time);
      filter.Q.value = 1.2;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vel * 0.28, time);
      nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
      n.connect(filter);
      filter.connect(nGain);
      this.connectMusic(nGain, reverb * 0.6);
      n.start(time);
      this.trackMusicOsc(n, time + 0.09);
    }
  }

  private playWarSnare(ctx: AudioContext, time: number, vel = 0.09) {
    if (!this.noiseBuffer) return;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1150, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vel, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
    n.connect(filter);
    filter.connect(gain);
    this.connectMusic(gain, 0.16);
    n.start(time);
    this.trackMusicOsc(n, time + 0.09);
  }

  private playChime(ctx: AudioContext, freq: number, time: number, dur = 1.4, vel = 0.05) {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2.0, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vel, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain);
    const o2g = ctx.createGain();
    o2g.gain.value = 0.35;
    osc2.connect(o2g);
    o2g.connect(gain);
    this.connectMusic(gain, 0.65);
    osc.start(time);
    osc2.start(time);
    this.trackMusicOsc(osc, time + dur + 0.05);
    this.trackMusicOsc(osc2, time + dur + 0.05);
  }

  // ---- CALL TO BATTLE FANFARE ("Chamando para a Batalha") ----
  private playCallToBattleFanfare(ctx: AudioContext, t0: number) {
    // Deep ominous rolling timpani buildup
    this.playDrumHit(ctx, t0 + 0.0, 65, 0.42, 0.28, true, 0.35);
    this.playDrumHit(ctx, t0 + 0.16, 65, 0.22, 0.18, false, 0.3);
    this.playDrumHit(ctx, t0 + 0.30, 73, 0.22, 0.22, false, 0.3);
    this.playDrumHit(ctx, t0 + 0.46, 65, 0.46, 0.3, true, 0.35);

    // Monumental medieval war horn call (D3 -> A3 -> D4 -> F4 -> E4 -> D4 -> A3)
    this.playBrassHornNote(ctx, midi(50), t0 + 0.04, 0.44, 0.18, true, 0.58); // D3
    this.playBrassHornNote(ctx, midi(57), t0 + 0.44, 0.36, 0.2, true, 0.58); // A3
    this.playBrassHornNote(ctx, midi(62), t0 + 0.78, 0.52, 0.23, true, 0.62); // D4
    // Second horn harmony on the heroic fifth
    this.playBrassHornNote(ctx, midi(50), t0 + 0.78, 0.9, 0.14, true, 0.62); // D3 pedal

    // War drums strike on the summit
    this.playDrumHit(ctx, t0 + 0.78, 73.4, 0.5, 0.32, true, 0.38);
    this.playWarSnare(ctx, t0 + 0.78, 0.11);

    // Fierce upper call
    this.playBrassHornNote(ctx, midi(65), t0 + 1.28, 0.26, 0.21, true, 0.55); // F4
    this.playBrassHornNote(ctx, midi(64), t0 + 1.52, 0.24, 0.2, true, 0.55); // E4
    this.playBrassHornNote(ctx, midi(62), t0 + 1.74, 0.34, 0.22, true, 0.55); // D4
    this.playBrassHornNote(ctx, midi(57), t0 + 2.04, 0.62, 0.22, true, 0.64); // A3 resolve
    this.playBrassHornNote(ctx, midi(50), t0 + 2.04, 0.62, 0.15, true, 0.64); // D3 resolve

    // Final timpani roll leading straight into the fast 146 BPM battle loop
    this.playDrumHit(ctx, t0 + 1.74, 82, 0.22, 0.24, true, 0.3);
    this.playDrumHit(ctx, t0 + 2.04, 73.4, 0.34, 0.32, true, 0.36);
    this.playDrumHit(ctx, t0 + 2.28, 73.4, 0.18, 0.2, false, 0.28);
    this.playDrumHit(ctx, t0 + 2.40, 82, 0.16, 0.24, true, 0.28);
    this.playDrumHit(ctx, t0 + 2.52, 87, 0.16, 0.27, true, 0.28);
    this.playWarSnare(ctx, t0 + 2.40, 0.1);
    this.playWarSnare(ctx, t0 + 2.52, 0.12);

    // String swell tying fanfare into loop
    this.playStringPad(ctx, midi(50), t0 + 0.06, 2.55, 0.085, 0.6);
    this.playStringPad(ctx, midi(57), t0 + 0.78, 1.85, 0.075, 0.6);
  }

  // ---- 1) MAP THEME: Noble Medieval Exploration (D Dorian, 96 BPM, 8-bar / 64-step loop) ----
  private scheduleMapStep(ctx: AudioContext, stepRaw: number, t: number, s: number) {
    const step = stepRaw % 64;
    const bar = Math.floor(step / 8);
    const inBar = step % 8;

    // 8-bar D Dorian chord progression: Dm | C | G/B | Am | Dm | F | C | Dm
    const chords: number[][] = [
      [50, 57, 62, 65], // Dm
      [48, 55, 60, 64], // C
      [47, 55, 59, 62], // G/B
      [45, 52, 57, 60], // Am
      [50, 57, 62, 65], // Dm
      [53, 57, 60, 65], // F
      [48, 55, 60, 64], // C
      [50, 57, 62, 64], // Dsus2 / Dm
    ];
    const chord = chords[bar];

    // Warm string drone / harmony pad on bar start
    if (inBar === 0) {
      this.playStringPad(ctx, midi(chord[0] - 12), t, s * 8.4, 0.072, 0.56);
      this.playStringPad(ctx, midi(chord[1]), t, s * 8.2, 0.048, 0.54);
    }

    // Lute arpeggio picking noble 8th-note medieval pattern
    const lutePattern = [0, 1, 2, 1, 3, 2, 1, 2];
    const noteMidi = chord[lutePattern[inBar]];
    this.playLuteNote(ctx, midi(noteMidi), t, s * 2.1, inBar === 0 ? 0.13 : 0.095, 0.28);
    if (inBar === 0) {
      this.playLuteNote(ctx, midi(chord[0] - 12), t, s * 4.0, 0.12, 0.3);
    }

    // Gentle earthy bodhrán march pulse
    if (inBar === 0) this.playDrumHit(ctx, t, 88, 0.26, 0.13, true, 0.2);
    else if (inBar === 4) this.playDrumHit(ctx, t, 102, 0.18, 0.095, true, 0.18);
    else if (inBar === 6 && bar % 2 === 1) this.playDrumHit(ctx, t, 114, 0.14, 0.07, true, 0.15);

    // Expressive flute melody across 8 bars (D Dorian folk tune)
    const melody: Record<number, MusicNoteEvent> = {
      0: { note: 74, dur: 3, vel: 0.105 }, // D5
      3: { note: 76, dur: 1, vel: 0.09 },  // E5
      4: { note: 77, dur: 2, vel: 0.105 }, // F5
      6: { note: 76, dur: 2, vel: 0.095 }, // E5
      8: { note: 72, dur: 4, vel: 0.1 },   // C5
      12: { note: 74, dur: 2, vel: 0.095 },// D5
      14: { note: 72, dur: 2, vel: 0.088 },// C5
      16: { note: 71, dur: 3, vel: 0.1 },  // B4
      19: { note: 72, dur: 1, vel: 0.088 },// C5
      20: { note: 74, dur: 2, vel: 0.1 },  // D5
      22: { note: 69, dur: 2, vel: 0.09 }, // A4
      24: { note: 69, dur: 6, vel: 0.1 },  // A4
      32: { note: 74, dur: 2, vel: 0.11 }, // D5
      34: { note: 77, dur: 2, vel: 0.115 },// F5
      36: { note: 79, dur: 3, vel: 0.12 }, // G5
      39: { note: 77, dur: 1, vel: 0.095 },// F5
      40: { note: 81, dur: 4, vel: 0.12 }, // A5
      44: { note: 79, dur: 2, vel: 0.105 },// G5
      46: { note: 77, dur: 2, vel: 0.1 },  // F5
      48: { note: 76, dur: 3, vel: 0.105 },// E5
      51: { note: 74, dur: 1, vel: 0.092 },// D5
      52: { note: 72, dur: 2, vel: 0.095 },// C5
      54: { note: 74, dur: 2, vel: 0.1 },  // D5
      56: { note: 74, dur: 6.5, vel: 0.105 }, // D5 home
    };
    const m = melody[step];
    if (m) {
      this.playFluteNote(ctx, midi(m.note), t, s * m.dur, m.vel, 0.48);
    }

    // Distant noble horn echo every 8th phrase start (subtle variation)
    if (step === 0 && stepRaw >= 64) {
      this.playBrassHornNote(ctx, midi(50), t, s * 6, 0.075, true, 0.65);
    } else if (step === 32 && stepRaw >= 64) {
      this.playBrassHornNote(ctx, midi(57), t, s * 5, 0.068, true, 0.65);
    }
  }

  // ---- 2) TOWN THEME: Calm Serene Medieval Sanctuary (F Major, 70 BPM, 8-bar / 64-step loop) ----
  private scheduleTownStep(ctx: AudioContext, stepRaw: number, t: number, s: number) {
    const step = stepRaw % 64;
    const bar = Math.floor(step / 8);
    const inBar = step % 8;

    // Gentle sunlit chord progression: F | C/E | Dm7 | Bb | Gm7 | F/A | Bb | C
    const chords: number[][] = [
      [53, 60, 65, 69], // F
      [52, 60, 64, 67], // C/E
      [50, 57, 62, 65], // Dm
      [46, 53, 58, 62], // Bb
      [43, 55, 58, 62], // Gm
      [45, 53, 60, 65], // F/A
      [46, 53, 58, 62], // Bb
      [48, 55, 60, 64], // C
    ];
    const chord = chords[bar];

    // Silky slow string pad
    if (inBar === 0) {
      this.playStringPad(ctx, midi(chord[0] - 12), t, s * 8.6, 0.056, 0.68);
      this.playStringPad(ctx, midi(chord[1]), t, s * 8.4, 0.044, 0.65);
      if (bar === 0 || bar === 4) {
        this.playChime(ctx, midi(chord[3] + 12), t, 2.2, 0.04);
      }
    }

    // Soft harp arpeggios (no drums — pure calm city atmosphere)
    const harpSeq: Record<number, number> = {
      0: chord[0],
      1: chord[1],
      2: chord[2],
      3: chord[3],
      4: chord[2],
      6: chord[1],
    };
    if (harpSeq[inBar] !== undefined) {
      this.playLuteNote(ctx, midi(harpSeq[inBar]), t, s * 3.4, inBar === 0 ? 0.1 : 0.072, 0.48);
    }

    // Peaceful wooden flute singing softly
    const melody: Record<number, MusicNoteEvent> = {
      2: { note: 72, dur: 4, vel: 0.088 }, // C5
      6: { note: 74, dur: 2, vel: 0.08 },  // D5
      8: { note: 76, dur: 5, vel: 0.088 }, // E5
      14: { note: 72, dur: 2, vel: 0.078 },// C5
      16: { note: 74, dur: 4, vel: 0.085 },// D5
      20: { note: 69, dur: 3, vel: 0.08 }, // A4
      24: { note: 70, dur: 5, vel: 0.084 },// Bb4
      30: { note: 69, dur: 2, vel: 0.075 },// A4
      32: { note: 67, dur: 4, vel: 0.082 },// G4
      36: { note: 70, dur: 3, vel: 0.084 },// Bb4
      40: { note: 69, dur: 4, vel: 0.088 },// A4
      44: { note: 72, dur: 4, vel: 0.09 }, // C5
      48: { note: 74, dur: 3, vel: 0.086 },// D5
      51: { note: 72, dur: 2, vel: 0.08 }, // C5
      53: { note: 70, dur: 3, vel: 0.08 }, // Bb4
      56: { note: 67, dur: 7, vel: 0.084 },// G4 peaceful cadence
    };
    const m = melody[step];
    if (m) {
      this.playFluteNote(ctx, midi(m.note), t, s * m.dur, m.vel, 0.58);
    }
  }

  // ---- 3) MENU THEME: Soft Atmospheric Medieval Harp ----
  private scheduleMenuStep(ctx: AudioContext, stepRaw: number, t: number, s: number) {
    const step = stepRaw % 32;
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const chords: number[][] = [
      [50, 57, 62, 65], // Dm
      [48, 55, 60, 64], // C
      [46, 53, 58, 62], // Bb
      [45, 52, 57, 61], // A (gentle medieval mystery)
    ];
    const chord = chords[bar];
    if (inBar === 0) {
      this.playStringPad(ctx, midi(chord[0] - 12), t, s * 8.6, 0.05, 0.72);
    }
    if (inBar % 2 === 0) {
      const idx = (inBar / 2) % chord.length;
      this.playLuteNote(ctx, midi(chord[idx]), t, s * 3.8, 0.082, 0.55);
    }
    if (step === 0 || step === 16) {
      this.playFluteNote(ctx, midi(step === 0 ? 74 : 72), t, s * 7, 0.068, 0.62);
    }
  }

  // ---- 4) BATTLE THEME: Agitated Driving Medieval Combat (D minor / Phrygian, 146 BPM, 8-bar / 64-step loop) ----
  private scheduleBattleStep(ctx: AudioContext, stepRaw: number, t: number, s: number) {
    const step = stepRaw % 64;
    const bar = Math.floor(step / 8);
    const inBar = step % 8;

    // Fierce 8-bar progression: Dm | Dm | Bb | C | Gm | Dm | Eb | A
    const roots = [38, 38, 34, 36, 43, 38, 39, 33]; // D2, D2, Bb1, C2, G2, D2, Eb2, A1
    const root = roots[bar];
    const fifth = root + 7;
    const thirds = [3, 3, 4, 4, 3, 3, 4, 4]; // minor/major
    const third = root + thirds[bar];

    // Galloping string/lute battle ostinato on every 8th note
    const gallopOffsets = [0, 0, 7, 0, 12, 7, third, 0];
    const ostMidi = root + 12 + gallopOffsets[inBar];
    this.playLuteNote(ctx, midi(ostMidi), t, s * 1.15, inBar % 2 === 0 ? 0.145 : 0.105, 0.18);

    // Aggressive low string power chord hits
    if (inBar === 0 || inBar === 4) {
      this.playStringPad(ctx, midi(root), t, s * 4.1, 0.1, 0.34);
      this.playStringPad(ctx, midi(fifth), t, s * 4.0, 0.075, 0.34);
    }

    // Thunderous war timpani & bodhrán gallop
    if (inBar === 0) this.playDrumHit(ctx, t, 72, 0.25, 0.28, true, 0.25);
    else if (inBar === 2) this.playDrumHit(ctx, t, 96, 0.14, 0.16, true, 0.18);
    else if (inBar === 3) this.playDrumHit(ctx, t, 78, 0.18, 0.2, true, 0.2);
    else if (inBar === 4) this.playDrumHit(ctx, t, 72, 0.22, 0.26, true, 0.24);
    else if (inBar === 6) this.playDrumHit(ctx, t, 90, 0.16, 0.2, true, 0.2);
    else if (inBar === 7) this.playDrumHit(ctx, t, 108, 0.12, 0.17, true, 0.18);

    // Driving war snare / marching percussion
    if (inBar === 2 || inBar === 6) this.playWarSnare(ctx, t, 0.095);
    else if (inBar === 7 && bar % 2 === 1) this.playWarSnare(ctx, t, 0.11);

    // Urgent heroic brass horn blasts on key accents
    const hornHits: Record<number, MusicNoteEvent> = {
      0: { note: 50, dur: 3, vel: 0.16 },  // D3
      4: { note: 57, dur: 3, vel: 0.15 },  // A3
      16: { note: 58, dur: 4, vel: 0.16 }, // Bb3
      24: { note: 60, dur: 3, vel: 0.16 }, // C4
      32: { note: 55, dur: 3, vel: 0.155 },// G3
      40: { note: 50, dur: 3, vel: 0.165 },// D3
      48: { note: 51, dur: 3, vel: 0.165 },// Eb3 Phrygian tension!
      52: { note: 58, dur: 3, vel: 0.15 }, // Bb3
      56: { note: 57, dur: 4, vel: 0.175 },// A3 heroic dominant
      60: { note: 61, dur: 3, vel: 0.16 }, // C#4 leading back to D!
    };
    const h = hornHits[step];
    if (h) {
      this.playBrassHornNote(ctx, midi(h.note), t, s * h.dur, h.vel, true, 0.42);
    }

    // Fast, fiery medieval flute/fiddle battle melody
    const melody: Record<number, MusicNoteEvent> = {
      0: { note: 74, dur: 2, vel: 0.12 },  // D5
      2: { note: 74, dur: 1, vel: 0.10 },  // D5
      3: { note: 76, dur: 1, vel: 0.105 }, // E5
      4: { note: 77, dur: 2, vel: 0.125 }, // F5
      6: { note: 76, dur: 1, vel: 0.105 }, // E5
      7: { note: 74, dur: 1, vel: 0.105 }, // D5
      8: { note: 73, dur: 2, vel: 0.115 }, // C#5
      10: { note: 74, dur: 2, vel: 0.12 }, // D5
      12: { note: 77, dur: 2, vel: 0.125 },// F5
      14: { note: 79, dur: 2, vel: 0.13 }, // G5
      16: { note: 77, dur: 3, vel: 0.125 },// F5
      19: { note: 74, dur: 1, vel: 0.11 }, // D5
      20: { note: 70, dur: 2, vel: 0.115 },// Bb4
      22: { note: 74, dur: 2, vel: 0.115 },// D5
      24: { note: 76, dur: 3, vel: 0.125 },// E5
      27: { note: 79, dur: 1, vel: 0.115 },// G5
      28: { note: 76, dur: 2, vel: 0.12 }, // E5
      30: { note: 72, dur: 2, vel: 0.115 },// C5
      32: { note: 79, dur: 2, vel: 0.13 }, // G5
      34: { note: 77, dur: 2, vel: 0.12 }, // F5
      36: { note: 74, dur: 2, vel: 0.12 }, // D5
      38: { note: 70, dur: 2, vel: 0.11 }, // Bb4
      40: { note: 74, dur: 2, vel: 0.125 },// D5
      42: { note: 77, dur: 2, vel: 0.125 },// F5
      44: { note: 81, dur: 3, vel: 0.135 },// A5
      47: { note: 79, dur: 1, vel: 0.12 }, // G5
      48: { note: 79, dur: 2, vel: 0.13 }, // G5
      50: { note: 75, dur: 2, vel: 0.12 }, // Eb5 Phrygian bite
      52: { note: 74, dur: 2, vel: 0.12 }, // D5
      54: { note: 75, dur: 2, vel: 0.12 }, // Eb5
      56: { note: 76, dur: 4, vel: 0.135 },// E5
      60: { note: 73, dur: 2, vel: 0.125 },// C#5
      62: { note: 74, dur: 2, vel: 0.13 }, // D5
    };
    const m = melody[step];
    if (m) {
      this.playFluteNote(ctx, midi(m.note), t, s * m.dur, m.vel, 0.28);
    }
  }

  // ============================================================
  // SOUND EFFECTS (SFX)
  // ============================================================

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number,
    reverb = 0.08
  ) {
    const ctx = this.getCtx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainVal), now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    if (reverb > 0 && this.reverbNode) {
      const send = ctx.createGain();
      send.gain.value = reverb;
      gain.connect(send);
      send.connect(this.reverbNode);
    }
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private playNoise(duration: number, gainVal = 0.06, delay = 0, filterFreq = 900, filterType: BiquadFilterType = 'bandpass', q = 1.1) {
    const ctx = this.getCtx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime + delay;
    const buf =
      this.noiseBuffer && duration <= 1.15
        ? this.noiseBuffer
        : (() => {
            const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
            const b = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const d = b.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) d[i] = Math.random() * 2 - 1;
            return b;
          })();
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, gainVal), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + duration + 0.03);
  }

  playUiTick() {
    this.playTone(580, 0.055, 'sine', 0.065, 0, 740, 0.04);
  }

  playUiClick() {
    this.playTone(420, 0.06, 'triangle', 0.075, 0, 290, 0.05);
    this.playNoise(0.03, 0.025, 0, 1800);
  }

  playPageFlip() {
    this.playNoise(0.16, 0.055, 0, 1650, 'bandpass', 0.9);
    this.playNoise(0.12, 0.04, 0.04, 2400, 'highpass', 0.7);
    this.playTone(320, 0.07, 'sine', 0.02, 0.02, 480, 0.06);
  }

  playStep() {
    this.playTone(155, 0.07, 'triangle', 0.08, 0, 92, 0.04);
    this.playNoise(0.045, 0.04, 0.01, 460);
  }

  playGallop() {
    this.playTone(135, 0.06, 'triangle', 0.08, 0, 72, 0.05);
    this.playTone(168, 0.055, 'triangle', 0.06, 0.06, 82, 0.05);
    this.playNoise(0.04, 0.035, 0.01, 520);
  }

  playGold() {
    this.playTone(987.77, 0.14, 'sine', 0.08, 0, undefined, 0.22);
    this.playTone(1318.51, 0.22, 'sine', 0.085, 0.075, undefined, 0.28);
    this.playTone(1567.98, 0.16, 'triangle', 0.045, 0.12, undefined, 0.24);
  }

  playTreasure() {
    this.playTone(523.25, 0.14, 'triangle', 0.085, 0, undefined, 0.24);
    this.playTone(659.25, 0.14, 'triangle', 0.085, 0.07, undefined, 0.24);
    this.playTone(783.99, 0.16, 'triangle', 0.09, 0.14, undefined, 0.28);
    this.playTone(1046.5, 0.34, 'sine', 0.1, 0.22, undefined, 0.36);
  }

  playCastleEnter() {
    // Soft medieval bronze gate chime
    this.playTone(293.66, 0.38, 'triangle', 0.09, 0, undefined, 0.45);
    this.playTone(440.0, 0.46, 'sine', 0.075, 0.08, undefined, 0.5);
    this.playTone(587.33, 0.52, 'sine', 0.06, 0.16, undefined, 0.55);
  }

  playBuild() {
    // Hammer strikes on stone & timber + celebratory chord
    this.playNoise(0.08, 0.09, 0, 950, 'bandpass', 1.4);
    this.playTone(180, 0.08, 'triangle', 0.1, 0, 90);
    this.playNoise(0.08, 0.09, 0.14, 1150, 'bandpass', 1.4);
    this.playTone(210, 0.09, 'triangle', 0.1, 0.14, 100);
    this.playTone(392, 0.24, 'triangle', 0.08, 0.28, undefined, 0.28);
    this.playTone(523.25, 0.34, 'triangle', 0.085, 0.36, undefined, 0.32);
  }

  playRecruit() {
    // Short martial cadence
    this.playTone(261.63, 0.11, 'triangle', 0.085, 0, undefined, 0.18);
    this.playTone(329.63, 0.11, 'triangle', 0.085, 0.08, undefined, 0.18);
    this.playTone(392.0, 0.22, 'triangle', 0.09, 0.16, undefined, 0.26);
    this.playNoise(0.05, 0.05, 0.02, 1800);
  }

  playArtifactEquip() {
    // Metallic buckle click + arcane shimmer
    this.playNoise(0.06, 0.07, 0, 2600, 'highpass', 1.2);
    this.playTone(659.25, 0.16, 'sine', 0.07, 0.04, undefined, 0.28);
    this.playTone(987.77, 0.26, 'triangle', 0.065, 0.1, undefined, 0.34);
  }

  playMineCapture() {
    this.playTone(293.66, 0.18, 'triangle', 0.1, 0, undefined, 0.24);
    this.playTone(369.99, 0.18, 'triangle', 0.1, 0.1, undefined, 0.26);
    this.playTone(440, 0.22, 'triangle', 0.11, 0.2, undefined, 0.3);
    this.playTone(587.33, 0.36, 'sine', 0.1, 0.3, undefined, 0.38);
  }

  playStrike() {
    // Heavy steel clash + impact thud
    this.playTone(170, 0.13, 'sawtooth', 0.11, 0, 58, 0.12);
    this.playNoise(0.12, 0.095, 0.008, 1650, 'bandpass', 1.1);
    this.playNoise(0.07, 0.065, 0.02, 3400, 'highpass', 1.0);
  }

  playBowShot() {
    // Bowstring twang + arrow whoosh
    this.playTone(580, 0.09, 'triangle', 0.075, 0, 175, 0.08);
    this.playNoise(0.08, 0.07, 0.015, 2500, 'bandpass', 1.2);
  }

  playSiegeHit() {
    this.playTone(95, 0.28, 'sawtooth', 0.14, 0, 34, 0.28);
    this.playNoise(0.28, 0.13, 0.01, 320, 'lowpass', 1.0);
  }

  playSpell() {
    this.playTone(440, 0.28, 'sine', 0.085, 0, 520, 0.35);
    this.playTone(659.25, 0.28, 'triangle', 0.07, 0.07, 740, 0.38);
    this.playTone(987.77, 0.36, 'sine', 0.065, 0.14, 1175, 0.44);
  }

  playLightning() {
    this.playNoise(0.3, 0.13, 0, 1900, 'bandpass', 0.8);
    this.playTone(920, 0.14, 'sawtooth', 0.09, 0, 120, 0.25);
    this.playTone(640, 0.2, 'square', 0.065, 0.06, 85, 0.28);
  }

  playFireball() {
    this.playNoise(0.4, 0.14, 0, 420, 'lowpass', 0.9);
    this.playTone(220, 0.32, 'sawtooth', 0.105, 0, 48, 0.3);
  }

  playMorale() {
    this.playTone(523.25, 0.14, 'triangle', 0.095, 0, undefined, 0.26);
    this.playTone(659.25, 0.14, 'triangle', 0.095, 0.09, undefined, 0.28);
    this.playTone(783.99, 0.28, 'triangle', 0.11, 0.18, undefined, 0.34);
  }

  playLuck() {
    this.playTone(783.99, 0.13, 'sine', 0.085, 0, undefined, 0.28);
    this.playTone(1046.5, 0.24, 'sine', 0.09, 0.08, undefined, 0.34);
  }

  playDefend() {
    // Shield brace
    this.playTone(240, 0.14, 'triangle', 0.09, 0, 185, 0.12);
    this.playNoise(0.06, 0.05, 0, 1400);
  }

  playWait() {
    this.playTone(340, 0.09, 'sine', 0.06, 0, 290, 0.08);
  }

  playTurnStart() {
    this.playTone(392, 0.16, 'triangle', 0.085, 0, undefined, 0.24);
    this.playTone(523.25, 0.26, 'triangle', 0.09, 0.12, undefined, 0.3);
  }

  playBattleStart() {
    const ctx = this.getCtx(false);
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playBrassHornNote(ctx, midi(50), now, 0.36, 0.16, false, 0.45);
    this.playBrassHornNote(ctx, midi(57), now + 0.22, 0.44, 0.18, false, 0.45);
  }

  playLevelUp() {
    this.playTone(392, 0.16, 'triangle', 0.09, 0, undefined, 0.28);
    this.playTone(493.88, 0.16, 'triangle', 0.095, 0.1, undefined, 0.3);
    this.playTone(587.33, 0.18, 'triangle', 0.1, 0.2, undefined, 0.34);
    this.playTone(783.99, 0.42, 'sine', 0.11, 0.3, undefined, 0.46);
    this.playTone(987.77, 0.48, 'sine', 0.075, 0.36, undefined, 0.48);
  }

  playVictory() {
    this.playTone(392, 0.18, 'triangle', 0.1, 0, undefined, 0.34);
    this.playTone(493.88, 0.18, 'triangle', 0.1, 0.14, undefined, 0.34);
    this.playTone(587.33, 0.2, 'triangle', 0.105, 0.28, undefined, 0.38);
    this.playTone(783.99, 0.56, 'triangle', 0.12, 0.42, undefined, 0.5);
  }

  playDefeat() {
    this.playTone(293.66, 0.28, 'sawtooth', 0.075, 0, 277, 0.36);
    this.playTone(261.63, 0.28, 'triangle', 0.08, 0.24, 246, 0.38);
    this.playTone(220, 0.6, 'triangle', 0.09, 0.48, 196, 0.48);
  }
}

export const soundFx = new SoundManager();
