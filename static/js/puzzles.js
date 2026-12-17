// Dedicated Chess.com-style Puzzles Hub Controller
// Features: ELO Rating, Streak, 2-Step Hints, Ver Solución animation, Marathon (3 lives), & Stockfish 19 handoff.

import { Chess } from '../vendor/chess.mjs';
import { PUZZLE_CATEGORIES, PUZZLES_LIBRARY } from './puzzles_data.js?v=7';
import { COACH_AVATAR_SVG, getClassificationIconSvg } from './icons.js';
import { sounds } from './sounds.js?v=7';

export class PuzzlesController {
  constructor({ board, store, onSendToAnalyzer, onUpdatePlayerLabels }) {
    this.board = board;
    this.store = store;
    this.onSendToAnalyzer = onSendToAnalyzer;
    this.onUpdatePlayerLabels = onUpdatePlayerLabels;

    this.root = document.getElementById('view-puzzles');
    this.category = 'all';
    this.difficulty = 'all'; // 'all' | 'facil' | 'medio' | 'dificil'

    this.marathon = null; // { active, lives, score, queue, idx }
    this.session = null; // active puzzle state
    this._timer = null;
  }

  _getStats() {
    if (!this.store.state.puzzles) {
      this.store.state.puzzles = {
        elo: 1000,
        streak: 0,
        bestStreak: 0,
        solved: 0,
        solvedIds: {},
        bestMarathon: 0,
      };
    }
    return this.store.state.puzzles;
  }

  _save() {
    this.store.touchActivity();
    this.store.save();
  }

  clearTimers() {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }

  enterPuzzlesMode() {
    this.clearTimers();
    if (!this.session) {
      this.loadNextPuzzle();
    } else {
      this._renderBoard();
      this._renderUI();
    }
  }

  _getFilteredPool() {
    return PUZZLES_LIBRARY.filter((p) => {
      if (this.category !== 'all' && p.category !== this.category) return false;
      if (this.difficulty !== 'all' && p.difficulty !== this.difficulty) return false;
      return true;
    });
  }

  loadNextPuzzle(avoidId = null) {
    this.clearTimers();

    if (this.marathon?.active) {
      if (this.marathon.lives <= 0 || this.marathon.idx >= this.marathon.queue.length) {
        this._finishMarathon();
        return;
      }
      const nextP = this.marathon.queue[this.marathon.idx++];
      this.startPuzzle(nextP);
      return;
    }

    const pool = this._getFilteredPool();
    if (pool.length === 0) {
      this.session = null;
      this._renderUI();
      return;
    }

    const stats = this._getStats();
    // Prefer unsolved puzzles first, avoiding immediate repeat
    const unsolved = pool.filter((p) => !stats.solvedIds[p.id] && p.id !== avoidId);
    const candidates = unsolved.length > 0 ? unsolved : pool.filter((p) => p.id !== avoidId);
    const pickPool = candidates.length > 0 ? candidates : pool;
    const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
    this.startPuzzle(chosen);
  }

  _shuffleArray(arr) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  startMarathon() {
    this.clearTimers();
    // Interleave categories & shuffle inside progressive bands (1000→1250, 1250→1450, 1450+)
    // Zero trivial mate-in-1s; every Rush run has a fresh varied order without back-to-back repeats!
    const bands = [
      this._shuffleArray(PUZZLES_LIBRARY.filter((p) => p.rating < 1250)),
      this._shuffleArray(PUZZLES_LIBRARY.filter((p) => p.rating >= 1250 && p.rating < 1450)),
      this._shuffleArray(PUZZLES_LIBRARY.filter((p) => p.rating >= 1450)),
    ];
    const queue = [];
    for (const band of bands) {
      // Spread categories so we don't get two identical themes back-to-back
      const remaining = [...band];
      while (remaining.length > 0) {
        const lastCat = queue.length > 0 ? queue[queue.length - 1].category : null;
        const diffIdx = remaining.findIndex((p) => p.category !== lastCat);
        const pickIdx = diffIdx >= 0 ? diffIdx : 0;
        queue.push(remaining.splice(pickIdx, 1)[0]);
      }
    }
    this.marathon = {
      active: true,
      lives: 3,
      score: 0,
      queue,
      idx: 0,
      ended: false,
    };
    this.loadNextPuzzle();
  }

  stopMarathon() {
    this.marathon = null;
    this.loadNextPuzzle();
  }

  _finishMarathon() {
    const stats = this._getStats();
    if (this.marathon.score > (stats.bestMarathon || 0)) {
      stats.bestMarathon = this.marathon.score;
      this._save();
    }
    this.marathon.active = false;
    this.marathon.ended = true;
    sounds.playComplete();
    this._renderUI();
  }

  startPuzzle(puzzle) {
    this.clearTimers();
    const chess = new Chess(puzzle.fen);

    this.session = {
      puzzle,
      chess,
      stepIdx: 0,
      hintLevel: 0, // 0 = none, 1 = piece glow, 2 = arrow
      failedOnce: false,
      solved: false,
      showingSolution: false,
      lastMove: null,
      lastBadge: null,
      eloDelta: null,
      feedback: {
        type: 'info',
        title: `${puzzle.title} (${puzzle.rating})`,
        text: `Juegan ${puzzle.side === 'w' ? 'Blancas' : 'Negras'}. Encuentra la mejor jugada táctica.`,
      },
    };

    this.board.setFlipped(puzzle.side === 'b');
    this.onUpdatePlayerLabels?.(
      puzzle.side === 'b' ? 'Tú (Negras)' : 'Rival (Negras)',
      puzzle.side === 'w' ? 'Tú (Blancas)' : 'Rival (Blancas)',
      `🧩 ${puzzle.title} · ELO ${puzzle.rating}`
    );

    this._renderBoard(false);
    this._renderUI();
  }

  handleUserMove({ from, to, promotion }) {
    const s = this.session;
    if (!s || s.solved || s.showingSolution) return;
    if (s.chess.turn() !== s.puzzle.side) return;

    const expectedSan = s.puzzle.solution[s.stepIdx];
    if (!expectedSan) return;

    const clone = new Chess(s.chess.fen());
    const played = clone.move({ from, to, promotion });
    if (!played) return;

    const expClone = new Chess(s.chess.fen());
    const expMove = expClone.move(expectedSan);

    // Always accept ANY legal move that delivers immediate checkmate!
    const isImmediateMate = clone.isCheckmate();
    const isCorrect =
      isImmediateMate ||
      (expMove &&
        played.from === expMove.from &&
        played.to === expMove.to &&
        (played.promotion || '') === (expMove.promotion || ''));

    if (!isCorrect) {
      sounds.playError();
      this.board.flashSquare(played.to, 'err');

      if (!s.failedOnce) {
        s.failedOnce = true;
        const stats = this._getStats();
        if (this.marathon?.active) {
          this.marathon.lives--;
          if (this.marathon.lives <= 0) {
            this._finishMarathon();
            return;
          }
        } else {
          const drop = Math.max(8, Math.min(18, Math.round(12 + (stats.elo - s.puzzle.rating) / 80)));
          stats.elo = Math.max(400, stats.elo - drop);
          stats.streak = 0;
          s.eloDelta = -drop;
          this._save();
        }
      }

      s.feedback = {
        type: 'wrong',
        title: `${played.san} no es la solución`,
        text: 'Inténtalo de nuevo o pulsa «💡 Pista» (1º ilumina la pieza, 2º muestra la flecha).',
      };
      this._renderBoard(false);
      this._renderUI();
      return;
    }

    // Correct move!
    const committed = s.chess.move({ from, to, promotion });
    s.lastMove = committed;
    s.lastBadge = { square: committed.to, id: 'best', label: '¡Correcto!' };
    s.stepIdx++;
    s.hintLevel = 0;
    this.board.setHintSquare(null);

    if (s.stepIdx >= s.puzzle.solution.length || s.chess.isCheckmate()) {
      this._markPuzzleSolved();
      return;
    }

    sounds.playSuccess();
    s.feedback = {
      type: 'correct',
      title: `¡Bien! ${committed.san}`,
      text: '¡Sigue así! Encuentra la continuación.',
    };
    this._renderBoard(false);
    this.board.flashSquare(committed.to, 'ok');
    this._renderUI();

    // Auto-play opponent's reply in the puzzle
    const oppSan = s.puzzle.solution[s.stepIdx];
    this._timer = setTimeout(() => {
      this._timer = null;
      if (this.session !== s || s.solved) return;
      const oppMv = s.chess.move(oppSan);
      if (!oppMv) return;
      sounds.playMove(oppMv);
      s.lastMove = oppMv;
      s.lastBadge = null;
      s.stepIdx++;
      if (s.stepIdx >= s.puzzle.solution.length) {
        this._markPuzzleSolved();
        return;
      }
      this._renderBoard(true);
      this._renderUI();
    }, 520);
  }

  _markPuzzleSolved() {
    const s = this.session;
    s.solved = true;
    sounds.playComplete();

    const stats = this._getStats();
    stats.solved = (stats.solved || 0) + 1;
    stats.solvedIds[s.puzzle.id] = true;

    if (this.marathon?.active) {
      this.marathon.score++;
      if (this.marathon.score > (stats.bestMarathon || 0)) {
        stats.bestMarathon = this.marathon.score;
      }
      this._save();
    } else if (!s.failedOnce) {
      const gain = Math.max(10, Math.min(24, Math.round(15 + (s.puzzle.rating - stats.elo) / 60)));
      stats.elo = Math.min(2800, stats.elo + gain);
      stats.streak = (stats.streak || 0) + 1;
      if (stats.streak > (stats.bestStreak || 0)) stats.bestStreak = stats.streak;
      s.eloDelta = +gain;
      this._save();
    }

    s.lastBadge = s.lastMove ? { square: s.lastMove.to, id: 'brilliant', label: '¡Resuelto!' } : null;
    s.feedback = {
      type: 'done',
      title: s.eloDelta > 0 ? `¡Resuelto! (+${s.eloDelta} ELO)` : '¡Puzle resuelto!',
      text: s.puzzle.explanation,
    };

    this._renderBoard(false);
    if (s.lastMove) this.board.flashSquare(s.lastMove.to, 'ok');
    this._renderUI();
  }

  _triggerTwoStepHint() {
    const s = this.session;
    if (!s || s.solved || s.showingSolution) return;
    const expectedSan = s.puzzle.solution[s.stepIdx];
    if (!expectedSan) return;
    const clone = new Chess(s.chess.fen());
    const exp = clone.move(expectedSan);
    if (!exp) return;

    if (s.hintLevel === 0) {
      s.hintLevel = 1;
      this.board.setHintSquare(exp.from);
      s.feedback = {
        type: 'info',
        title: `💡 Pista 1/2: mueve la pieza de ${exp.from}`,
        text: 'Hemos iluminado la pieza clave. Pulsa «💡 Pista» otra vez si quieres ver la flecha exacta.',
      };
      this._renderUI();
    } else {
      s.hintLevel = 2;
      this.board.setHintSquare(exp.from);
      this.board.setArrows([
        { from: exp.from, to: exp.to, color: '#81b64c', opacity: 0.92, width: 18 },
      ]);
      s.feedback = {
        type: 'info',
        title: `💡 Pista 2/2: ${exp.san}`,
        text: 'Sigue la flecha verde para ejecutar la jugada táctica.',
      };
      this._renderUI();
    }
  }

  _animateSolution() {
    const s = this.session;
    if (!s || s.showingSolution) return;
    this.clearTimers();
    s.showingSolution = true;
    s.failedOnce = true;

    const stepSol = () => {
      if (this.session !== s || s.stepIdx >= s.puzzle.solution.length) {
        s.showingSolution = false;
        s.solved = true;
        s.feedback = {
          type: 'info',
          title: '👁 Solución mostrada',
          text: s.puzzle.explanation,
        };
        this._renderUI();
        return;
      }
      const san = s.puzzle.solution[s.stepIdx];
      const mv = s.chess.move(san);
      if (!mv) {
        s.showingSolution = false;
        this._renderUI();
        return;
      }
      sounds.playMove(mv);
      s.lastMove = mv;
      s.lastBadge = null;
      s.stepIdx++;
      this._renderBoard(true);
      this._renderUI();
      this._timer = setTimeout(stepSol, 950);
    };

    stepSol();
  }

  _renderBoard(animate = false) {
    const s = this.session;
    if (!s) return;
    const arrows = [];
    let hintSq = null;
    if (s.hintLevel >= 1 && !s.solved) {
      const expSan = s.puzzle.solution[s.stepIdx];
      if (expSan) {
        const c = new Chess(s.chess.fen());
        const m = c.move(expSan);
        if (m) {
          hintSq = m.from;
          if (s.hintLevel >= 2) {
            arrows.push({ from: m.from, to: m.to, color: '#81b64c', opacity: 0.9, width: 18 });
          }
        }
      }
    }
    this.board.setState(s.chess, {
      lastMove: s.lastMove,
      badge: s.lastBadge,
      arrows,
      animate,
      hintSquare: hintSq,
    });
  }

  _renderUI() {
    const stats = this._getStats();
    const s = this.session;

    const hearts = this.marathon
      ? '❤️'.repeat(Math.max(0, this.marathon.lives)) + '🖤'.repeat(Math.max(0, 3 - this.marathon.lives))
      : '';

    const marathonBanner = this.marathon?.active
      ? `
        <div class="marathon-bar">
          <span>🔥 Maratón: ${this.marathon.score} aciertos</span>
          <span>${hearts}</span>
          <button id="btn-stop-marathon" class="btn-stop">Salir</button>
        </div>
      `
      : this.marathon?.ended
      ? `
        <div class="marathon-bar">
          <span>🏁 Maratón terminado: ${this.marathon.score} (Récord: ${stats.bestMarathon || 0})</span>
          <button id="btn-retry-marathon" class="btn-show-best">Otra vez</button>
        </div>
      `
      : `<button id="btn-start-marathon" class="btn-marathon">🔥 Iniciar Modo Maratón (3 vidas · Récord: ${stats.bestMarathon || 0})</button>`;

    const catsHtml = PUZZLE_CATEGORIES.map(
      (c) =>
        `<button class="puzzle-cat-btn ${this.category === c.id ? 'active' : ''}" data-pcat="${c.id}">${c.icon} ${c.label}</button>`
    ).join('');

    const iconSvg =
      s?.feedback.type === 'correct'
        ? getClassificationIconSvg('best', 20)
        : s?.feedback.type === 'wrong'
        ? getClassificationIconSvg('blunder', 20)
        : s?.feedback.type === 'done'
        ? getClassificationIconSvg('brilliant', 20)
        : getClassificationIconSvg('great', 20);

    this.root.innerHTML = `
      <div class="puzzle-topbar">
        <div class="puzzle-stat-pill">
          <div class="puzzle-stat-val" style="color:var(--green)">${stats.elo}</div>
          <div class="puzzle-stat-lbl">ELO Puzles</div>
        </div>
        <div class="puzzle-stat-pill">
          <div class="puzzle-stat-val">🔥 ${stats.streak || 0}</div>
          <div class="puzzle-stat-lbl">Racha (máx ${stats.bestStreak || 0})</div>
        </div>
        <div class="puzzle-stat-pill">
          <div class="puzzle-stat-val">${Object.keys(stats.solvedIds || {}).length}/${PUZZLES_LIBRARY.length}</div>
          <div class="puzzle-stat-lbl">Resueltos</div>
        </div>
      </div>

      ${marathonBanner}

      ${
        !this.marathon?.active
          ? `
            <div class="puzzle-cat-row">${catsHtml}</div>
            <div class="filter-pills">
              <button class="filter-pill ${this.difficulty === 'all' ? 'active' : ''}" data-pdiff="all">Todos</button>
              <button class="filter-pill ${this.difficulty === 'facil' ? 'active' : ''}" data-pdiff="facil">Fácil</button>
              <button class="filter-pill ${this.difficulty === 'medio' ? 'active' : ''}" data-pdiff="medio">Medio</button>
              <button class="filter-pill ${this.difficulty === 'dificil' ? 'active' : ''}" data-pdiff="dificil">Difícil</button>
            </div>
          `
          : ''
      }

      ${
        s
          ? `
            <div class="coach-wrap">
              ${COACH_AVATAR_SVG}
              <div class="coach-bubble">
                <div class="coach-top">
                  ${iconSvg}
                  <span class="coach-title">${s.feedback.title}</span>
                </div>
                <p class="coach-text">${s.feedback.text}</p>
              </div>
            </div>

            <div class="drill-actions">
              ${
                !s.solved
                  ? `<button id="btn-pz-hint" class="btn btn-subtle">💡 Pista ${s.hintLevel === 1 ? '(2/2)' : '(1/2)'}</button>
                     <button id="btn-pz-solution" class="btn btn-subtle">👁 Ver solución</button>
                     <button id="btn-pz-skip" class="btn btn-subtle" style="flex-basis:100%;">⏭ Saltar puzle</button>`
                  : `<button id="btn-pz-next" class="btn-review-cta">Siguiente puzle →</button>
                     <button id="btn-pz-analyze" class="btn btn-subtle" style="width:100%;">⚡ Analizar este puzle con Stockfish 19</button>`
              }
            </div>
          `
          : `<div class="review-hint">No hay puzles con esa combinación de filtros.</div>`
      }
    `;

    // Adjust difficulty grid to 4 cols cleanly
    const diffRow = this.root.querySelector('.filter-pills');
    if (diffRow) diffRow.style.gridTemplateColumns = 'repeat(4, 1fr)';

    document.getElementById('btn-start-marathon')?.addEventListener('click', () => this.startMarathon());
    document.getElementById('btn-retry-marathon')?.addEventListener('click', () => this.startMarathon());
    document.getElementById('btn-stop-marathon')?.addEventListener('click', () => this.stopMarathon());

    this.root.querySelectorAll('[data-pcat]').forEach((btn) => {
      btn.onclick = () => {
        this.category = btn.dataset.pcat;
        this.loadNextPuzzle();
      };
    });

    this.root.querySelectorAll('[data-pdiff]').forEach((btn) => {
      btn.onclick = () => {
        this.difficulty = btn.dataset.pdiff;
        this.loadNextPuzzle();
      };
    });

    document.getElementById('btn-pz-hint')?.addEventListener('click', () => this._triggerTwoStepHint());
    document.getElementById('btn-pz-solution')?.addEventListener('click', () => this._animateSolution());
    document.getElementById('btn-pz-skip')?.addEventListener('click', () => this.loadNextPuzzle(s?.puzzle.id));
    document.getElementById('btn-pz-next')?.addEventListener('click', () => this.loadNextPuzzle(s?.puzzle.id));
    document.getElementById('btn-pz-analyze')?.addEventListener('click', () => {
      if (s?.puzzle?.fen) {
        this.onSendToAnalyzer?.(s.puzzle.fen, { flipped: s.puzzle.side === 'b', enableBot: false });
      }
    });
  }
}
