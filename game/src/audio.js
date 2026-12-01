// Synthesized sound effects: no audio files, everything is an oscillator or a
// filtered noise burst through the Web Audio API. Created lazily on the first
// user gesture, so the page never needs autoplay permission up front.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, cutoff) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }

  shoot() { this.blip(720, 0.07, 'square', 0.05, 320); }
  pickup(combo) {
    const base = 520 + Math.min(combo, 8) * 60;
    this.blip(base, 0.09, 'sine', 0.09, base * 1.5);
  }
  explode() { this.noise(0.28, 0.22, 900); this.blip(160, 0.22, 'sawtooth', 0.1, 50); }
  hurt() { this.blip(220, 0.3, 'sawtooth', 0.14, 60); this.noise(0.2, 0.14, 500); }
  dash() { this.noise(0.14, 0.1, 2400); }
  wave() { this.blip(392, 0.12, 'triangle', 0.12); setTimeout(() => this.blip(523, 0.18, 'triangle', 0.12), 110); }
  gameOver() {
    this.blip(330, 0.25, 'triangle', 0.12, 220);
    setTimeout(() => this.blip(262, 0.3, 'triangle', 0.12, 175), 220);
    setTimeout(() => this.blip(196, 0.5, 'triangle', 0.12, 130), 480);
  }
}
