import type { AudioEffectsState, AudioPresetId } from '../types/music';

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'] as const;

export const AUDIO_PRESETS: Record<
  Exclude<AudioPresetId, 'custom'>,
  { label: string; description: string; values: Omit<AudioEffectsState, 'preset' | 'enabled'> }
> = {
  original: {
    label: 'Original',
    description: 'Flat studio mastering',
    values: {
      speed: 1,
      pitch: 0,
      reverb: 0,
      bassBoost: 0,
      eq: [0, 0, 0, 0, 0],
      linkPitchToSpeed: false,
    },
  },
  'sped-up': {
    label: 'Sped Up',
    description: 'Clean +20% tape speed & pitch',
    values: {
      speed: 1.2,
      pitch: 0,
      reverb: 0.05,
      bassBoost: 1,
      eq: [1, 0, 0, 1, 1],
      linkPitchToSpeed: true,
    },
  },
  nightcore: {
    label: 'Nightcore',
    description: 'High energy & bright tape lift',
    values: {
      speed: 1.32,
      pitch: 0,
      reverb: 0.1,
      bassBoost: 1,
      eq: [1, -1, 1, 2, 3],
      linkPitchToSpeed: true,
    },
  },
  slowed: {
    label: 'Slowed',
    description: 'Warm tape slowdown',
    values: {
      speed: 0.86,
      pitch: 0,
      reverb: 0.08,
      bassBoost: 2,
      eq: [2, 1, 0, -1, -1],
      linkPitchToSpeed: true,
    },
  },
  'slowed-reverb': {
    label: 'Slowed + Reverb',
    description: 'Wide late-night atmosphere',
    values: {
      speed: 0.82,
      pitch: 0,
      reverb: 0.48,
      bassBoost: 4,
      eq: [3, 2, -1, -2, -2],
      linkPitchToSpeed: true,
    },
  },
  'bass-boosted': {
    label: 'Bass Boosted',
    description: 'Deep sub & low-end punch',
    values: {
      speed: 1,
      pitch: 0,
      reverb: 0.04,
      bassBoost: 10,
      eq: [8, 4, 0, 1, 2],
      linkPitchToSpeed: false,
    },
  },
};

export const DEFAULT_EFFECTS: AudioEffectsState = {
  preset: 'original',
  speed: 1,
  pitch: 0,
  reverb: 0,
  bassBoost: 0,
  eq: [0, 0, 0, 0, 0],
  enabled: true,
  linkPitchToSpeed: false,
};

/**
 * Returns true when pitch should shift naturally with playback speed (clean tape varispeed,
 * zero granular artifacts). Falls back cleanly for older saved presets without linkPitchToSpeed.
 */
export function isTapeVarispeedActive(effects: AudioEffectsState): boolean {
  if (!effects.enabled) return false;
  if (typeof effects.linkPitchToSpeed === 'boolean') return effects.linkPitchToSpeed;
  return (
    effects.preset === 'sped-up' ||
    effects.preset === 'nightcore' ||
    effects.preset === 'slowed' ||
    effects.preset === 'slowed-reverb'
  );
}

interface SynthChordRecipe {
  notes: number[];
  bass: number[];
  bpm: number;
  wave: OscillatorType;
  cutoff: number;
  kickPattern: number[];
  hatPattern: number[];
}

const SYNTH_RECIPES: Record<string, SynthChordRecipe> = {
  'brass-intro': {
    notes: [220, 261.63, 329.63, 392.0],
    bass: [55, 55, 49, 43.65],
    bpm: 92,
    wave: 'sawtooth',
    cutoff: 680,
    kickPattern: [0, 6, 8, 14],
    hatPattern: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  'anthem-gold': {
    notes: [293.66, 349.23, 440, 523.25],
    bass: [73.42, 73.42, 65.41, 55],
    bpm: 124,
    wave: 'sawtooth',
    cutoff: 1150,
    kickPattern: [0, 4, 8, 10, 14],
    hatPattern: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15],
  },
  'dark-trap': {
    notes: [196, 233.08, 293.66, 349.23],
    bass: [49, 49, 43.65, 51.91],
    bpm: 132,
    wave: 'triangle',
    cutoff: 900,
    kickPattern: [0, 3, 6, 10, 12],
    hatPattern: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14, 15],
  },
  'velvet-keys': {
    notes: [261.63, 311.13, 392.0, 466.16],
    bass: [65.41, 65.41, 58.27, 51.91],
    bpm: 98,
    wave: 'sine',
    cutoff: 1200,
    kickPattern: [0, 7, 10],
    hatPattern: [2, 6, 10, 14],
  },
  'crimson-pad': {
    notes: [246.94, 293.66, 369.99, 440],
    bass: [61.74, 55, 49, 46.25],
    bpm: 102,
    wave: 'triangle',
    cutoff: 780,
    kickPattern: [0, 6, 10, 14],
    hatPattern: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  'obsidian-bounce': {
    notes: [233.08, 277.18, 349.23, 415.3],
    bass: [58.27, 58.27, 51.91, 46.25],
    bpm: 120,
    wave: 'sawtooth',
    cutoff: 820,
    kickPattern: [0, 4, 8, 11, 14],
    hatPattern: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15],
  },
  'night-drift': {
    notes: [174.61, 207.65, 261.63, 311.13],
    bass: [43.65, 43.65, 49, 38.89],
    bpm: 88,
    wave: 'sine',
    cutoff: 920,
    kickPattern: [0, 8, 13],
    hatPattern: [2, 4, 6, 10, 12, 14],
  },
  'warm-outro': {
    notes: [207.65, 261.63, 311.13, 392.0],
    bass: [51.91, 49, 43.65, 41.2],
    bpm: 86,
    wave: 'triangle',
    cutoff: 640,
    kickPattern: [0, 6, 12],
    hatPattern: [0, 4, 8, 12],
  },
};

/**
 * Generates a realistic impulse response for our ConvolverNode stereo reverb.
 */
function createReverbImpulse(ctx: AudioContext, duration = 2.6, decay = 2.8): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const env = Math.pow(1 - i / length, decay);
      channelData[i] = (Math.random() * 2 - 1) * env * 0.65;
    }
  }
  return impulse;
}

/**
 * Generates a musical 8-bar stereo AudioBuffer for clearly labelled sample tracks
 * so users can experience real playback, scrubbing, EQ, speed, independent pitch,
 * bass boost, and reverb immediately before uploading their own MP3/WAV/M4A/FLAC files.
 */
async function renderSampleLoopBuffer(presetName: string, targetSampleRate = 44100): Promise<AudioBuffer> {
  const recipe = SYNTH_RECIPES[presetName] || SYNTH_RECIPES['anthem-gold'];
  const secondsPerBeat = 60 / recipe.bpm;
  const bars = 4;
  const loopDuration = secondsPerBeat * 4 * bars;
  const frameCount = Math.floor(targetSampleRate * loopDuration);
  const offline = new OfflineAudioContext(2, frameCount, targetSampleRate);

  const master = offline.createGain();
  master.gain.value = 0.72;
  master.connect(offline.destination);

  // Subtle room bus for sample warmth
  const filter = offline.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = recipe.cutoff;
  filter.Q.value = 0.9;
  filter.connect(master);

  const chordIntervals = [1, 0.8909, 0.7937, 0.9439]; // subtle harmonic movement per bar
  const stepDur = secondsPerBeat / 4;

  // Chords / atmospheric pad
  for (let bar = 0; bar < bars; bar += 1) {
    const startTime = bar * secondsPerBeat * 4;
    const barDur = secondsPerBeat * 4;
    const mult = chordIntervals[bar % chordIntervals.length];

    recipe.notes.forEach((freq, idx) => {
      const osc = offline.createOscillator();
      osc.type = recipe.wave;
      osc.frequency.value = freq * mult * (idx === 0 ? 0.5 : 1);
      osc.detune.value = (idx % 2 === 0 ? 1 : -1) * 4.5;

      const gain = offline.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.09, startTime + 0.25);
      gain.gain.setValueAtTime(0.075, startTime + barDur - 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + barDur);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + barDur + 0.02);
    });

    // Sub bassline
    const bassOsc = offline.createOscillator();
    bassOsc.type = 'sine';
    const bFreq = recipe.bass[bar % recipe.bass.length];
    bassOsc.frequency.setValueAtTime(bFreq, startTime);
    const bassGain = offline.createGain();
    bassGain.gain.setValueAtTime(0.0001, startTime);
    bassGain.gain.linearRampToValueAtTime(0.32, startTime + 0.04);
    bassGain.gain.exponentialRampToValueAtTime(0.09, startTime + barDur - 0.1);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, startTime + barDur);
    bassOsc.connect(bassGain);
    bassGain.connect(master);
    bassOsc.start(startTime);
    bassOsc.stop(startTime + barDur + 0.02);

    // Melodic top pluck on select steps
    [0, 3, 6, 10, 12].forEach((step, nIdx) => {
      const t = startTime + step * stepDur;
      const pluck = offline.createOscillator();
      pluck.type = 'triangle';
      const noteFreq = recipe.notes[(nIdx + bar) % recipe.notes.length] * 2 * mult;
      pluck.frequency.setValueAtTime(noteFreq, t);
      const pGain = offline.createGain();
      pGain.gain.setValueAtTime(0.0001, t);
      pGain.gain.linearRampToValueAtTime(0.055, t + 0.01);
      pGain.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 2.2);
      pluck.connect(pGain);
      pGain.connect(filter);
      pluck.start(t);
      pluck.stop(t + stepDur * 2.4);
    });

    // Drums: Kick
    recipe.kickPattern.forEach((step) => {
      const t = startTime + step * stepDur;
      const kick = offline.createOscillator();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(145, t);
      kick.frequency.exponentialRampToValueAtTime(38, t + 0.16);
      const kGain = offline.createGain();
      kGain.gain.setValueAtTime(0.55, t);
      kGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      kick.connect(kGain);
      kGain.connect(master);
      kick.start(t);
      kick.stop(t + 0.25);
    });

    // Snare / rim on beat 2 and 4
    [4, 12].forEach((step) => {
      const t = startTime + step * stepDur;
      const noiseBuf = offline.createBuffer(1, Math.floor(targetSampleRate * 0.12), targetSampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
      }
      const noise = offline.createBufferSource();
      noise.buffer = noiseBuf;
      const sFilter = offline.createBiquadFilter();
      sFilter.type = 'bandpass';
      sFilter.frequency.value = 1850;
      sFilter.Q.value = 1.2;
      const sGain = offline.createGain();
      sGain.gain.setValueAtTime(0.18, t);
      sGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      noise.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(master);
      noise.start(t);
    });

    // Crisp hi-hats
    recipe.hatPattern.forEach((step) => {
      const t = startTime + step * stepDur;
      const noiseBuf = offline.createBuffer(1, Math.floor(targetSampleRate * 0.045), targetSampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
      }
      const hat = offline.createBufferSource();
      hat.buffer = noiseBuf;
      const hFilter = offline.createBiquadFilter();
      hFilter.type = 'highpass';
      hFilter.frequency.value = 7200;
      const hGain = offline.createGain();
      hGain.gain.setValueAtTime(step % 4 === 0 ? 0.065 : 0.038, t);
      hGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      hat.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(master);
      hat.start(t);
    });
  }

  return offline.startRendering();
}

/**
 * 4-tap window-normalized granular overlap-add real-time pitch shifter using ScriptProcessorNode.
 * Shifts pitch independently from playback speed (-12 to +12 semitones) with a larger grain,
 * safety read-head margin, and ring buffer clearing on exit from bypass for smoother tone.
 */
class RealtimePitchShifter {
  private readonly bufferSize = 2048;
  private readonly grainSize = 4096;
  private readonly minDelay = 128;
  private readonly ringSize = 16384;
  private readonly ringL: Float32Array;
  private readonly ringR: Float32Array;
  private writeIndex = 0;
  private readonly phases = new Float64Array([0, 0.25, 0.5, 0.75]);
  private semitones = 0;
  private wasBypassed = true;
  readonly node: ScriptProcessorNode;

  constructor(ctx: AudioContext) {
    this.ringL = new Float32Array(this.ringSize);
    this.ringR = new Float32Array(this.ringSize);
    this.node = ctx.createScriptProcessor(this.bufferSize, 2, 2);

    this.node.onaudioprocess = (event) => {
      const inL = event.inputBuffer.getChannelData(0);
      const inR =
        event.inputBuffer.numberOfChannels > 1 ? event.inputBuffer.getChannelData(1) : inL;
      const outL = event.outputBuffer.getChannelData(0);
      const outR = event.outputBuffer.getChannelData(1);

      if (Math.abs(this.semitones) < 0.01) {
        this.wasBypassed = true;
        outL.set(inL);
        outR.set(inR);
        return;
      }

      if (this.wasBypassed) {
        this.ringL.fill(0);
        this.ringR.fill(0);
        this.writeIndex = 0;
        this.phases[0] = 0;
        this.phases[1] = 0.25;
        this.phases[2] = 0.5;
        this.phases[3] = 0.75;
        this.wasBypassed = false;
      }

      const pitchRatio = Math.pow(2, this.semitones / 12);
      const rateDelta = (1 - pitchRatio) / this.grainSize;
      const ringSize = this.ringSize;
      const grainSize = this.grainSize;
      const minDelay = this.minDelay;
      const twoPi = 2 * Math.PI;
      const phases = this.phases;
      const ringL = this.ringL;
      const ringR = this.ringR;

      for (let i = 0; i < inL.length; i += 1) {
        ringL[this.writeIndex] = inL[i];
        ringR[this.writeIndex] = inR[i];

        let sumL = 0;
        let sumR = 0;

        for (let t = 0; t < 4; t += 1) {
          let p = phases[t] + rateDelta;
          p = p - Math.floor(p);
          phases[t] = p;

          const delay = minDelay + p * grainSize;
          const win = 0.5 * (1 - Math.cos(twoPi * p));

          let readIdx = this.writeIndex - delay;
          if (readIdx < 0) readIdx += ringSize;

          const i0 = readIdx | 0;
          const i1 = i0 + 1 < ringSize ? i0 + 1 : 0;
          const frac = readIdx - i0;

          sumL += (ringL[i0] + frac * (ringL[i1] - ringL[i0])) * win;
          sumR += (ringR[i0] + frac * (ringR[i1] - ringR[i0])) * win;
        }

        // Sum of 4 quarter-shifted Hann windows equals exactly 2.0
        outL[i] = sumL * 0.5;
        outR[i] = sumR * 0.5;

        this.writeIndex = this.writeIndex + 1 < ringSize ? this.writeIndex + 1 : 0;
      }
    };
  }

  setSemitones(val: number): void {
    this.semitones = Math.max(-12, Math.min(12, val));
  }
}

export interface AudioProgressSnapshot {
  currentTime: number;
  duration: number;
}

/**
 * Persistent Web Audio API playback engine supporting both uploaded audio files
 * (MP3/WAV/M4A/FLAC) and synthesized sample tracks with real-time effects:
 * speed, independent pitch shift, stereo reverb, bass boost, 5-band EQ, and analyser.
 */
export class VesperAudioEngine {
  private ctx: AudioContext | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private directAudioEl: HTMLAudioElement | null = null;
  private fileElMode: 'fx' | 'direct' = 'fx';
  private corsBlockedOrigins = new Set<string>();
  private loadRequestId = 0;
  private isTryingFxFallback = false;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private inputGain: GainNode | null = null;
  private pitchShifter: RealtimePitchShifter | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private sampleBufferCache = new Map<string, AudioBuffer>();
  private activeSampleSource: AudioBufferSourceNode | null = null;
  private activeSamplePreset: string | null = null;
  private mode: 'file' | 'sample' = 'sample';
  private effects: AudioEffectsState = { ...DEFAULT_EFFECTS };
  private volume = 0.85;
  private muted = false;

  // Virtual transport state for looping sample buffers across full track duration
  private isPlaying = false;
  private sampleTrackDuration = 180;
  private samplePosition = 0;
  private lastTickPerf = 0;
  private rafId: number | null = null;

  private onProgressCb: ((snap: AudioProgressSnapshot) => void) | null = null;
  private onEndedCb: (() => void) | null = null;
  private onErrorCb: ((msg: string) => void) | null = null;

  private ensureGraph(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.inputGain = ctx.createGain();
    this.pitchShifter = new RealtimePitchShifter(ctx);

    this.bassFilter = ctx.createBiquadFilter();
    this.bassFilter.type = 'lowshelf';
    this.bassFilter.frequency.value = 95;
    this.bassFilter.gain.value = 0;

    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.7 : 1.05;
      f.gain.value = 0;
      return f;
    });

    this.convolver = ctx.createConvolver();
    this.convolver.buffer = createReverbImpulse(ctx);
    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();
    this.dryGain.gain.value = 1;
    this.wetGain.gain.value = 0;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;

    // Chain: inputGain -> pitchShifter -> bassFilter -> eq[0..4] -> split(dry, convolver+wet) -> master -> analyser -> dest
    this.inputGain.connect(this.pitchShifter.node);
    this.pitchShifter.node.connect(this.bassFilter);

    let prev: AudioNode = this.bassFilter;
    this.eqFilters.forEach((f) => {
      prev.connect(f);
      prev = f;
    });

    prev.connect(this.dryGain);
    prev.connect(this.convolver);
    this.convolver.connect(this.wetGain);

    this.dryGain.connect(this.masterGain);
    this.wetGain.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    // Reusable crossOrigin HTMLAudioElement routed through Web Audio API for full FX
    const audioEl = new Audio();
    audioEl.crossOrigin = 'anonymous';
    audioEl.preload = 'metadata';
    audioEl.preservesPitch = true;
    (audioEl as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;

    audioEl.addEventListener('ended', () => {
      if (this.mode === 'file' && this.fileElMode === 'fx') {
        this.isPlaying = false;
        this.onEndedCb?.();
      }
    });

    audioEl.addEventListener('timeupdate', () => {
      if (this.mode === 'file' && this.fileElMode === 'fx') {
        this.onProgressCb?.({
          currentTime: audioEl.currentTime || 0,
          duration: Number.isFinite(audioEl.duration) ? audioEl.duration : 0,
        });
      }
    });

    audioEl.addEventListener('error', () => {
      // Suppress transient errors while loadAndPlay falls back to directAudioEl
      if (this.isTryingFxFallback) return;
      if (this.mode === 'file' && this.fileElMode === 'fx' && audioEl.src) {
        this.isPlaying = false;
        this.onErrorCb?.('Could not decode or stream this audio file.');
      }
    });

    // Direct HTMLAudioElement fallback (no crossOrigin) so files play even without bucket CORS
    const directAudioEl = new Audio();
    directAudioEl.preload = 'metadata';
    directAudioEl.preservesPitch = true;
    (directAudioEl as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch =
      true;
    directAudioEl.volume = this.muted ? 0 : this.volume;
    directAudioEl.muted = this.muted;

    directAudioEl.addEventListener('ended', () => {
      if (this.mode === 'file' && this.fileElMode === 'direct') {
        this.isPlaying = false;
        this.onEndedCb?.();
      }
    });

    directAudioEl.addEventListener('timeupdate', () => {
      if (this.mode === 'file' && this.fileElMode === 'direct') {
        this.onProgressCb?.({
          currentTime: directAudioEl.currentTime || 0,
          duration: Number.isFinite(directAudioEl.duration) ? directAudioEl.duration : 0,
        });
      }
    });

    directAudioEl.addEventListener('error', () => {
      if (this.mode === 'file' && this.fileElMode === 'direct' && directAudioEl.src) {
        this.isPlaying = false;
        this.onErrorCb?.(
          'Could not play this audio file. Check that the uploaded file is a valid MP3, WAV, M4A, or FLAC.',
        );
      }
    });

    this.audioEl = audioEl;
    this.directAudioEl = directAudioEl;
    this.mediaSource = ctx.createMediaElementSource(audioEl);
    this.mediaSource.connect(this.inputGain);

    this.applyEffects(this.effects);
    return ctx;
  }

  private getActiveFileEl(): HTMLAudioElement | null {
    return this.fileElMode === 'direct' ? this.directAudioEl : this.audioEl;
  }

  private getUrlOrigin(url: string): string {
    try {
      return new URL(url, window.location.href).origin;
    } catch {
      return '';
    }
  }

  subscribe(handlers: {
    onProgress: (snap: AudioProgressSnapshot) => void;
    onEnded: () => void;
    onError: (msg: string) => void;
  }): void {
    this.onProgressCb = handlers.onProgress;
    this.onEndedCb = handlers.onEnded;
    this.onErrorCb = handlers.onError;
  }

  private stopSampleSource(): void {
    if (this.activeSampleSource) {
      try {
        this.activeSampleSource.stop();
        this.activeSampleSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.activeSampleSource = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private startSampleLoopTicker(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.lastTickPerf = performance.now();

    const tick = () => {
      if (!this.isPlaying || this.mode !== 'sample') {
        this.rafId = null;
        return;
      }
      const now = performance.now();
      const dt = (now - this.lastTickPerf) / 1000;
      this.lastTickPerf = now;
      const rate = this.effects.enabled ? this.effects.speed : 1;
      this.samplePosition += dt * rate;

      if (this.samplePosition >= this.sampleTrackDuration) {
        this.samplePosition = this.sampleTrackDuration;
        this.stopSampleSource();
        this.isPlaying = false;
        this.onProgressCb?.({ currentTime: this.sampleTrackDuration, duration: this.sampleTrackDuration });
        this.onEndedCb?.();
        return;
      }

      this.onProgressCb?.({
        currentTime: this.samplePosition,
        duration: this.sampleTrackDuration,
      });
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  async loadAndPlay(track: {
    audioUrl: string;
    sampleSynthPreset?: string;
    duration: number;
  }): Promise<void> {
    const reqId = ++this.loadRequestId;
    const ctx = this.ensureGraph();
    this.stopSampleSource();
    if (this.audioEl) this.audioEl.pause();
    if (this.directAudioEl) this.directAudioEl.pause();

    if (track.audioUrl) {
      this.mode = 'file';
      const origin = this.getUrlOrigin(track.audioUrl);
      const shouldTryFx = Boolean(this.audioEl && (!origin || !this.corsBlockedOrigins.has(origin)));

      const playDirect = async (): Promise<void> => {
        if (reqId !== this.loadRequestId || !this.directAudioEl) return;
        this.fileElMode = 'direct';
        if (this.directAudioEl.src !== track.audioUrl) {
          this.directAudioEl.src = track.audioUrl;
        }
        this.directAudioEl.currentTime = 0;
        this.directAudioEl.volume = this.muted ? 0 : this.volume;
        this.directAudioEl.muted = this.muted;
        this.applyEffects(this.effects);
        try {
          await this.directAudioEl.play();
          if (reqId === this.loadRequestId) this.isPlaying = true;
        } catch (err) {
          if (reqId !== this.loadRequestId) return;
          this.isPlaying = false;
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'AbortError') return;
          if (name === 'NotAllowedError') {
            throw new Error('Playback paused by browser policy. Press play again to start audio.');
          }
          throw new Error(
            'Could not play this audio file. Check that the file is a valid MP3, WAV, M4A, or FLAC.',
          );
        }
      };

      if (shouldTryFx && this.audioEl) {
        this.fileElMode = 'fx';
        this.isTryingFxFallback = true;
        if (this.audioEl.src !== track.audioUrl) {
          this.audioEl.src = track.audioUrl;
        }
        this.audioEl.currentTime = 0;
        this.applyEffects(this.effects);
        try {
          await this.audioEl.play();
          this.isTryingFxFallback = false;
          if (reqId === this.loadRequestId) this.isPlaying = true;
          return;
        } catch (err) {
          this.isTryingFxFallback = false;
          if (reqId !== this.loadRequestId) return;
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'AbortError') return;
          if (name === 'NotAllowedError') {
            this.isPlaying = false;
            throw new Error('Playback paused by browser policy. Press play again to start audio.');
          }
          // CORS or crossOrigin load failure: remember origin and seamlessly fall back to direct playback
          if (origin && origin !== window.location.origin) {
            this.corsBlockedOrigins.add(origin);
          }
          await playDirect();
          return;
        }
      }

      await playDirect();
      return;
    }

    // Clearly labelled sample demo synthesis track
    this.mode = 'sample';
    const preset = track.sampleSynthPreset || 'anthem-gold';
    this.activeSamplePreset = preset;
    this.sampleTrackDuration = Math.max(10, track.duration || 180);
    this.samplePosition = 0;

    let buffer = this.sampleBufferCache.get(preset);
    if (!buffer) {
      buffer = await renderSampleLoopBuffer(preset, ctx.sampleRate);
      this.sampleBufferCache.set(preset, buffer);
    }

    this.startSampleBuffer(buffer, 0);
    this.isPlaying = true;
    this.startSampleLoopTicker();
  }

  private startSampleBuffer(buffer: AudioBuffer, offsetSeconds: number): void {
    const ctx = this.ensureGraph();
    if (!this.inputGain) return;
    this.stopSampleSource();

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = this.effects.enabled ? this.effects.speed : 1;
    src.connect(this.inputGain);
    const wrappedOffset = offsetSeconds % buffer.duration;
    src.start(0, wrappedOffset);
    this.activeSampleSource = src;
  }

  async play(): Promise<void> {
    const ctx = this.ensureGraph();
    const activeEl = this.getActiveFileEl();
    if (this.mode === 'file' && activeEl && activeEl.src) {
      try {
        await activeEl.play();
        this.isPlaying = true;
      } catch {
        this.isPlaying = false;
      }
      return;
    }

    if (this.mode === 'sample' && this.activeSamplePreset) {
      let buffer = this.sampleBufferCache.get(this.activeSamplePreset);
      if (!buffer) {
        buffer = await renderSampleLoopBuffer(this.activeSamplePreset, ctx.sampleRate);
        this.sampleBufferCache.set(this.activeSamplePreset, buffer);
      }
      if (this.samplePosition >= this.sampleTrackDuration) {
        this.samplePosition = 0;
      }
      this.startSampleBuffer(buffer, this.samplePosition);
      this.isPlaying = true;
      this.startSampleLoopTicker();
    }
  }

  pause(): void {
    this.isPlaying = false;
    if (this.mode === 'file') {
      this.audioEl?.pause();
      this.directAudioEl?.pause();
    }
    this.stopSampleSource();
  }

  seek(seconds: number): void {
    const clamped = Math.max(0, seconds);
    const activeEl = this.getActiveFileEl();
    if (this.mode === 'file' && activeEl) {
      const max = Number.isFinite(activeEl.duration) ? activeEl.duration : clamped;
      activeEl.currentTime = Math.min(clamped, max);
      this.onProgressCb?.({ currentTime: activeEl.currentTime, duration: max });
      return;
    }

    this.samplePosition = Math.min(clamped, this.sampleTrackDuration);
    if (this.isPlaying && this.activeSamplePreset) {
      const buffer = this.sampleBufferCache.get(this.activeSamplePreset);
      if (buffer) {
        this.startSampleBuffer(buffer, this.samplePosition);
        this.startSampleLoopTicker();
      }
    }
    this.onProgressCb?.({ currentTime: this.samplePosition, duration: this.sampleTrackDuration });
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    if (this.directAudioEl) {
      this.directAudioEl.volume = this.muted ? 0 : this.volume;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    if (this.directAudioEl) {
      this.directAudioEl.muted = this.muted;
      this.directAudioEl.volume = this.muted ? 0 : this.volume;
    }
  }

  applyEffects(next: AudioEffectsState): void {
    this.effects = next;
    const speed = next.enabled ? next.speed : 1;
    const useTapePitch = isTapeVarispeedActive(next);
    const independentPitch = next.enabled && !useTapePitch ? next.pitch : 0;
    const reverb = next.enabled ? next.reverb : 0;
    const bass = next.enabled ? next.bassBoost : 0;
    const eq = next.enabled ? next.eq : [0, 0, 0, 0, 0];
    const keepPitch = !useTapePitch;

    if (this.audioEl) {
      this.audioEl.playbackRate = speed;
      this.audioEl.preservesPitch = keepPitch;
      (this.audioEl as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch =
        keepPitch;
    }
    if (this.directAudioEl) {
      this.directAudioEl.playbackRate = speed;
      this.directAudioEl.preservesPitch = keepPitch;
      (
        this.directAudioEl as HTMLAudioElement & { webkitPreservesPitch?: boolean }
      ).webkitPreservesPitch = keepPitch;
    }
    if (this.activeSampleSource && this.ctx) {
      this.activeSampleSource.playbackRate.setTargetAtTime(speed, this.ctx.currentTime, 0.03);
    }
    if (this.pitchShifter) {
      this.pitchShifter.setSemitones(independentPitch);
    }
    if (this.bassFilter && this.ctx) {
      this.bassFilter.gain.setTargetAtTime(bass, this.ctx.currentTime, 0.03);
    }
    this.eqFilters.forEach((filter, idx) => {
      if (this.ctx) {
        filter.gain.setTargetAtTime(eq[idx] ?? 0, this.ctx.currentTime, 0.03);
      }
    });
    if (this.dryGain && this.wetGain && this.ctx) {
      // Equal-power wet/dry mix
      const wet = Math.max(0, Math.min(1, reverb));
      this.dryGain.gain.setTargetAtTime(Math.cos(wet * Math.PI * 0.42), this.ctx.currentTime, 0.04);
      this.wetGain.gain.setTargetAtTime(Math.sin(wet * Math.PI * 0.5) * 0.85, this.ctx.currentTime, 0.04);
    }
  }

  isDirectFallbackActive(): boolean {
    return this.mode === 'file' && this.fileElMode === 'direct';
  }

  getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlaying) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  dispose(): void {
    this.stopSampleSource();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
    }
    if (this.directAudioEl) {
      this.directAudioEl.pause();
      this.directAudioEl.src = '';
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new VesperAudioEngine();
