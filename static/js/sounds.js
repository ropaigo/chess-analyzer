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
