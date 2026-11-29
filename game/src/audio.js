// LUMEN CLASH — audio.js
// WebAudio-synthesised sound (no audio files): whoosh per swing weight,
// impact thud+crack per hit class, guard clink, throw slam, super riser +
// detonation, KO bell (the Sunken Bell of the arena). M mute, P pause.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol, freq, q = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  }
  playEvent(ev) {
    if (!this.ctx || this.muted) return;
    switch (ev.type) {
      case 'swing': this.noise(0.12, 0.25, 900, 0.8); break;
      case 'hit':
        if (ev.kind === 'super') { this.tone(70, 0.5, 'sine', 0.6, 35); this.noise(0.4, 0.5, 300, 0.5); }
        else if (ev.kind === 'heavy' || ev.kind === 'special') { this.tone(90, 0.18, 'sine', 0.55, 45); this.noise(0.15, 0.4, 1200, 1); }
        else { this.tone(140, 0.08, 'square', 0.25, 90); this.noise(0.07, 0.3, 2400, 1); }
        break;
      case 'block': this.tone(1800, 0.06, 'square', 0.18, 1200); this.noise(0.05, 0.2, 3600, 2); break;
      case 'throw': this.tone(60, 0.3, 'sine', 0.6, 30); this.noise(0.2, 0.4, 200, 0.5); break;
      case 'superStart': this.tone(220, 0.7, 'sawtooth', 0.22, 880); break;
      case 'ko': this.tone(196, 1.6, 'sine', 0.5, 98); this.tone(294, 1.2, 'sine', 0.25, 147); break;
      case 'fight': this.tone(440, 0.12, 'square', 0.25); this.tone(660, 0.2, 'square', 0.25); break;
      default: break;
    }
  }
}
