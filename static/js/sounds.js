// Bulletproof Chess Sound Engine for macOS Safari Web Apps, iPadOS PWAs, Android & Desktop
// Generates real 16-bit PCM .wav Blobs in memory and plays them via native HTML5 <audio> pools
// (immune to WebKit AudioContext 'interrupted' lockups & WASM thread starvation!)

const SAMPLE_RATE = 22050;

function encodeWavBlobUrl(samples) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

function makeBuffer(durationSec) {
  return new Float32Array(Math.ceil(SAMPLE_RATE * durationSec));
}

function mixTone(buf, startSec, durSec, startFreq, endFreq, vol, wave = 'sine') {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const count = Math.floor(durSec * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= buf.length) continue;
    const t = i / count;
    const freq = startFreq * Math.pow(endFreq / startFreq, t);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    let val = 0;
    if (wave === 'sine') {
      val = Math.sin(phase);
    } else if (wave === 'triangle') {
      val = (2 / Math.PI) * Math.asin(Math.sin(phase));
    } else if (wave === 'sawtooth') {
      val = 2 * ((phase / (2 * Math.PI)) % 1) - 1;
    }
    // Smooth attack (2ms) + exponential decay
    const attack = Math.min(1, i / (SAMPLE_RATE * 0.002));
    const decay = Math.exp(-t * 4.8);
    buf[idx] += val * vol * attack * decay;
  }
}

function mixWoodClick(buf, startSec, durSec, vol, resonanceHz = 720) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const count = Math.floor(durSec * SAMPLE_RATE);
  let lp = 0;
  const alpha = Math.min(0.95, (2 * Math.PI * resonanceHz) / SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= buf.length) continue;
    const t = i / count;
    const noise = Math.random() * 2 - 1;
    lp += alpha * (noise - lp);
    const env = Math.exp(-t * 9.5);
    buf[idx] += lp * vol * env;
  }
}

function buildAllSoundUrls() {
  const urls = {};

  // 1. Standard wooden move
  {
    const b = makeBuffer(0.09);
    mixWoodClick(b, 0, 0.045, 0.55, 760);
    mixTone(b, 0, 0.065, 195, 92, 0.38, 'sine');
    urls.move = encodeWavBlobUrl(b);
  }

  // 2. Capture (crisper, punchier wood impact)
  {
    const b = makeBuffer(0.11);
    mixWoodClick(b, 0, 0.065, 0.78, 1050);
    mixTone(b, 0, 0.085, 240, 82, 0.45, 'triangle');
    urls.capture = encodeWavBlobUrl(b);
  }

  // 3. Check / Checkmate
  {
    const b = makeBuffer(0.16);
    mixWoodClick(b, 0, 0.04, 0.45, 900);
    mixTone(b, 0, 0.11, 540, 270, 0.36, 'triangle');
    mixTone(b, 0.03, 0.11, 810, 440, 0.25, 'sine');
    urls.check = encodeWavBlobUrl(b);
  }

  // 4. Castling (double wooden thock)
  {
    const b = makeBuffer(0.19);
    mixWoodClick(b, 0, 0.045, 0.52, 720);
    mixTone(b, 0, 0.06, 185, 95, 0.34, 'sine');
    mixWoodClick(b, 0.09, 0.045, 0.55, 790);
    mixTone(b, 0.09, 0.065, 205, 105, 0.36, 'sine');
    urls.castle = encodeWavBlobUrl(b);
  }

  // 5. Success (2-note clean chime)
  {
    const b = makeBuffer(0.24);
    mixTone(b, 0, 0.12, 587.3, 587.3, 0.3, 'sine');
    mixTone(b, 0.07, 0.16, 880.0, 880.0, 0.34, 'sine');
    urls.success = encodeWavBlobUrl(b);
  }

  // 6. Complete (3-note major chord arpeggio)
  {
    const b = makeBuffer(0.38);
    mixTone(b, 0, 0.14, 523.25, 523.25, 0.28, 'sine');
    mixTone(b, 0.08, 0.14, 659.25, 659.25, 0.28, 'sine');
    mixTone(b, 0.16, 0.21, 783.99, 783.99, 0.34, 'sine');
    urls.complete = encodeWavBlobUrl(b);
  }

  // 7. Error (soft descending low double-tone)
  {
    const b = makeBuffer(0.24);
    mixTone(b, 0, 0.15, 195, 128, 0.36, 'triangle');
    mixTone(b, 0.07, 0.16, 152, 105, 0.3, 'sine');
    urls.error = encodeWavBlobUrl(b);
  }

  // 8. Brilliant (!! — shimmering crystalline arpeggio)
  {
    const b = makeBuffer(0.62);
    const notes = [1046.5, 1318.5, 1568.0, 1975.5, 2093.0];
    notes.forEach((f, i) => {
      mixTone(b, i * 0.055, 0.32, f, f * 1.003, 0.22 - i * 0.015, 'sine');
      mixTone(b, i * 0.055, 0.22, f * 0.5, f * 0.5, 0.12, 'triangle');
    });
    urls.brilliant = encodeWavBlobUrl(b);
  }

  // 9. Great (! — crisp heroic fifth)
  {
    const b = makeBuffer(0.42);
    mixTone(b, 0, 0.18, 784.0, 784.0, 0.28, 'sine');
    mixTone(b, 0.085, 0.3, 1174.7, 1174.7, 0.32, 'sine');
    mixTone(b, 0.085, 0.22, 587.3, 587.3, 0.14, 'triangle');
    urls.great = encodeWavBlobUrl(b);
  }

  // 10. Blunder (?? — dramatic low impact)
  {
    const b = makeBuffer(0.36);
    mixTone(b, 0, 0.18, 170, 118, 0.34, 'sawtooth');
    mixTone(b, 0.09, 0.25, 128, 84, 0.38, 'triangle');
    urls.blunder = encodeWavBlobUrl(b);
  }

  // 11. Tricky (!? — playful mysterious violet arpeggio)
  {
    const b = makeBuffer(0.46);
    const notes = [880.0, 1046.5, 1244.5, 1568.0];
    notes.forEach((f, i) => {
      mixTone(b, i * 0.06, 0.22, f, f * 1.008, 0.24, 'triangle');
    });
    urls.tricky = encodeWavBlobUrl(b);
  }

  return urls;
}

class ChessSounds {
  constructor() {
    this.enabled = true;
    this.urls = null;
    this.pools = new Map(); // name -> { els: HTMLAudioElement[], idx: number }
    this._initialized = false;
    this._initAudioSession();
    this._bindUnlock();
  }

  _initAudioSession() {
    // Safari 17+ / iPadOS 17+: route through 'playback' session so audio stays active and crisp
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      // ignore
    }
  }

  _ensurePools() {
    if (this._initialized || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    this._initialized = true;
    try {
      this.urls = buildAllSoundUrls();
      for (const [name, url] of Object.entries(this.urls)) {
        const poolSize = name === 'move' || name === 'capture' ? 4 : 2;
        const els = [];
        for (let i = 0; i < poolSize; i++) {
          const a = new Audio(url);
          a.preload = 'auto';
          a.playsInline = true;
          a.volume = 0.85;
          els.push(a);
        }
        this.pools.set(name, { els, idx: 0 });
      }
    } catch {
      this._initialized = false;
    }
  }

  _bindUnlock() {
    if (typeof window === 'undefined') return;
    let primingsDone = false;
    const prime = () => {
      if (!this.enabled) return;
      this._ensurePools();
      if (primingsDone) return;
      primingsDone = true;
      // Prime one silent play on first user gesture so iOS/iPadOS/macOS Safari unlocks HTML5 <audio>
      const movePool = this.pools.get('move');
      if (movePool?.els?.[0]) {
        const el = movePool.els[0];
        const prevVol = el.volume;
        el.volume = 0;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            el.pause();
            el.currentTime = 0;
            el.volume = prevVol;
          }).catch(() => {
            el.volume = prevVol;
            primingsDone = false;
          });
        } else {
          el.volume = prevVol;
        }
      }
    };
    window.addEventListener('touchstart', prime, { passive: true, capture: true });
    window.addEventListener('pointerdown', prime, { passive: true, capture: true });
    window.addEventListener('keydown', prime, { passive: true, capture: true });
  }

  _play(name) {
    if (!this.enabled) return;
    this._ensurePools();
    const pool = this.pools.get(name);
    if (!pool || !pool.els.length) return;

    const el = pool.els[pool.idx];
    pool.idx = (pool.idx + 1) % pool.els.length;
    try {
      el.pause();
      el.currentTime = 0;
      el.volume = 0.85;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // If Safari blocked an element, create a fresh one-shot Audio instance on the same Blob URL
          try {
            const fresh = new Audio(this.urls[name]);
            fresh.volume = 0.85;
            fresh.play().catch(() => {});
          } catch {
            // ignore
          }
        });
      }
    } catch {
      // ignore
    }
  }

  playMove(moveObj) {
    if (moveObj?.san?.includes('+') || moveObj?.san?.includes('#')) {
      this._play('check');
    } else if (moveObj?.captured) {
      this._play('capture');
    } else if (moveObj?.flags?.includes('k') || moveObj?.flags?.includes('q')) {
      this._play('castle');
    } else {
      this._play('move');
    }
  }

  playSuccess() {
    this._play('success');
  }

  playComplete() {
    this._play('complete');
  }

  playError() {
    this._play('error');
  }

  playBrilliant() {
    this._play('brilliant');
  }

  playGreat() {
    this._play('great');
  }

  playBlunder() {
    this._play('blunder');
  }

  playTricky() {
    this._play('tricky');
  }
}

export const sounds = new ChessSounds();
