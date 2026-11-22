export class Synth {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.beat = 0;
    this.next = 0;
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
      this.master.gain.value = this.muted ? 0 : 0.48;
      const limit = c.createDynamicsCompressor();
      this.master.connect(limit).connect(c.destination);
      this.filter = c.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.Q.value = 0.9;
      this.engine = c.createGain();
      this.engine.gain.value = 0.0001;
      this.filter.connect(this.engine).connect(this.master);
      this.oscs = [-9, 8].map((detune) => {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.detune.value = detune;
        o.connect(this.filter);
        o.start();
        return o;
      });
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  mute(value) {
    this.muted = value;
    if (this.ctx)
      this.master.gain.setTargetAtTime(
        value ? 0 : 0.48,
        this.ctx.currentTime,
        0.035,
      );
  }
  tone(start, end, duration, volume, type = 'sine', when = 0) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = when || c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(start, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(12, end), t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + duration + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  hiss(duration, volume, frequency, when = 0) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = when || c.currentTime,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    f.type = 'highpass';
    f.frequency.value = frequency;
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + duration);
    s.onended = () => {
      s.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }
  effect(name) {
    if (name === 'count') this.tone(480, 490, 0.13, 0.14, 'square');
    if (name === 'go') {
      this.tone(650, 1280, 0.38, 0.18, 'triangle');
      this.hiss(0.28, 0.14, 1000);
    }
    if (name === 'boost' || name === 'drift') {
      this.tone(90, 490, 0.42, 0.2, 'sawtooth');
      this.hiss(0.42, 0.17, 1600);
    }
    if (name === 'hit' || name === 'rail' || name === 'ram') {
      this.hiss(0.23, 0.33, 520);
      this.tone(90, 24, 0.26, 0.4);
    }
    if (name === 'fire') {
      this.tone(1280, 100, 0.32, 0.21, 'sawtooth');
      this.hiss(0.2, 0.15, 1600);
    }
    if (name === 'pickup' || name === 'strike' || name === 'lap') {
      this.tone(490, 730, 0.11, 0.21, 'sine');
      this.tone(
        740,
        1110,
        0.2,
        0.19,
        'triangle',
        this.ctx ? this.ctx.currentTime + 0.075 : 0,
      );
    }
  }
  update(active, speed, boost, drift) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime;
    this.oscs.forEach((o, i) =>
      o.frequency.setTargetAtTime(
        30 + speed * (i ? 0.65 : 0.34) + boost * 20,
        t,
        0.06,
      ),
    );
    this.filter.frequency.setTargetAtTime(
      210 + speed * 5 + boost * 420,
      t,
      0.07,
    );
    this.engine.gain.setTargetAtTime(
      active ? 0.061 + drift * 0.018 : 0.0001,
      t,
      0.07,
    );
    if (!active || this.muted) {
      this.next = t;
      return;
    }
    if (this.next < t - 0.15) this.next = t;
    while (this.next < t + 0.09) {
      const n = this.beat++,
        at = this.next;
      this.next += 60 / 146 / 4;
      if (n % 4 === 0) this.tone(125, 37, 0.165, 0.38, 'sine', at);
      if (n % 8 === 4) this.hiss(0.105, 0.19, 1200, at);
      if (n % 2 === 0)
        this.hiss(
          n % 4 === 2 ? 0.07 : 0.035,
          n % 4 === 2 ? 0.082 : 0.045,
          5600,
          at,
        );
      if (n % 4 === 2 || n % 8 === 7) {
        const bass =
          [41.2, 41.2, 49, 36.7][Math.floor(n / 32) % 4] *
          (n % 8 === 7 ? 2 : 1);
        this.tone(bass * 1.02, bass, 0.135, 0.14, 'triangle', at);
      }
      if (n % 4 === 1) {
        const note = [164.8, 246.9, 329.6, 196, 164.8, 293.7, 246.9, 146.8][
          Math.floor(n / 4) % 8
        ];
        this.tone(note, note, 0.105, 0.033, 'triangle', at);
      }
    }
  }
}
