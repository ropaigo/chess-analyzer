// Synthesized wooden chess sounds via Web Audio API (zero external audio files)

class ChessSounds {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playMove(moveObj) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (moveObj?.san?.includes('+') || moveObj?.san?.includes('#')) {
      this._tone(ctx, 520, 260, 0.09, 0.14, 'triangle', now);
      this._tone(ctx, 780, 420, 0.08, 0.09, 'sine', now + 0.03);
    } else if (moveObj?.captured) {
      this._noiseClick(ctx, 0.065, 0.2, 950, now);
      this._tone(ctx, 210, 85, 0.075, 0.16, 'triangle', now);
    } else if (moveObj?.flags?.includes('k') || moveObj?.flags?.includes('q')) {
      this._noiseClick(ctx, 0.045, 0.14, 700, now);
      this._tone(ctx, 180, 95, 0.055, 0.12, 'sine', now);
      this._noiseClick(ctx, 0.045, 0.14, 760, now + 0.09);
      this._tone(ctx, 200, 105, 0.055, 0.12, 'sine', now + 0.09);
    } else {
      this._noiseClick(ctx, 0.045, 0.14, 720, now);
      this._tone(ctx, 185, 92, 0.06, 0.12, 'sine', now);
    }
  }

  playSuccess() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._tone(ctx, 587, 587, 0.09, 0.11, 'sine', now);
    this._tone(ctx, 880, 880, 0.14, 0.12, 'sine', now + 0.07);
  }

  playComplete() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._tone(ctx, 523, 523, 0.1, 0.11, 'sine', now);
    this._tone(ctx, 659, 659, 0.1, 0.11, 'sine', now + 0.08);
    this._tone(ctx, 784, 784, 0.16, 0.13, 'sine', now + 0.16);
  }

  playError() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._tone(ctx, 190, 125, 0.14, 0.15, 'triangle', now);
    this._tone(ctx, 150, 105, 0.14, 0.12, 'sine', now + 0.07);
  }

  playBrilliant() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Shimmering electric-teal crystalline chord arpeggio (C6 → E6 → G6 → B6 → C7)
    const notes = [1046.5, 1318.5, 1568.0, 1975.5, 2093.0];
    notes.forEach((freq, i) => {
      this._tone(ctx, freq, freq * 1.004, 0.34, 0.095 - i * 0.01, 'sine', now + i * 0.055);
      this._tone(ctx, freq * 0.5, freq * 0.5, 0.24, 0.045, 'triangle', now + i * 0.055);
    });
  }

  playGreat() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp heroic fifth chime (G5 → D6)
    this._tone(ctx, 784.0, 784.0, 0.16, 0.11, 'sine', now);
    this._tone(ctx, 1174.7, 1174.7, 0.28, 0.12, 'sine', now + 0.085);
    this._tone(ctx, 587.3, 587.3, 0.22, 0.05, 'triangle', now + 0.085);
  }

  playBlunder() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Dramatic low double-thud
    this._tone(ctx, 165, 118, 0.16, 0.16, 'sawtooth', now);
    this._tone(ctx, 125, 86, 0.24, 0.15, 'triangle', now + 0.09);
  }

  playTricky() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Mysterious playful violet arpeggio (A5 → C6 → Eb6 → G6)
    const notes = [880.0, 1046.5, 1244.5, 1568.0];
    notes.forEach((freq, i) => {
      this._tone(ctx, freq, freq * 1.01, 0.22, 0.085, 'triangle', now + i * 0.06);
    });
  }

  _tone(ctx, startFreq, endFreq, dur, vol, type, startTime) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + dur);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + dur);
  }

  _noiseClick(ctx, dur, vol, filterFreq, startTime) {
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(1.4, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }
}

export const sounds = new ChessSounds();
