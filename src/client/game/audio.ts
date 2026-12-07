// All sound is synthesized with Web Audio: no audio files to license or download.

export type SfxName =
  | 'click'
  | 'swing'
  | 'hit'
  | 'kick'
  | 'splat'
  | 'gem'
  | 'jump'
  | 'land'
  | 'crack'
  | 'crumble'
  | 'hurt'
  | 'bubble'
  | 'unlock'
  | 'perk'
  | 'select'
  | 'floor'
  | 'roar'
  | 'slam'
  | 'screech'
  | 'thunder'
  | 'fanfare'
  | 'fail';

export type MusicMode = 'menu' | 'game' | 'boss';

const MUTE_KEY = 'lastfloor:muted';

// A minor-ish loop: Am, F, C, G. One entry per bar, root frequency in Hz.
const ROOTS = [110, 87.31, 130.81, 98];
const CHORDS = [
  [220, 261.63, 329.63],
  [174.61, 220, 261.63],
  [261.63, 329.63, 392],
  [196, 246.94, 293.66],
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private lastPlayed = new Map<SfxName, number>();
  private mode: MusicMode | null = null;
  private step = 0;
  private nextStepAt = 0;
  private timer: number | null = null;
  private rotor: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  muted = false;

  constructor() {
    try {
      this.muted = window.localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    // browsers only allow audio after a user gesture
    const unlock = () => {
      this.ensure();
      void this.ctx?.resume();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock);
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const ctx = new AudioContext();
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      this.master.connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.32;
      this.musicBus.connect(this.master);
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.ctx = ctx;
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // per-viewer preference only; fine if storage is unavailable
    }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  // ---------- building blocks ----------

  private tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; to?: number; at?: number; bus?: GainNode | null } = {}): void {
    const ctx = this.ctx;
    const bus = opts.bus ?? this.sfxBus;
    if (!ctx || !bus) return;
    const t = opts.at ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + dur);
    const vol = opts.vol ?? 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, opts: { vol?: number; freq?: number; type?: BiquadFilterType; q?: number; to?: number; at?: number; bus?: GainNode | null } = {}): void {
    const ctx = this.ctx;
    const bus = opts.bus ?? this.sfxBus;
    if (!ctx || !bus || !this.noiseBuf) return;
    const t = opts.at ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? 'lowpass';
    filter.frequency.setValueAtTime(opts.freq ?? 2000, t);
    if (opts.to) filter.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    filter.Q.value = opts.q ?? 0.8;
    const g = ctx.createGain();
    const vol = opts.vol ?? 0.3;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // ---------- sound effects ----------

  play(name: SfxName): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = performance.now();
    const gap = name === 'gem' ? 45 : name === 'bubble' || name === 'screech' ? 700 : 30;
    if (now - (this.lastPlayed.get(name) ?? 0) < gap) return;
    this.lastPlayed.set(name, now);
    const t = ctx.currentTime;
    switch (name) {
      case 'click':
        this.tone(880, 0.06, { type: 'square', vol: 0.08 });
        break;
      case 'swing':
        this.noise(0.12, { freq: 1200, type: 'bandpass', q: 1.5, to: 3500, vol: 0.12 });
        break;
      case 'hit':
        this.tone(150, 0.12, { type: 'sine', to: 60, vol: 0.45 });
        this.noise(0.08, { freq: 1800, vol: 0.25 });
        break;
      case 'kick':
        this.tone(110, 0.2, { type: 'sine', to: 40, vol: 0.6 });
        this.noise(0.14, { freq: 900, vol: 0.35 });
        this.tone(600, 0.05, { type: 'square', vol: 0.08, to: 200 });
        break;
      case 'splat':
        this.noise(0.22, { freq: 700, type: 'lowpass', to: 180, vol: 0.35 });
        this.tone(220, 0.15, { type: 'sawtooth', to: 70, vol: 0.12 });
        break;
      case 'gem':
        this.tone(1318.5, 0.12, { type: 'triangle', vol: 0.12 });
        this.tone(1975.5, 0.18, { type: 'sine', vol: 0.08, at: t + 0.05 });
        break;
      case 'jump':
        this.tone(260, 0.14, { type: 'square', to: 620, vol: 0.07 });
        break;
      case 'land':
        this.noise(0.09, { freq: 400, vol: 0.18 });
        break;
      case 'crack':
        this.noise(0.35, { freq: 2500, to: 300, vol: 0.35 });
        this.tone(90, 0.3, { type: 'sawtooth', to: 40, vol: 0.12 });
        break;
      case 'crumble':
        for (let i = 0; i < 4; i++) this.noise(0.12, { freq: 900 - i * 150, vol: 0.2, at: t + i * 0.06 });
        break;
      case 'hurt':
        this.tone(320, 0.22, { type: 'square', to: 110, vol: 0.12 });
        this.noise(0.1, { freq: 1200, vol: 0.2 });
        break;
      case 'bubble':
        for (let i = 0; i < 3; i++) this.tone(300 + Math.random() * 300, 0.08, { type: 'sine', to: 900, vol: 0.1, at: t + i * 0.09 });
        break;
      case 'unlock':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.14, at: t + i * 0.07 }));
        break;
      case 'perk':
        [783.99, 987.77, 1174.66].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', vol: 0.12, at: t + i * 0.05 }));
        break;
      case 'select':
        this.tone(659.25, 0.1, { type: 'triangle', vol: 0.14 });
        this.tone(1318.5, 0.2, { type: 'triangle', vol: 0.12, at: t + 0.08 });
        break;
      case 'floor':
        this.tone(392, 0.15, { type: 'triangle', vol: 0.12 });
        this.tone(523.25, 0.25, { type: 'triangle', vol: 0.12, at: t + 0.1 });
        break;
      case 'roar':
        this.tone(140, 0.9, { type: 'sawtooth', to: 55, vol: 0.25 });
        this.noise(0.9, { freq: 600, to: 150, vol: 0.3 });
        break;
      case 'slam':
        this.tone(70, 0.6, { type: 'sine', to: 28, vol: 0.8 });
        this.noise(0.5, { freq: 500, to: 80, vol: 0.45 });
        break;
      case 'screech':
        this.tone(1400, 0.18, { type: 'sawtooth', to: 2200, vol: 0.05 });
        break;
      case 'thunder':
        this.noise(2.2, { freq: 300, to: 60, vol: 0.4 });
        this.noise(0.25, { freq: 3000, to: 400, vol: 0.2 });
        break;
      case 'fanfare':
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
          this.tone(f, i === 5 ? 0.7 : 0.18, { type: 'square', vol: 0.09, at: t + i * 0.13 })
        );
        break;
      case 'fail':
        [392, 349.23, 311.13, 261.63].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', vol: 0.14, at: t + i * 0.2 }));
        break;
    }
  }

  // looping helicopter rotor while the chopper is on screen
  startRotor(): void {
    const ctx = this.ensure();
    if (!ctx || !this.noiseBuf || !this.sfxBus || this.rotor) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.12;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.sfxBus);
    gain.gain.setTargetAtTime(0.14, ctx.currentTime, 0.4);
    src.start();
    lfo.start();
    this.rotor = { src, gain };
  }

  stopRotor(): void {
    if (!this.rotor || !this.ctx) return;
    const { src, gain } = this.rotor;
    gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
    src.stop(this.ctx.currentTime + 1.5);
    this.rotor = null;
  }

  // ---------- music ----------

  music(mode: MusicMode | null): void {
    if (mode === this.mode) return;
    this.mode = mode;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (!mode) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.step = 0;
    this.nextStepAt = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private schedule(): void {
    const ctx = this.ctx;
    const mode = this.mode;
    if (!ctx || !mode || ctx.state !== 'running') return;
    const bpm = mode === 'menu' ? 84 : mode === 'boss' ? 138 : 118;
    const sixteenth = 60 / bpm / 4;
    while (this.nextStepAt < ctx.currentTime + 0.12) {
      this.playStep(mode, this.step, this.nextStepAt, sixteenth);
      this.nextStepAt += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(mode: MusicMode, step: number, at: number, len: number): void {
    const bar = Math.floor(step / 16) % 4;
    const beat = step % 16;
    const root = ROOTS[bar] ?? 110;
    const chord = CHORDS[bar] ?? CHORDS[0] ?? [220];
    const bus = this.musicBus;

    if (mode === 'menu') {
      if (beat === 0) chord.forEach((f) => this.tone(f, len * 16, { type: 'sine', vol: 0.06, at, bus }));
      if (beat % 4 === 0) this.tone(chord[(beat / 4) % chord.length] ?? root * 2, len * 3, { type: 'triangle', vol: 0.05, at, bus });
      if (beat === 0) this.tone(root / 2, len * 14, { type: 'sine', vol: 0.12, at, bus });
      return;
    }

    // driving bass on every eighth
    if (beat % 2 === 0) this.tone(root / 2, len * 1.6, { type: 'sawtooth', vol: mode === 'boss' ? 0.1 : 0.08, at, bus });
    // kick on the beat, hats on the offbeats
    if (beat % 4 === 0) this.tone(120, 0.18, { type: 'sine', to: 42, vol: 0.35, at, bus });
    if (beat % 4 === 2) this.noise(0.04, { freq: 8000, type: 'highpass', vol: 0.08, at, bus });
    // arpeggio
    if (beat % 2 === 1 || mode === 'boss') {
      const note = chord[(beat >> 1) % chord.length] ?? root;
      this.tone(note * (mode === 'boss' ? 2 : 1), len * 0.9, { type: 'square', vol: 0.035, at, bus });
    }
    // boss adds a snare on 2 and 4
    if (mode === 'boss' && (beat === 4 || beat === 12)) this.noise(0.12, { freq: 2500, type: 'bandpass', vol: 0.22, at, bus });
  }
}

export const audio = new SoundEngine();
