// TUMBLEWORKS sounds — every sound is synthesized with WebAudio in code:
// soft clicks, wooden thuds, a bomb's noise burst and a win arpeggio. No audio files.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastThud = 0;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  unlock() { this.ensure(); }

  tone(freq, dur, type, vol, slideTo) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  noise(dur, vol, lowpass) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 900;
    const gain = ctx.createGain();
    gain.gain.value = vol || 0.3;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }

  click() { this.tone(660, 0.06, 'triangle', 0.12); }
  place() { this.tone(330, 0.09, 'triangle', 0.16, 520); }
  erase() { this.tone(300, 0.1, 'sawtooth', 0.07, 120); }
  thud(power) {
    const now = performance.now();
    if (now - this.lastThud < 90) return;
    this.lastThud = now;
    this.noise(0.12, 0.12 + power * 0.25, 500 + power * 600);
    this.tone(90 + power * 60, 0.12, 'sine', 0.2 + power * 0.2, 50);
  }
  explosion() {
    this.noise(0.55, 0.5, 700);
    this.tone(140, 0.5, 'sine', 0.35, 32);
  }
  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 'triangle', 0.2), i * 110));
  }
  lose() {
    this.tone(220, 0.3, 'triangle', 0.15, 110);
    setTimeout(() => this.tone(165, 0.4, 'triangle', 0.15, 90), 160);
  }
}
