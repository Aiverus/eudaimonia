export type AmbientSoundscape = "hearth" | "rain" | "brown";

export interface AmbientSoundscapeMeta {
  id: AmbientSoundscape;
  label: {
    en: string;
    vi: string;
  };
  description: {
    en: string;
    vi: string;
  };
}

export const AMBIENT_SOUNDSCAPES: readonly AmbientSoundscapeMeta[] = [
  {
    id: "hearth",
    label: {
      en: "Hearth Crackle",
      vi: "Tiếng lửa trại",
    },
    description: {
      en: "Warm hearth rumble & soft ember crackles",
      vi: "Hơi ấm bếp lửa & tiếng than nổ lách tách nhẹ",
    },
  },
  {
    id: "rain",
    label: {
      en: "Soft Rain",
      vi: "Tiếng mưa nhẹ",
    },
    description: {
      en: "Gentle rain wash with slow breathing rhythm",
      vi: "Tiếng mưa rơi êm dịu nhịp thở chậm rãi",
    },
  },
  {
    id: "brown",
    label: {
      en: "Brown Noise",
      vi: "Nhiễu nâu êm dịu",
    },
    description: {
      en: "Deep low-passed brownian noise for focus",
      vi: "Âm nhiễu nâu trầm ấm giúp tập trung sâu",
    },
  },
] as const;

export interface AmbientAudioState {
  playing: boolean;
  soundscape: AmbientSoundscape;
  volume: number;
}

type Listener = () => void;

interface ActiveSoundscapeGraph {
  groupGain: GainNode;
  dispose: () => void;
}

const STORAGE_KEY = "eudaimonia_ambient_audio_v1";
const VALID_SOUNDSCAPES = new Set<AmbientSoundscape>(["hearth", "rain", "brown"]);
const DEFAULT_SOUNDSCAPE: AmbientSoundscape = "hearth";
const DEFAULT_VOLUME = 0.45;
const MASTER_GAIN_CEILING = 0.65;

function clampVolume(value: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_VOLUME;
  }
  return Math.max(0, Math.min(1, value));
}

function perceptualGain(volume: number): number {
  const clamped = clampVolume(volume);
  if (clamped <= 0) return 0;
  return Math.pow(clamped, 1.45) * MASTER_GAIN_CEILING;
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return ctor ?? null;
}

/**
 * Generates a seamless stereo looping AudioBuffer by crossfading an overlap tail
 * into the buffer head using equal-power cosine/sine envelopes.
 */
function createSeamlessStereoBuffer(
  ctx: AudioContext,
  durationSec: number,
  fillChannel: (output: Float32Array) => void
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const mainSamples = Math.max(1, Math.floor(sampleRate * durationSec));
  const overlapSamples = Math.min(Math.floor(sampleRate * 0.4), Math.floor(mainSamples / 4));
  const totalSamples = mainSamples + overlapSamples;
  const buffer = ctx.createBuffer(2, mainSamples, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const raw = new Float32Array(totalSamples);
    fillChannel(raw);

    const out = buffer.getChannelData(ch);
    for (let i = 0; i < mainSamples; i += 1) {
      out[i] = raw[i];
    }

    for (let i = 0; i < overlapSamples; i += 1) {
      const t = i / overlapSamples;
      const fadeIn = Math.sin(t * Math.PI * 0.5);
      const fadeOut = Math.cos(t * Math.PI * 0.5);
      out[i] = raw[i] * fadeIn + raw[mainSamples + i] * fadeOut;
    }
  }

  return buffer;
}

function fillBrownNoise(target: Float32Array): void {
  let last = 0;
  let peak = 0.001;
  for (let i = 0; i < target.length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    target[i] = last;
    const abs = Math.abs(last);
    if (abs > peak) peak = abs;
  }
  const norm = 0.42 / peak;
  for (let i = 0; i < target.length; i += 1) {
    target[i] *= norm;
  }
}

function fillPinkNoise(target: Float32Array): void {
  // Paul Kellet's refined pink noise filter
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let peak = 0.001;

  for (let i = 0; i < target.length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    target[i] = sample;
    const abs = Math.abs(sample);
    if (abs > peak) peak = abs;
  }

  const norm = 0.38 / peak;
  for (let i = 0; i < target.length; i += 1) {
    target[i] *= norm;
  }
}

function fillEmberCrackles(target: Float32Array, sampleRate: number): void {
  target.fill(0);
  // Sparse, soft exponentially-decayed micro-pops
  const avgEventsPerSec = 3.2;
  const durationSec = target.length / sampleRate;
  const count = Math.max(8, Math.round(durationSec * avgEventsPerSec));

  for (let e = 0; e < count; e += 1) {
    const start = Math.floor(Math.random() * (target.length - 256));
    const decaySamples = Math.floor(sampleRate * (0.0015 + Math.random() * 0.0035));
    const amp = 0.08 + Math.random() * 0.22;
    const polarity = Math.random() < 0.5 ? 1 : -1;

    for (let i = 0; i < decaySamples && start + i < target.length; i += 1) {
      const env = Math.exp((-5.5 * i) / decaySamples);
      const grain = (Math.random() * 2 - 1) * 0.7 + polarity * 0.3;
      target[start + i] += grain * env * amp;
    }
  }
}

/**
 * Zero-dependency Web Audio API procedural soundscape engine.
 * Works fully offline in PWA, with smooth gain ramps and zero clicks/pops.
 */
class AmbientAudioEngine {
  private playing = false;
  private soundscape: AmbientSoundscape = DEFAULT_SOUNDSCAPE;
  private volume = DEFAULT_VOLUME;
  private hydrated = false;
  private listeners = new Set<Listener>();
  private snapshot: AmbientAudioState = {
    playing: false,
    soundscape: DEFAULT_SOUNDSCAPE,
    volume: DEFAULT_VOLUME,
  };

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeGraph: ActiveSoundscapeGraph | null = null;
  private stopTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;

  // Cached noise buffers per AudioContext instance
  private brownBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private crackleBuffer: AudioBuffer | null = null;

  private hydrate(): void {
    if (this.hydrated || typeof window === "undefined") return;
    this.hydrated = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      const record = parsed as Record<string, unknown>;

      if (
        typeof record.soundscape === "string" &&
        VALID_SOUNDSCAPES.has(record.soundscape as AmbientSoundscape)
      ) {
        this.soundscape = record.soundscape as AmbientSoundscape;
      }
      if (typeof record.volume === "number" && Number.isFinite(record.volume)) {
        this.volume = clampVolume(record.volume);
      }
      this.refreshSnapshot();
    } catch {
      // Ignore malformed storage cleanly
    }
  }

  private persist(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          soundscape: this.soundscape,
          volume: this.volume,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  private refreshSnapshot(): void {
    this.snapshot = {
      playing: this.playing,
      soundscape: this.soundscape,
      volume: this.volume,
    };
  }

  private emit(): void {
    this.refreshSnapshot();
    for (const listener of this.listeners) {
      listener();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state !== "closed") {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.brownBuffer = null;
      this.pinkBuffer = null;
      this.crackleBuffer = null;

      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }

  private getBrownBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.brownBuffer) {
      this.brownBuffer = createSeamlessStereoBuffer(ctx, 8, fillBrownNoise);
    }
    return this.brownBuffer;
  }

  private getPinkBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.pinkBuffer) {
      this.pinkBuffer = createSeamlessStereoBuffer(ctx, 8, fillPinkNoise);
    }
    return this.pinkBuffer;
  }

  private getCrackleBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.crackleBuffer) {
      this.crackleBuffer = createSeamlessStereoBuffer(ctx, 6, (arr) =>
        fillEmberCrackles(arr, ctx.sampleRate)
      );
    }
    return this.crackleBuffer;
  }

  private buildSoundscapeGraph(
    ctx: AudioContext,
    soundscape: AmbientSoundscape,
    destination: AudioNode
  ): ActiveSoundscapeGraph {
    const now = ctx.currentTime;
    const groupGain = ctx.createGain();
    groupGain.gain.setValueAtTime(0, now);
    groupGain.connect(destination);

    const stoppableNodes: AudioScheduledSourceNode[] = [];
    const disconnectableNodes: AudioNode[] = [groupGain];
    const intervals: Array<ReturnType<typeof setInterval>> = [];

    if (soundscape === "brown") {
      const source = ctx.createBufferSource();
      source.buffer = this.getBrownBuffer(ctx);
      source.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(42, now);
      hp.Q.setValueAtTime(0.5, now);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(410, now);
      lp.Q.setValueAtTime(0.7, now);

      const trim = ctx.createGain();
      trim.gain.setValueAtTime(0.85, now);

      source.connect(hp);
      hp.connect(lp);
      lp.connect(trim);
      trim.connect(groupGain);

      source.start(now);
      stoppableNodes.push(source);
      disconnectableNodes.push(source, hp, lp, trim);
    } else if (soundscape === "rain") {
      const source = ctx.createBufferSource();
      source.buffer = this.getPinkBuffer(ctx);
      source.loop = true;

      // Primary soft rain body
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1150, now);
      bp.Q.setValueAtTime(0.55, now);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(3000, now);
      lp.Q.setValueAtTime(0.5, now);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.65, now);

      // Warm distant rain wash
      const washLp = ctx.createBiquadFilter();
      washLp.type = "lowpass";
      washLp.frequency.setValueAtTime(460, now);
      washLp.Q.setValueAtTime(0.6, now);

      const washGain = ctx.createGain();
      washGain.gain.setValueAtTime(0.32, now);

      // Gentle slow amplitude breathing (~9s cycle)
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.88, now);

      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(0.11, now);

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.08, now);

      lfo.connect(lfoDepth);
      lfoDepth.connect(breathGain.gain);

      source.connect(bp);
      bp.connect(lp);
      lp.connect(bodyGain);
      bodyGain.connect(breathGain);

      source.connect(washLp);
      washLp.connect(washGain);
      washGain.connect(breathGain);

      breathGain.connect(groupGain);

      source.start(now);
      lfo.start(now);
      stoppableNodes.push(source, lfo);
      disconnectableNodes.push(
        source,
        bp,
        lp,
        bodyGain,
        washLp,
        washGain,
        breathGain,
        lfo,
        lfoDepth
      );
    } else {
      // "hearth": warm low-passed hearth rumble + subtle stochastic ember crackles
      const rumbleSource = ctx.createBufferSource();
      rumbleSource.buffer = this.getBrownBuffer(ctx);
      rumbleSource.loop = true;

      const rumbleHp = ctx.createBiquadFilter();
      rumbleHp.type = "highpass";
      rumbleHp.frequency.setValueAtTime(55, now);
      rumbleHp.Q.setValueAtTime(0.6, now);

      const rumbleLp = ctx.createBiquadFilter();
      rumbleLp.type = "lowpass";
      rumbleLp.frequency.setValueAtTime(245, now);
      rumbleLp.Q.setValueAtTime(0.8, now);

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.setValueAtTime(0.78, now);

      // Slow organic flame breathing LFO
      const flameLfo = ctx.createOscillator();
      flameLfo.type = "sine";
      flameLfo.frequency.setValueAtTime(0.23, now);

      const flameLfoDepth = ctx.createGain();
      flameLfoDepth.gain.setValueAtTime(0.11, now);

      flameLfo.connect(flameLfoDepth);
      flameLfoDepth.connect(rumbleGain.gain);

      rumbleSource.connect(rumbleHp);
      rumbleHp.connect(rumbleLp);
      rumbleLp.connect(rumbleGain);
      rumbleGain.connect(groupGain);

      // Subtle continuous ember crackle texture
      const crackleSource = ctx.createBufferSource();
      crackleSource.buffer = this.getCrackleBuffer(ctx);
      crackleSource.loop = true;

      const crackleHp = ctx.createBiquadFilter();
      crackleHp.type = "highpass";
      crackleHp.frequency.setValueAtTime(950, now);

      const crackleBp = ctx.createBiquadFilter();
      crackleBp.type = "bandpass";
      crackleBp.frequency.setValueAtTime(2500, now);
      crackleBp.Q.setValueAtTime(1.3, now);

      const crackleGain = ctx.createGain();
      crackleGain.gain.setValueAtTime(0.24, now);

      crackleSource.connect(crackleHp);
      crackleHp.connect(crackleBp);
      crackleBp.connect(crackleGain);
      crackleGain.connect(groupGain);

      // Occasional stochastic individual soft ember pops for natural non-looping feel
      let disposed = false;
      const popTimer = setInterval(() => {
        if (disposed || ctx.state !== "running") return;
        if (Math.random() > 0.55) return;
        try {
          const t = ctx.currentTime + Math.random() * 0.12;
          const dur = 0.006 + Math.random() * 0.01;
          const samples = Math.max(16, Math.floor(ctx.sampleRate * dur));
          const popBuf = ctx.createBuffer(1, samples, ctx.sampleRate);
          const data = popBuf.getChannelData(0);
          for (let i = 0; i < samples; i += 1) {
            data[i] = (Math.random() * 2 - 1) * Math.exp((-6 * i) / samples);
          }

          const src = ctx.createBufferSource();
          src.buffer = popBuf;

          const filt = ctx.createBiquadFilter();
          filt.type = "bandpass";
          filt.frequency.setValueAtTime(1800 + Math.random() * 2200, t);
          filt.Q.setValueAtTime(1.8 + Math.random() * 1.4, t);

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.06 + Math.random() * 0.1, t);

          src.connect(filt);
          filt.connect(gain);
          gain.connect(groupGain);

          src.start(t);
          src.stop(t + dur + 0.01);
        } catch {
          // Ignore transient audio errors
        }
      }, 650);
      intervals.push(popTimer);

      rumbleSource.start(now);
      flameLfo.start(now);
      crackleSource.start(now);
      stoppableNodes.push(rumbleSource, flameLfo, crackleSource);
      disconnectableNodes.push(
        rumbleSource,
        rumbleHp,
        rumbleLp,
        rumbleGain,
        flameLfo,
        flameLfoDepth,
        crackleSource,
        crackleHp,
        crackleBp,
        crackleGain
      );

      // Smooth fade-in
      groupGain.gain.setTargetAtTime(1, now, 0.14);

      return {
        groupGain,
        dispose: () => {
          disposed = true;
          for (const timer of intervals) clearInterval(timer);
          for (const node of stoppableNodes) {
            try {
              node.stop();
            } catch {
              // Already stopped
            }
          }
          for (const node of disconnectableNodes) {
            try {
              node.disconnect();
            } catch {
              // Already disconnected
            }
          }
        },
      };
    }

    // Smooth fade-in for brown & rain
    groupGain.gain.setTargetAtTime(1, now, 0.14);

    return {
      groupGain,
      dispose: () => {
        for (const timer of intervals) clearInterval(timer);
        for (const node of stoppableNodes) {
          try {
            node.stop();
          } catch {
            // Already stopped
          }
        }
        for (const node of disconnectableNodes) {
          try {
            node.disconnect();
          } catch {
            // Already disconnected
          }
        }
      },
    };
  }

  private fadeOutAndDisposeGraph(graph: ActiveSoundscapeGraph | null): void {
    if (!graph) return;
    if (this.ctx && this.ctx.state !== "closed") {
      try {
        const now = this.ctx.currentTime;
        graph.groupGain.gain.cancelScheduledValues(now);
        graph.groupGain.gain.setTargetAtTime(0, now, 0.08);
      } catch {
        // Ignore ramp error
      }
      setTimeout(() => {
        graph.dispose();
      }, 360);
    } else {
      graph.dispose();
    }
  }

  play(soundscape?: AmbientSoundscape): void {
    this.hydrate();
    const nextSoundscape =
      soundscape && VALID_SOUNDSCAPES.has(soundscape) ? soundscape : this.soundscape;

    const soundscapeChanged = nextSoundscape !== this.soundscape;
    this.soundscape = nextSoundscape;
    if (soundscapeChanged) {
      this.persist();
    }

    if (this.stopTimeoutId !== null) {
      clearTimeout(this.stopTimeoutId);
      this.stopTimeoutId = null;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      // Safe no-op on SSR or when Web Audio API is unavailable
      if (soundscapeChanged) this.emit();
      return;
    }

    this.generation += 1;
    const now = ctx.currentTime;

    if (!this.activeGraph || soundscapeChanged) {
      const prevGraph = this.activeGraph;
      this.activeGraph = this.buildSoundscapeGraph(ctx, this.soundscape, this.masterGain);
      this.fadeOutAndDisposeGraph(prevGraph);
    }

    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(perceptualGain(this.volume), now, 0.12);

    if (!this.playing || soundscapeChanged) {
      this.playing = true;
      this.emit();
    }
  }

  stop(): void {
    this.hydrate();
    if (!this.playing && !this.activeGraph) return;

    this.playing = false;
    const stopGen = ++this.generation;

    if (this.stopTimeoutId !== null) {
      clearTimeout(this.stopTimeoutId);
      this.stopTimeoutId = null;
    }

    if (this.ctx && this.masterGain && this.ctx.state !== "closed") {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0, now, 0.07);
      } catch {
        // Ignore ramp errors
      }
    }

    const graphToDispose = this.activeGraph;
    this.activeGraph = null;

    if (graphToDispose) {
      this.stopTimeoutId = setTimeout(() => {
        this.stopTimeoutId = null;
        graphToDispose.dispose();
        if (this.generation === stopGen && this.ctx && this.ctx.state === "running") {
          void this.ctx.suspend().catch(() => {});
        }
      }, 340);
    }

    this.emit();
  }

  toggle(): void {
    this.hydrate();
    if (this.playing) {
      this.stop();
    } else {
      this.play();
    }
  }

  setSoundscape(soundscape: AmbientSoundscape): void {
    this.hydrate();
    if (!VALID_SOUNDSCAPES.has(soundscape)) return;
    if (soundscape === this.soundscape) return;

    this.soundscape = soundscape;
    this.persist();

    if (this.playing && this.ctx && this.masterGain) {
      const prevGraph = this.activeGraph;
      this.activeGraph = this.buildSoundscapeGraph(this.ctx, this.soundscape, this.masterGain);
      this.fadeOutAndDisposeGraph(prevGraph);
    }

    this.emit();
  }

  setVolume(volume: number): void {
    this.hydrate();
    const clamped = clampVolume(volume);
    if (clamped === this.volume) return;

    this.volume = clamped;
    this.persist();

    if (this.playing && this.ctx && this.masterGain && this.ctx.state !== "closed") {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(perceptualGain(this.volume), now, 0.05);
      } catch {
        // Ignore ramp errors
      }
    }

    this.emit();
  }

  getState(): AmbientAudioState {
    this.hydrate();
    return this.snapshot;
  }

  subscribe(listener: Listener): () => void {
    this.hydrate();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const ambientAudioEngine = new AmbientAudioEngine();
