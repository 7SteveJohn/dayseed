// Dayseed — every sound is synthesized with WebAudio. No files, no network.
// Short blips and thunks, tuned quiet so they sit under the game, not over it.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol = 0.15, lowpass = 1200, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  pickup() { this.tone(660, 0.09, 'sine', 0.1); this.tone(990, 0.12, 'sine', 0.08, null, 0.05); }
  chop() { this.noise(0.08, 0.2, 900); this.tone(180, 0.07, 'triangle', 0.12, 90); }
  build() { this.tone(140, 0.12, 'triangle', 0.16, 70); this.noise(0.06, 0.12, 500, 0.02); }
  lamp() { this.tone(523, 0.3, 'sine', 0.1); this.tone(784, 0.4, 'sine', 0.09, null, 0.08); this.tone(1046, 0.5, 'sine', 0.06, null, 0.16); }
  eat() { this.tone(440, 0.08, 'sine', 0.1, 620); this.tone(560, 0.08, 'sine', 0.08, 700, 0.07); }
  hurt() { this.tone(220, 0.18, 'sawtooth', 0.12, 110); }
  growl() { this.tone(70, 0.7, 'sawtooth', 0.1, 45); this.tone(55, 0.7, 'square', 0.05, 38, 0.1); }
  nightfall() { this.tone(392, 0.5, 'sine', 0.08, 196); this.tone(311, 0.6, 'sine', 0.07, 155, 0.2); }
  dawn() { this.tone(523, 0.4, 'sine', 0.09); this.tone(659, 0.4, 'sine', 0.09, null, 0.12); this.tone(784, 0.6, 'sine', 0.09, null, 0.24); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.1, null, i * 0.15)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.09, null, i * 0.18)); }
}
