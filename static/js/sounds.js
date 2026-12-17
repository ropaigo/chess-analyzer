// Synthesized wooden chess sounds via Web Audio API (zero external audio files)
// Hardened for Safari / macOS Web App / iPadOS ('suspended' + Apple 'interrupted' recovery + silent-buffer unlock)

class ChessSounds {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this._unlocked = false;
    this._bindUnlockListeners();
  }

  _bindUnlockListeners() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      if (!this.enabled) return;
      this._unlockContext();
    };
    window.addEventListener('touchstart', unlock, { passive: true, capture: true });
    window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
    window.addEventListener('mousedown', unlock, { passive: true, capture: true });
    window.addEventListener('keydown', unlock, { passive: true, capture: true });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.enabled && this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
    });
    window.addEventListener('pageshow', () => {
      if (this.enabled && this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  _getOrCreateCtx() {
    if (!this.enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      try {
        this.ctx = new AudioCtx();
        this._unlocked = false;
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  _unlockContext() {
    const ctx = this._getOrCreateCtx();
    if (!ctx) return;

    // On iOS/iPadOS Safari, state can be 'suspended' OR 'interrupted' after backgrounding/sleep
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }

    if (!this._unlocked) {
      try {
        // Play a 1-sample silent buffer inside user gesture to permanently unlock WebKit audio output
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
        this._unlocked = true;
      } catch {
        // ignore
      }
    }
  }

  _run(fn) {
    const ctx = this._getOrCreateCtx();
    if (!ctx) return;

    if (ctx.state === 'running') {
      try {
        fn(ctx, ctx.currentTime);
      } catch {
        // ignore
      }
      return;
    }

    // Safari / iPadOS ('suspended' or 'interrupted'): wait for resume() BEFORE scheduling oscillators
    // so notes are never scheduled into a frozen AudioContext clock and dropped silently!
    ctx
      .resume()
      .then(() => {
        if (this.enabled && this.ctx === ctx && ctx.state === 'running') {
          try {
            fn(ctx, ctx.currentTime + 0.005);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }

  playMove(moveObj) {
    this._run((ctx, now) => {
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
    });
  }

  playSuccess() {
    this._run((ctx, now) => {
      this._tone(ctx, 587, 587, 0.09, 0.11, 'sine', now);
      this._tone(ctx, 880, 880, 0.14, 0.12, 'sine', now + 0.07);
    });
  }

  playComplete() {
    this._run((ctx, now) => {
      this._tone(ctx, 523, 523, 0.1, 0.11, 'sine', now);
      this._tone(ctx, 659, 659, 0.1, 0.11, 'sine', now + 0.08);
      this._tone(ctx, 784, 784, 0.16, 0.13, 'sine', now + 0.16);
    });
  }

  playError() {
    this._run((ctx, now) => {
      this._tone(ctx, 190, 125, 0.14, 0.15, 'triangle', now);
      this._tone(ctx, 150, 105, 0.14, 0.12, 'sine', now + 0.07);
    });
  }

  playBrilliant() {
    this._run((ctx, now) => {
      const notes = [1046.5, 1318.5, 1568.0, 1975.5, 2093.0];
      notes.forEach((freq, i) => {
        this._tone(ctx, freq, freq * 1.004, 0.34, 0.095 - i * 0.01, 'sine', now + i * 0.055);
        this._tone(ctx, freq * 0.5, freq * 0.5, 0.24, 0.045, 'triangle', now + i * 0.055);
      });
    });
  }

  playGreat() {
    this._run((ctx, now) => {
      this._tone(ctx, 784.0, 784.0, 0.16, 0.11, 'sine', now);
      this._tone(ctx, 1174.7, 1174.7, 0.28, 0.12, 'sine', now + 0.085);
      this._tone(ctx, 587.3, 587.3, 0.22, 0.05, 'triangle', now + 0.085);
    });
  }

  playBlunder() {
    this._run((ctx, now) => {
      this._tone(ctx, 165, 118, 0.16, 0.16, 'sawtooth', now);
      this._tone(ctx, 125, 86, 0.24, 0.15, 'triangle', now + 0.09);
    });
  }

  playTricky() {
    this._run((ctx, now) => {
      const notes = [880.0, 1046.5, 1244.5, 1568.0];
      notes.forEach((freq, i) => {
        this._tone(ctx, freq, freq * 1.01, 0.22, 0.085, 'triangle', now + i * 0.06);
      });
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
