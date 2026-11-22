import { RaceScore } from './score.js';

const tau = 2 * Math.PI;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const instruments = {
  bass:    { wave: 'reed', level: .31, attack: .006, sustain: .62, release: .067, cutoff: 530, sweep: 2.5, resonance: 1.5 },
  pad:     { wave: 'choir', level: .089, attack: .095, sustain: .83, release: .37, cutoff: 1140, sweep: 1.12 },
  stab:    { wave: 'brass', level: .090, attack: .006, sustain: .48, release: .13, cutoff: 1020, sweep: 2.4 },
  lead:    { wave: 'glass', level: .205, attack: .009, sustain: .68, release: .125, cutoff: 2270, sweep: 1.55 },
  harmony: { wave: 'brass', level: .109, attack: .024, sustain: .63, release: .18, cutoff: 1450, sweep: 1.25 },
  arp:     { wave: 'bell', level: .123, attack: .004, sustain: .43, release: .13, cutoff: 2850, sweep: 1.35 },
};

// Synthesize the drum kit once. Every hit then costs a buffer playback, including
// the layered snare body, rattling wires, and three staggered clap transients.
function drumKit(c) {
  const kit = {};
  let seed = 7439;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  const lengths = { kick: 0.37, snare: 0.28, hat: 0.077, open: 0.19, crash: 1.05, tom: 0.34 };
  for (const [name, seconds] of Object.entries(lengths)) {
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
    const signal = buffer.getChannelData(0);
    let last = 0,
      phase = 0;
    for (let i = 0; i < signal.length; i++) {
      const t = i / c.sampleRate,
        white = random(),
        bright = (white - last) * 0.52;
      last = white;
      let value;
      if (name === 'kick') {
        phase += (tau / c.sampleRate) * (47 + 96 * Math.exp(-t * 43) + 57 * Math.exp(-t * 177));
        value =
          Math.tanh(1.7 * Math.sin(phase)) * Math.exp(-t * 13) + bright * 0.23 * Math.exp(-t * 270);
      } else if (name === 'tom') {
        phase += (tau / c.sampleRate) * (93 + 68 * Math.exp(-t * 21));
        value = (0.76 * Math.sin(phase) + 0.22 * Math.sin(phase * 1.58)) * Math.exp(-t * 14);
      } else if (name === 'snare') {
        const clap = [0, 0.012, 0.025].reduce(
          (a, offset) => a + (t < offset ? 0 : 0.43 * Math.exp(-(t - offset) * 56)),
          0,
        );
        value =
          0.52 * Math.sin(tau * (174 * t + 0.64 * (1 - Math.exp(-40 * t)))) * Math.exp(-t * 23) +
          (0.41 * white + 0.37 * bright) * (Math.exp(-t * 19) + clap);
      } else {
        const metal =
          Math.sin(tau * 3181 * t) * Math.sin(tau * 5387 * t) +
          0.7 * Math.sin(tau * 4717 * t) * Math.sin(tau * 6877 * t);
        const rate = name === 'hat' ? 82 : name === 'open' ? 21 : 5.8;
        value = (0.15 * metal + bright * 0.73) * Math.exp(-t * rate);
      }
      const head = Math.min(1, t * 1250),
        tail = Math.min(1, (seconds - t) * 180);
      signal[i] = Math.tanh(value) * head * tail;
    }
    kit[name] = buffer;
  }
  const crash = kit.crash.getChannelData(0);
  kit.rise = c.createBuffer(1, crash.length, c.sampleRate);
  const rise = kit.rise.getChannelData(0);
  for (let i = 0; i < rise.length; i++) rise[i] = crash[crash.length - 1 - i];
  return kit;
}

function waveBank(c) {
  const waves = {};
  const spectra = {
    reed: [1, 0.54, 0.32, 0.19, 0.21, 0.1, 0.08, 0.075, 0.06, 0.04],
    glass: [1, 0.28, 0.61, 0.19, 0.25, 0.09, 0.13, 0.055, 0.07, 0.032, 0.045],
    choir: [1, 0.54, 0.18, 0.27, 0.44, 0.32, 0.1, 0.03, 0.08, 0.18, 0.12, 0.04],
    brass: [1, 0.73, 0.49, 0.29, 0.17, 0.22, 0.13, 0.095, 0.08, 0.04],
    bell: [1, 0.12, 0.36, 0.07, 0.06, 0.21, 0.03, 0.06, 0.095, 0.025, 0.05],
  };
  for (const [name, partials] of Object.entries(spectra)) {
    const imag = Float32Array.of(0, ...partials);
    waves[name] = c.createPeriodicWave(new Float32Array(imag.length), imag);
  }
  return waves;
}

export class Synth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.state = 'grid';
    this.voices = new Map();
    this.scheduled = [];
    this.score = new RaceScore(this);
  }

  start() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.82;
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -8;
      limit.knee.value = 6;
      limit.ratio.value = 7;
      limit.attack.value = 0.003;
      limit.release.value = 0.12;
      this.transport = c.createGain();
      this.transport.connect(limit).connect(this.master).connect(c.destination);
      this.music = c.createGain();
      this.music.gain.value = 0.88;
      this.music.connect(this.transport);
      this.tonal = c.createGain();
      this.tonal.connect(this.music);
      this.effects = c.createGain();
      this.effects.gain.value = 0.77;
      this.effects.connect(this.transport);

      // High-passed stereo taps leave the centre free for the kick and alerts.
      for (const [delay, side, amount] of [
        [0.174, -0.76, 0.22],
        [0.313, 0.8, 0.15],
      ]) {
        const tap = c.createDelay(),
          filter = c.createBiquadFilter();
        const volume = c.createGain(),
          pan = c.createStereoPanner();
        tap.delayTime.value = delay;
        filter.type = 'highpass';
        filter.frequency.value = 540;
        volume.gain.value = amount;
        pan.pan.value = side;
        this.tonal.connect(tap).connect(filter).connect(volume).connect(pan).connect(this.music);
      }
      this.drums = drumKit(c);
      this.waves = waveBank(c);
      this.engineFilter = c.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.value = 0.6;
      this.engine = c.createGain();
      this.engine.gain.value = 0;
      this.engineFilter.connect(this.engine).connect(this.transport);
      this.motors = [-6, 9].map((detune) => {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.detune.value = detune;
        o.connect(this.engineFilter);
        o.start();
        return o;
      });
      this.last = c.currentTime;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  mute(value) {
    this.muted = value;
    if (this.ctx) this.master.gain.setTargetAtTime(value ? 0 : 0.82, this.ctx.currentTime, 0.016);
  }

  resetRace() {
    this.score.reset();
    this.scheduled.length = 0;
    this.state = 'grid';
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.transport.gain.setTargetAtTime(0, now, 0.008);
    this.engine.gain.setTargetAtTime(0, now, 0.01);
    this.stopVoices(now);
    this.next = this.last = now;
  }

  stopVoices(now) {
    for (const [source, level] of this.voices) {
      const current = level.value;
      level.cancelScheduledValues(now);
      level.setValueAtTime(current, now);
      level.linearRampToValueAtTime(0, now + 0.022);
      source.stop(now + 0.025);
    }
  }

  playback(source, nodes, gain, at, end) {
    this.voices.set(source, gain);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      for (const node of nodes) node.disconnect();
    };
    source.start(at);
    source.stop(end);
  }

  note(patch, midi, at, hold, velocity, pan, heat) {
    const c = this.ctx,
      preset = instruments[patch];
    const voice = c.createOscillator(),
      filter = c.createBiquadFilter();
    const amp = c.createGain(),
      position = c.createStereoPanner();
    const peak = preset.level * velocity,
      freq = hz(midi),
      end = at + hold + preset.release;
    const attack = Math.min(preset.attack, hold * 0.32);
    voice.setPeriodicWave(this.waves[preset.wave]);
    voice.frequency.setValueAtTime(freq, at);
    if (patch === 'lead' || patch === 'bass') {
      voice.detune.setValueAtTime(patch === 'lead' ? -16 : 9, at);
      voice.detune.setTargetAtTime(0, at, 0.017);
    } else if (patch === 'pad') {
      voice.detune.setValueAtTime(6 * pan, at);
      voice.detune.linearRampToValueAtTime(-4 * pan, end);
    }
    const floor = preset.cutoff * (0.68 + heat * 0.8);
    filter.type = 'lowpass';
    filter.Q.value = preset.resonance || 0.76;
    filter.frequency.setValueAtTime(floor * preset.sweep, at);
    filter.frequency.exponentialRampToValueAtTime(floor, at + hold);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.linearRampToValueAtTime(peak, at + attack);
    amp.gain.exponentialRampToValueAtTime(peak * preset.sustain, at + hold);
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    position.pan.value = pan;
    voice
      .connect(filter)
      .connect(amp)
      .connect(position)
      .connect(patch === 'bass' ? this.music : this.tonal);
    this.playback(voice, [filter, amp, position], amp.gain, at, end + 0.005);
  }

  drum(name, at, gain, pan = 0, duration = this.drums[name].duration) {
    const c = this.ctx,
      sample = c.createBufferSource(),
      volume = c.createGain();
    const position = c.createStereoPanner();
    sample.buffer = this.drums[name];
    sample.playbackRate.value = sample.buffer.duration / duration;
    volume.gain.value = gain;
    position.pan.value = pan;
    sample.connect(volume).connect(position).connect(this.music);
    this.playback(sample, [volume, position], volume.gain, at, at + duration);
  }

  sweep(from, to, at, length, level, wave = 'sine', pan = 0) {
    const c = this.ctx,
      voice = c.createOscillator(),
      amp = c.createGain(),
      position = c.createStereoPanner();
    voice.type = wave;
    voice.frequency.setValueAtTime(from, at);
    voice.frequency.exponentialRampToValueAtTime(to, at + length);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.linearRampToValueAtTime(level, at + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
    position.pan.value = pan;
    voice.connect(amp).connect(position).connect(this.effects);
    this.playback(voice, [amp, position], amp.gain, at, at + length + 0.005);
  }

  effect(name) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.009;
    switch (name) {
      case 'count':
        this.sweep(462, 465, t, 0.12, 0.2, 'triangle');
        break;
      case 'go':
        this.sweep(440, 1320, t, 0.36, 0.26, 'triangle');
        break;
      case 'lift':
        this.sweep(185, 659, t, 0.38, 0.14, 'sine', -0.45);
        this.sweep(277, 830, t + 0.03, 0.42, 0.11, 'triangle', 0.48);
        break;
      case 'ring':
        [740, 932, 1109].forEach((pitch, i) =>
          this.sweep(
            pitch,
            pitch * 1.004,
            t + i * 0.046,
            0.27,
            0.17,
            'sine',
            (i - 1) * 0.54,
          ),
        );
        break;
      case 'touchdown':
        this.sweep(109, 36, t, 0.15, 0.38);
        break;
      case 'incoming':
        this.sweep(1240, 870, t, 0.105, 0.34);
        this.sweep(1240, 870, t + 0.14, 0.115, 0.34);
        break;
      case 'charge':
        this.sweep(622, 932, t, 0.145, 0.23);
        break;
      case 'perfect':
        this.sweep(740, 1109, t, 0.16, 0.29, 'triangle', -0.22);
        this.sweep(932, 1480, t + 0.061, 0.18, 0.24, 'sine', 0.23);
        break;
      case 'draft':
        this.sweep(155, 698, t, 0.43, 0.26, 'triangle', -0.33);
        this.sweep(207, 932, t + 0.045, 0.32, 0.21, 'triangle', 0.37);
        break;
      case 'boost':
      case 'drift':
        this.sweep(97, 514, t, 0.38, 0.26, 'sawtooth');
        this.sweep(185, 740, t + 0.045, 0.3, 0.13, 'triangle', 0.28);
        break;
      case 'hit':
      case 'rail':
      case 'ram':
        this.sweep(128, 32, t, 0.23, 0.48);
        this.sweep(207, 59, t + 0.01, 0.12, 0.21, 'sawtooth');
        break;
      case 'fire':
        this.sweep(1180, 100, t, 0.28, 0.32, 'sawtooth');
        break;
      case 'pickup':
      case 'strike':
      case 'lap':
        this.sweep(554, 740, t, 0.1, 0.28);
        this.sweep(740, 1109, t + 0.084, 0.21, 0.25, 'triangle');
        break;
      default:
        return;
    }
    if (['incoming', 'hit', 'ram', 'perfect', 'charge'].includes(name)) {
      const gain = this.music.gain;
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(0.59, t, 0.017);
      gain.setTargetAtTime(0.88, t + 0.13, 0.12);
    }
  }

  transition(state, race, now) {
    const previous = this.state;
    this.state = state;
    if (state === 'paused' || state === 'grid') {
      this.transport.gain.setTargetAtTime(0, now, 0.008);
      this.engine.gain.setTargetAtTime(0, now, 0.012);
      const firstUnheard = this.scheduled.find((note) => note.at > now);
      if (firstUnheard) this.score.tick = firstUnheard.tick;
      this.scheduled.length = 0;
      this.stopVoices(now);
      return;
    }
    this.transport.gain.setTargetAtTime(1, now, 0.018);
    if (state === 'countdown' && previous !== 'paused' && !this.muted) {
      [54, 61, 68].forEach((n, i) =>
        this.note('pad', n, now + 0.01 + 0.05 * i, 1.75, 0.9, (i - 1) * 0.6, 0.28),
      );
    }
    if (state === 'race') this.next = now + 0.025;
    if (state === 'finish') {
      this.engine.gain.setTargetAtTime(0, now, 0.06);
      this.stopVoices(now);
      if (!this.muted) this.score.finish(now + 0.042, race.ranking[0] === race.player);
    }
    this.last = now;
  }

  update(state, race, trackLength) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (state !== this.state) this.transition(state, race, now);
    if (state !== 'race') return;
    const p = race.player,
      dt = Math.min(0.25, Math.max(0, now - this.last));
    this.last = now;
    this.score.follow(race, trackLength, dt);
    this.motors[0].frequency.setTargetAtTime(32 + p.v * 0.33 + p.boost * 13, now, 0.064);
    this.motors[1].frequency.setTargetAtTime(39 + p.v * 0.55 + p.boost * 22, now, 0.064);
    this.engineFilter.frequency.setTargetAtTime(195 + p.v * 3.8 + p.boost * 300, now, 0.08);
    this.engine.gain.setTargetAtTime(
      (p.gap ? 0.019 : 0.044) + 0.009 * Math.abs(p.drift),
      now,
      0.064,
    );

    // Schedule against the audio clock; WebGL frame jitter never sets note onsets.
    this.scheduled = this.scheduled.filter((note) => note.at > now);
    if (this.next < now) this.next = now + 0.009;
    while (this.next < now + 0.16) {
      this.scheduled.push({ tick: this.score.tick, at: this.next });
      this.next += this.score.play(this.next);
    }
  }
}
