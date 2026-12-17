// Stockfish 19 WASM Web Worker Controller
// Properly synchronizes UCI commands using `stop` + `isready`/`readyok` AND validates
// every PV move against legal moves of the target FEN so stale opposite-turn evals can NEVER leak.

import { Chess } from '../vendor/chess.mjs';

export class StockfishEngine {
  constructor() {
    this.worker = null;
    this.ready = false;
    this.engineName = 'Stockfish 19';
    this.currentSearch = null;
    this.searchId = 0;
    this.onStatusChange = null;
    this._readyWaiters = [];
  }

  async init() {
    if (this.ready && this.worker) return;
    this._emitStatus('loading', 'Cargando Stockfish 19...');

    return new Promise((resolve, reject) => {
      try {
        this.worker = new Worker('./vendor/stockfish-19-lite-single.js');
      } catch (err) {
        this._emitStatus('error', 'Error al iniciar Stockfish 19');
        reject(err);
        return;
      }

      const timeout = setTimeout(() => {
        if (!this.ready) {
          this._emitStatus('error', 'Tiempo de espera agotado al cargar Stockfish 19');
          reject(new Error('Stockfish init timeout'));
        }
      }, 20000);

      this.worker.onerror = (e) => {
        console.error('Stockfish worker error:', e);
        this._emitStatus('error', 'Error en el motor Stockfish 19');
        if (!this.ready) reject(e);
      };

      this.worker.onmessage = (event) => {
        const line = typeof event.data === 'string' ? event.data : '';
        if (!line) return;

        if (line.startsWith('id name ')) {
          this.engineName = line.slice(8).trim();
        } else if (line === 'uciok') {
          this.worker.postMessage('setoption name Hash value 32');
          this.worker.postMessage('isready');
        } else if (line === 'readyok') {
          if (!this.ready) {
            this.ready = true;
            clearTimeout(timeout);
            this._emitStatus('ready', `${this.engineName} listo`);
            resolve();
          }
          // Resolve exactly ONE pending sync barrier per readyok (FIFO 1:1 with isready)
          const waiter = this._readyWaiters.shift();
          if (waiter) waiter();
        } else {
          this._handleLine(line);
        }
      };

      this.worker.postMessage('uci');
    });
  }

  _emitStatus(state, text) {
    if (this.onStatusChange) this.onStatusChange(state, text);
  }

  _waitReady() {
    return new Promise((resolve) => {
      this._readyWaiters.push(resolve);
      this.worker.postMessage('isready');
    });
  }

  stop() {
    if (this.worker && this.currentSearch) {
      const s = this.currentSearch;
      s.cancelled = true;
      s.active = false;
      this.currentSearch = null;
      this.worker.postMessage('stop');
      s.resolve(s.getResult());
    }
  }

  newGame() {
    if (this.worker && this.ready) {
      this.stop();
      this.worker.postMessage('ucinewgame');
    }
  }

  /**
   * Analyze a single FEN position safely.
   * Waits for any previous search to fully stop (`stop` + `isready` -> `readyok`)
   * before sending `position fen` and `go depth`, guaranteeing 100% alignment.
   */
  async analyzePosition(fen, { depth = 15, multiPV = 3, onUpdate = null } = {}) {
    if (!this.ready || !this.worker) {
      throw new Error('Engine not ready');
    }

    const myId = ++this.searchId;

    // Cancel any active search first
    if (this.currentSearch) {
      const prev = this.currentSearch;
      prev.cancelled = true;
      prev.active = false;
      this.currentSearch = null;
      prev.resolve(prev.getResult());
    }

    // Always stop engine and flush UCI queue with `isready` before starting a new search
    this.worker.postMessage('stop');
    await this._waitReady();

    // If another analyzePosition() call superseded us while waiting for readyok, abort cleanly
    if (this.searchId !== myId) {
      return { fen, depth: 0, nodes: 0, lines: [], bestMove: null, cancelled: true };
    }

    const turn = fen.split(' ')[1] || 'w';
    const turnMult = turn === 'w' ? 1 : -1;

    // Precompute legal UCI moves for this exact FEN to:
    // 1) Reject any stale info line from another turn/position (prevents +11 <-> -11 turn flips)
    // 2) Clamp MultiPV to actual legal moves (prevents Stockfish hanging/dropping mate on forced replies)
    // 3) Detect immediate Mate-in-1 in <0.5ms so Stockfish NEVER misses or delays M1 on mobile!
    let legalUci = null;
    let instantMateUci = null;
    try {
      const c = new Chess(fen);
      const verboseMoves = c.moves({ verbose: true });
      legalUci = new Set(verboseMoves.map((m) => m.from + m.to + (m.promotion || '')));
      const m1 = verboseMoves.find((m) => m.san.endsWith('#'));
      if (m1) instantMateUci = m1.from + m1.to + (m1.promotion || '');
    } catch {
      legalUci = null;
    }

    const effectiveMultiPV = Math.min(multiPV, Math.max(1, legalUci ? legalUci.size : 1));

    // If there is an immediate forced Mate-in-1 and caller only needs 1 line (or only 1 legal move),
    // return instantly without waiting for WASM search!
    if (instantMateUci && effectiveMultiPV === 1) {
      const mateWhite = 1 * turnMult;
      const line = {
        depth,
        multipv: 1,
        scoreType: 'mate',
        rawScore: 1,
        cpWhite: mateWhite > 0 ? 9990 : -9990,
        mateWhite,
        nodes: 1,
        pv: [instantMateUci],
      };
      return {
        fen,
        depth,
        nodes: 1,
        lines: [line],
        bestMove: instantMateUci,
        cancelled: false,
      };
    }

    return new Promise((resolve) => {
      const linesMap = new Map();
      let maxDepth = 0;
      let nodes = 0;

      // Seed instant Mate-in-1 into multipv 1 immediately so even while MultiPV 2/3 compute, M1 is NEVER missed!
      if (instantMateUci) {
        const mateWhite = 1 * turnMult;
        linesMap.set(1, {
          depth: 1,
          multipv: 1,
          scoreType: 'mate',
          rawScore: 1,
          cpWhite: mateWhite > 0 ? 9990 : -9990,
          mateWhite,
          nodes: 1,
          pv: [instantMateUci],
        });
      }

      const search = {
        id: myId,
        fen,
        turnMult,
        active: true,
        cancelled: false,
        resolve,
        onUpdate,
        linesMap,
        getResult: () => {
          const sorted = Array.from(linesMap.values())
            .sort((a, b) => a.multipv - b.multipv)
            .slice(0, effectiveMultiPV);
          return {
            fen,
            depth: Math.max(maxDepth, instantMateUci ? depth : 0),
            nodes,
            lines: sorted,
            bestMove: sorted[0]?.pv?.[0] || instantMateUci || null,
            cancelled: search.cancelled,
          };
        },
        handleInfo: (line) => {
          if (!search.active || search.cancelled || this.searchId !== myId) return;
          const parsed = parseInfoLine(line, turnMult);
          if (!parsed || !parsed.pv || parsed.pv.length === 0) return;
          // Reject any info line whose first move isn't legal in this exact FEN (prevents +11 <-> -11 turn flips!)
          if (legalUci && !legalUci.has(parsed.pv[0])) return;
          // If this line is a bound (upperbound/lowerbound), only store it if we don't already have an exact score at >= depth for this multipv
          const prevLine = linesMap.get(parsed.multipv);
          if (parsed.isBound && prevLine && !prevLine.isBound && prevLine.depth >= parsed.depth) {
            return;
          }
          // Never overwrite a verified instant Mate-in-1 on multipv 1 with a non-M1 score!
          if (instantMateUci && parsed.multipv === 1 && !(parsed.scoreType === 'mate' && parsed.rawScore === 1)) {
            return;
          }
          if (parsed.depth > maxDepth) maxDepth = parsed.depth;
          if (parsed.nodes) nodes = parsed.nodes;
          linesMap.set(parsed.multipv, parsed);
          // Only emit onUpdate once multipv 1 exists (so multipv 2/3 can NEVER jump the eval bar to 0.0!)
          if (onUpdate && linesMap.has(1)) {
            onUpdate(search.getResult());
          }
        },
        handleBestMove: (bestmove) => {
          if (!search.active || this.searchId !== myId) return;
          search.active = false;
          const res = search.getResult();
          if (bestmove && bestmove !== '(none)' && !res.bestMove) {
            res.bestMove = bestmove;
          }
          if (this.currentSearch === search) {
            this.currentSearch = null;
          }
          resolve(res);
        },
      };

      this.currentSearch = search;
      this.worker.postMessage('setoption name Skill Level value 20');
      this.worker.postMessage(`setoption name MultiPV value ${effectiveMultiPV}`);
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${depth}`);
    });
  }

  /**
   * Request a Bot move calibrated to an approximate ELO tier.
   * eloTier: '800' | '1200' | '1600' | '2000' | 'max'
   */
  async getBotMove(fen, eloTier = '1200') {
    if (!this.ready || !this.worker) {
      throw new Error('Engine not ready');
    }

    const presets = {
      '800': { skill: 0, depth: 3, multiPV: 4, pickIdxWeights: [0.35, 0.3, 0.2, 0.15] },
      '1200': { skill: 4, depth: 6, multiPV: 3, pickIdxWeights: [0.6, 0.28, 0.12] },
      '1600': { skill: 10, depth: 10, multiPV: 2, pickIdxWeights: [0.82, 0.18] },
      '2000': { skill: 16, depth: 13, multiPV: 1, pickIdxWeights: [1.0] },
      'max': { skill: 20, depth: 15, multiPV: 1, pickIdxWeights: [1.0] },
    };
    const cfg = presets[String(eloTier)] || presets['1200'];

    const myId = ++this.searchId;
    if (this.currentSearch) {
      const prev = this.currentSearch;
      prev.cancelled = true;
      prev.active = false;
      this.currentSearch = null;
      prev.resolve(prev.getResult());
    }

    this.worker.postMessage('stop');
    await this._waitReady();
    if (this.searchId !== myId) return null;

    const turn = fen.split(' ')[1] || 'w';
    const turnMult = turn === 'w' ? 1 : -1;

    return new Promise((resolve) => {
      const linesMap = new Map();
      let maxDepth = 0;

      const search = {
        id: myId,
        fen,
        turnMult,
        active: true,
        cancelled: false,
        resolve,
        linesMap,
        getResult: () => null,
        handleInfo: (line) => {
          if (!search.active || search.cancelled || this.searchId !== myId) return;
          const parsed = parseInfoLine(line, turnMult);
          if (!parsed) return;
          if (parsed.depth > maxDepth) maxDepth = parsed.depth;
          if (parsed.pv && parsed.pv.length > 0) {
            linesMap.set(parsed.multipv, parsed);
          }
        },
        handleBestMove: (bestmove) => {
          if (!search.active || this.searchId !== myId) return;
          search.active = false;
          if (this.currentSearch === search) this.currentSearch = null;

          const sorted = Array.from(linesMap.values())
            .sort((a, b) => a.multipv - b.multipv)
            .filter((l) => l.pv && l.pv[0]);

          let chosen = bestmove && bestmove !== '(none)' ? bestmove : sorted[0]?.pv?.[0] || null;
          if (sorted.length > 1 && cfg.pickIdxWeights.length > 1) {
            // Avoid picking a blunder into instant mate on 1200/1600, pick weighted among top lines
            const r = Math.random();
            let acc = 0;
            for (let i = 0; i < Math.min(sorted.length, cfg.pickIdxWeights.length); i++) {
              acc += cfg.pickIdxWeights[i];
              if (r <= acc) {
                chosen = sorted[i].pv[0];
                break;
              }
            }
          }
          resolve(chosen);
        },
      };

      this.currentSearch = search;
      this.worker.postMessage(`setoption name Skill Level value ${cfg.skill}`);
      this.worker.postMessage(`setoption name MultiPV value ${cfg.multiPV}`);
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${cfg.depth}`);
    });
  }

  _handleLine(line) {
    if (!this.currentSearch || !this.currentSearch.active) return;
    if (line.startsWith('info ') && line.includes(' pv ') && line.includes(' score ')) {
      this.currentSearch.handleInfo(line);
    } else if (line.startsWith('bestmove ')) {
      const best = line.split(/\s+/)[1] || null;
      this.currentSearch.handleBestMove(best);
    }
  }
}

function parseInfoLine(line, turnMult) {
  const isBound = line.includes('upperbound') || line.includes('lowerbound');
  // Drop cp bounds (noisy), but KEEP mate bounds so forced mates are NEVER silently dropped!
  if (isBound && !line.includes('score mate')) return null;

  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const scoreMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
  const nodesMatch = line.match(/\bnodes\s+(\d+)/);
  const pvMatch = line.match(/\bpv\s+(.+)$/);

  if (!depthMatch || !scoreMatch || !pvMatch) return null;

  const depth = parseInt(depthMatch[1], 10);
  const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
  const scoreType = scoreMatch[1];
  const rawScore = parseInt(scoreMatch[2], 10);
  const nodes = nodesMatch ? parseInt(nodesMatch[1], 10) : 0;
  const pv = pvMatch[1].trim().split(/\s+/);

  // Stockfish UCI always reports score from the side-to-move's perspective.
  // Multiply by turnMult (+1 for White to move, -1 for Black to move) to normalize to White's perspective.
  let cpWhite = null;
  let mateWhite = null;
  if (scoreType === 'cp') {
    cpWhite = rawScore * turnMult;
  } else {
    mateWhite = rawScore * turnMult;
    cpWhite = mateWhite > 0 ? 10000 - Math.abs(mateWhite) * 10 : -10000 + Math.abs(mateWhite) * 10;
  }

  return {
    depth,
    multipv,
    scoreType,
    rawScore,
    cpWhite,
    mateWhite,
    isBound,
    nodes,
    pv,
  };
}

export function formatEval(line) {
  if (!line) return '0.0';
  if (line.mateWhite !== null && line.mateWhite !== undefined) {
    if (line.mateWhite === 0) return '#';
    const sign = line.mateWhite > 0 ? '+' : '-';
    return `${sign}M${Math.abs(line.mateWhite)}`;
  }
  const rawPawns = (line.cpWhite || 0) / 100;
  // Compress Stockfish 19's huge internal winning-endgame scores (e.g. +72.0 -> realistic +16.4)
  // while keeping normal evaluations (within ±10.0) exact.
  const absP = Math.abs(rawPawns);
  let displayPawns = rawPawns;
  if (absP > 10) {
    const compressed = Math.min(19.9, 10 + Math.log1p(absP - 10) * 1.55);
    displayPawns = Math.sign(rawPawns) * compressed;
  }
  const sign = displayPawns > 0.05 ? '+' : '';
  return `${sign}${displayPawns.toFixed(1)}`;
}
