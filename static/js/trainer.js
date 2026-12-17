// Interactive Openings/Defenses Trainer (Guided, Practice, & Stockfish 19 Bot + Surprise Mode)
// + Infinite Procedural Generative Courses & Guided Lessons

import { Chess } from '../vendor/chess.mjs';
import { OPENINGS_LIBRARY, getOpeningGuide } from './openings_data.js?v=2';
import { COURSES_LIBRARY } from './courses_data.js?v=5';
import { GENERATIVE_MODULES } from './generators.js';
import { COACH_AVATAR_SVG, getClassificationIconSvg } from './icons.js';
import { uciToSan } from './classifier.js';
import { sounds } from './sounds.js?v=7';

const STORAGE_KEY = 'sf19_trainer_progress_v2';

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

const ELO_LABELS = {
  '800': 'Principiante (~800)',
  '1200': 'Club (~1200)',
  '1600': 'Intermedio (~1600)',
  '2000': 'Fuerte (~2000)',
  'max': 'Stockfish 19 Máx',
};

export class TrainerController {
  constructor({ board, engine, store, onSendToAnalyzer, onUpdatePlayerLabels }) {
    this.board = board;
    this.engine = engine;
    this.store = store;
    this.onSendToAnalyzer = onSendToAnalyzer;
    this.onUpdatePlayerLabels = onUpdatePlayerLabels;

    this.progress = this.store ? this.store.state.trainer : loadProgress();
    if (!this.progress.openings) this.progress.openings = {};
    if (!this.progress.lessons) this.progress.lessons = {};
    if (!this.progress.genWins) this.progress.genWins = {};
    if (!this.progress.weakSpots) this.progress.weakSpots = {};
    if (!this.progress.botStats) this.progress.botStats = { wins: 0, draws: 0, losses: 0 };

    // Openings state
    this.openingFilter = 'all'; // 'all' | 'w' | 'b'
    this.firstMoveFilter = 'all'; // 'all' | 'e4' | 'd4' | 'other'
    this.drillMode = 'bot'; // 'bot' | 'flash' | 'guided' | 'practice'
    this.flashStreak = 0;
    this.botElo = '1200';
    this.botUserSide = 'auto'; // 'auto' | 'w' | 'b'
    this.liveCoach = true;

    // Courses state
    this.coursesTab = 'generative'; // 'generative' | 'guided'

    this.session = null;
    this._replyTimer = null;

    this.openingsRoot = document.getElementById('view-openings');
    this.coursesRoot = document.getElementById('view-courses');
  }

  _saveTrainerProgress() {
    if (this.store) {
      this.store.touchActivity();
      this.store.save();
    } else {
      saveProgress(this.progress);
    }
  }

  enterOpeningsMode() {
    this.clearTimers();
    if (!this.session || (this.session.kind !== 'opening' && this.session.kind !== 'bot' && this.session.kind !== 'flash')) {
      this.session = null;
      this.renderOpeningsCatalog();
      const c = new Chess();
      this.board.setFlipped(false);
      this.board.setState(c, { lastMove: null, badge: null, arrows: [] });
      this.onUpdatePlayerLabels?.('Negras', 'Blancas', 'Selecciona una apertura o defensa');
    } else if (this.session.kind === 'bot') {
      this._renderBotBoard();
      this._renderActiveBot();
    } else if (this.session.kind === 'flash') {
      this._renderFlashBoard(false);
      this._renderActiveFlash();
    } else {
      this._renderSessionBoard();
      this._renderActiveOpening();
    }
  }

  enterCoursesMode() {
    this.clearTimers();
    if (!this.session || (this.session.kind !== 'course' && this.session.kind !== 'generative')) {
      this.session = null;
      this.renderCoursesCatalog();
      const c = new Chess();
      this.board.setFlipped(false);
      this.board.setState(c, { lastMove: null, badge: null, arrows: [] });
      this.onUpdatePlayerLabels?.('Stockfish 19', 'Tú', 'Entrenamiento generativo y cursos');
    } else if (this.session.kind === 'generative') {
      this._renderGenBoard();
      this._renderActiveGenerative();
    } else {
      this._renderSessionBoard();
      this._renderActiveLesson();
    }
  }

  clearTimers() {
    if (this._replyTimer) {
      clearTimeout(this._replyTimer);
      this._replyTimer = null;
    }
  }

  // =========================================================================
  // OPENINGS & DEFENSES CATALOG (Guided, Practice, & Opening Bot + Surprise)
  // =========================================================================

  renderOpeningsCatalog() {
    const filtered = OPENINGS_LIBRARY.filter((op) => {
      if (this.openingFilter !== 'all' && op.side !== this.openingFilter) return false;
      const firstSan = op.steps?.[0]?.san || '';
      if (this.firstMoveFilter === 'e4' && firstSan !== 'e4') return false;
      if (this.firstMoveFilter === 'd4' && firstSan !== 'd4') return false;
      if (this.firstMoveFilter === 'other' && (firstSan === 'e4' || firstSan === 'd4')) return false;
      return true;
    });
    const masteredCount = OPENINGS_LIBRARY.filter((o) => this.progress.openings[o.id]).length;

    const botControlsHtml =
      this.drillMode === 'bot'
        ? `
          <div class="bot-config-card">
            <div class="bot-config-grid">
              <div>
                <label class="mini-label">Nivel del Bot</label>
                <select id="sel-bot-elo" class="ctrl-select" style="width:100%">
                  ${Object.entries(ELO_LABELS)
                    .map(
                      ([k, v]) =>
                        `<option value="${k}" ${this.botElo === k ? 'selected' : ''}>${v}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div>
                <label class="mini-label">Tu color</label>
                <select id="sel-bot-side" class="ctrl-select" style="width:100%">
                  <option value="auto" ${this.botUserSide === 'auto' ? 'selected' : ''}>Según apertura</option>
                  <option value="w" ${this.botUserSide === 'w' ? 'selected' : ''}>♔ Jugar Blancas</option>
                  <option value="b" ${this.botUserSide === 'b' ? 'selected' : ''}>♚ Jugar Negras</option>
                </select>
              </div>
            </div>
            <div class="bot-config-footer">
              <label class="toggle-inline">
                <input type="checkbox" id="chk-live-coach" ${this.liveCoach ? 'checked' : ''} />
                <span>Entrenador en vivo (avisos y deshacer)</span>
              </label>
              <button id="btn-surprise-bot" class="btn-surprise">🎲 Modo Sorpresa</button>
            </div>
          </div>
        `
        : '';

    const cardsHtml = filtered
      .map((op) => {
        const done = !!this.progress.openings[op.id];
        const sideTag = op.side === 'w' ? '♔ Blancas' : '♚ Negras';
        const m1 = op.steps?.[0]?.san || '';
        const m2 = op.steps?.[1]?.san || '';
        const moveBadge =
          op.side === 'b'
            ? `vs 1. ${m1} → 1... ${m2}`
            : `1. ${m1}${m2 ? ` ${m2}` : ''}`;
        return `
          <button class="catalog-card ${done ? 'completed' : ''}" data-open-id="${op.id}">
            <div class="catalog-card-top">
              <span class="catalog-title">${op.name}</span>
              ${done ? `<span class="done-check" title="Completada">✓</span>` : `<span class="eco-pill">${op.eco}</span>`}
            </div>
            <p class="catalog-desc">${op.summary}</p>
            <div class="catalog-meta">
              <span class="meta-pill side-${op.side}">${sideTag}</span>
              <span class="meta-pill move-sig-pill">${moveBadge}</span>
              <span class="meta-pill">${op.level}</span>
            </div>
          </button>
        `;
      })
      .join('');

    const weakList = Object.values(this.progress.weakSpots || {});
    const spacedBtnHtml =
      weakList.length > 0
        ? `<button id="btn-start-spaced" class="btn-spaced-review">🎯 Repasar tus fallos (${weakList.length} ${weakList.length === 1 ? 'jugada' : 'jugadas'})</button>`
        : '';

    this.openingsRoot.innerHTML = `
      <div class="trainer-header">
        <div>
          <div class="trainer-h1">Aperturas y Defensas</div>
          <div class="trainer-sub">${OPENINGS_LIBRARY.length} líneas · ${masteredCount} dominadas</div>
        </div>
      </div>

      ${spacedBtnHtml}

      <div class="mode-toggle-4">
        <button class="mode-seg ${this.drillMode === 'bot' ? 'active' : ''}" data-drill="bot">🤖 Bot</button>
        <button class="mode-seg ${this.drillMode === 'flash' ? 'active' : ''}" data-drill="flash">⚡ Reto</button>
        <button class="mode-seg ${this.drillMode === 'guided' ? 'active' : ''}" data-drill="guided">📘 Guiado</button>
        <button class="mode-seg ${this.drillMode === 'practice' ? 'active' : ''}" data-drill="practice">🎯 Test</button>
      </div>

      ${
        this.drillMode === 'flash'
          ? `<button id="btn-start-flash" class="btn-review-cta" style="padding:10px 12px;font-size:13px;">⚡ Empezar Reto Rápido de Aperturas (posiciones aleatorias)</button>`
          : ''
      }

      ${botControlsHtml}

      <div class="filter-pills">
        <button class="filter-pill ${this.openingFilter === 'all' ? 'active' : ''}" data-filter="all">Todas (${OPENINGS_LIBRARY.length})</button>
        <button class="filter-pill ${this.openingFilter === 'w' ? 'active' : ''}" data-filter="w">♔ Blancas (12)</button>
        <button class="filter-pill ${this.openingFilter === 'b' ? 'active' : ''}" data-filter="b">♚ Negras (12)</button>
      </div>

      <div class="filter-pills filter-moves">
        <button class="filter-pill ${this.firstMoveFilter === 'all' ? 'active' : ''}" data-move-filter="all">Cualquier 1ª</button>
        <button class="filter-pill ${this.firstMoveFilter === 'e4' ? 'active' : ''}" data-move-filter="e4">1. e4</button>
        <button class="filter-pill ${this.firstMoveFilter === 'd4' ? 'active' : ''}" data-move-filter="d4">1. d4</button>
        <button class="filter-pill ${this.firstMoveFilter === 'other' ? 'active' : ''}" data-move-filter="other">Otras</button>
      </div>

      <div class="catalog-list">${cardsHtml || '<div class="review-hint">No hay líneas con esa combinación de filtros.</div>'}</div>
    `;

    this.openingsRoot.querySelectorAll('.mode-seg').forEach((btn) => {
      btn.onclick = () => {
        this.drillMode = btn.dataset.drill;
        this.renderOpeningsCatalog();
      };
    });

    this.openingsRoot.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.onclick = () => {
        this.openingFilter = btn.dataset.filter;
        this.renderOpeningsCatalog();
      };
    });

    this.openingsRoot.querySelectorAll('[data-move-filter]').forEach((btn) => {
      btn.onclick = () => {
        this.firstMoveFilter = btn.dataset.moveFilter;
        this.renderOpeningsCatalog();
      };
    });

    const selElo = document.getElementById('sel-bot-elo');
    if (selElo) selElo.onchange = (e) => (this.botElo = e.target.value);

    const selSide = document.getElementById('sel-bot-side');
    if (selSide) selSide.onchange = (e) => (this.botUserSide = e.target.value);

    const chkCoach = document.getElementById('chk-live-coach');
    if (chkCoach) chkCoach.onchange = (e) => (this.liveCoach = e.target.checked);

    const btnSurprise = document.getElementById('btn-surprise-bot');
    if (btnSurprise) {
      btnSurprise.onclick = () => {
        const pool = filtered.length ? filtered : OPENINGS_LIBRARY;
        const randomOp = pool[Math.floor(Math.random() * pool.length)];
        this.startOpeningBot(randomOp, { surprise: true });
      };
    }

    const btnStartSpaced = document.getElementById('btn-start-spaced');
    if (btnStartSpaced) {
      btnStartSpaced.onclick = () => this.startSpacedReview();
    }

    const btnStartFlash = document.getElementById('btn-start-flash');
    if (btnStartFlash) {
      btnStartFlash.onclick = () => this.startOpeningFlash(filtered.length ? filtered : OPENINGS_LIBRARY);
    }

    this.openingsRoot.querySelectorAll('.catalog-card').forEach((btn) => {
      btn.onclick = () => {
        const op = OPENINGS_LIBRARY.find((o) => o.id === btn.dataset.openId);
        if (!op) return;
        if (this.drillMode === 'bot') {
          this.startOpeningBot(op, { surprise: false });
        } else if (this.drillMode === 'flash') {
          this.startOpeningFlash([op]);
        } else {
          this.startOpening(op);
        }
      };
    });
  }

  // =========================================================================
  // OPENING QUICK-CHALLENGE (FLASHCARD PUZZLE MODE — random mid-opening positions!)
  // =========================================================================

  _recordWeakSpot(op, stepIdx, fen, expected) {
    if (!op || !expected) return;
    if (!this.progress.weakSpots) this.progress.weakSpots = {};
    const key = `${op.id}:${stepIdx}`;
    this.progress.weakSpots[key] = {
      key,
      opId: op.id,
      opName: op.name,
      side: op.side,
      stepIdx,
      fen,
      san: expected.san,
      note: expected.note,
      hitsNeeded: 2,
    };
    this._saveTrainerProgress();
  }

  startSpacedReview() {
    this.clearTimers();
    const spots = Object.values(this.progress.weakSpots || {});
    if (spots.length === 0) {
      this.session = null;
      this.renderOpeningsCatalog();
      return;
    }
    const spot = spots[Math.floor(Math.random() * spots.length)];
    const op = OPENINGS_LIBRARY.find((o) => o.id === spot.opId);
    if (!op) {
      delete this.progress.weakSpots[spot.key];
      this._saveTrainerProgress();
      this.startSpacedReview();
      return;
    }

    const chess = new Chess();
    let lastMove = null;
    for (let i = 0; i < spot.stepIdx && i < op.steps.length; i++) {
      lastMove = chess.move(op.steps[i].san);
    }

    this.session = {
      kind: 'flash',
      spacedMode: true,
      spotKey: spot.key,
      hitsNeeded: spot.hitsNeeded || 2,
      pool: OPENINGS_LIBRARY,
      item: op,
      targetIdx: spot.stepIdx,
      expected: op.steps[spot.stepIdx],
      chess,
      lastMove,
      lastBadge: null,
      hintLevel: 0,
      failedThisSpot: false,
      solved: false,
      feedback: {
        type: 'info',
        title: `🎯 Repaso: ${op.name}`,
        text: `Fallaste aquí antes. Clávala ${spot.hitsNeeded || 2} ${(spot.hitsNeeded || 2) === 1 ? 'vez' : 'veces'} seguidas sin pista para dominarla.`,
      },
    };

    this.board.setFlipped(op.side === 'b');
    this.onUpdatePlayerLabels?.(
      op.side === 'b' ? 'Tú (Negras)' : 'Rival (Negras)',
      op.side === 'w' ? 'Tú (Blancas)' : 'Rival (Blancas)',
      `🎯 Repaso · ${op.name}`
    );
    this._renderFlashBoard(false);
    this._renderActiveFlash();
  }

  _buildPlanCardHtml(op, defaultOpen = true) {
    const g = getOpeningGuide(op);
    if (!g) return '';
    return `
      <details class="plan-card" ${defaultOpen ? 'open' : ''}>
        <summary class="plan-card-head">
          <span>🗺️ Ficha y plan de ${op.name}</span>
          <span class="plan-toggle-hint">Ver / Ocultar</span>
        </summary>
        <div class="plan-card-body">
          <div class="plan-row"><strong>🎯 Objetivo:</strong> ${g.goal}</div>
          <div class="plan-row"><strong>♟️ Piezas clave:</strong> ${g.setup}</div>
          <div class="plan-row"><strong>💡 Plan medio juego:</strong> ${g.middlegame}</div>
          <div class="plan-row plan-trap"><strong>🪤 Trampa / aviso:</strong> ${g.trap}</div>
        </div>
      </details>
    `;
  }

  startOpeningFlash(pool) {
    this.clearTimers();
    const list = pool && pool.length ? pool : OPENINGS_LIBRARY;
    const op = list[Math.floor(Math.random() * list.length)];

    // Pick a random player turn step (ply >= 2 so it's a meaningful mid-opening key move!)
    const candidateIndices = [];
    for (let i = 2; i < op.steps.length; i++) {
      const turnColor = i % 2 === 0 ? 'w' : 'b';
      if (turnColor === op.side) candidateIndices.push(i);
    }
    const targetIdx =
      candidateIndices.length > 0
        ? candidateIndices[Math.floor(Math.random() * candidateIndices.length)]
        : op.side === 'w'
        ? 0
        : 1;

    const chess = new Chess();
    let lastMove = null;
    for (let i = 0; i < targetIdx; i++) {
      lastMove = chess.move(op.steps[i].san);
    }

    this.session = {
      kind: 'flash',
      pool: list,
      item: op,
      targetIdx,
      expected: op.steps[targetIdx],
      chess,
      lastMove,
      lastBadge: null,
      hintLevel: 0,
      solved: false,
      feedback: {
        type: 'info',
        title: `⚡ ${op.name} (${op.eco})`,
        text: `Jugada ${Math.floor(targetIdx / 2) + 1} (${op.side === 'w' ? 'Blancas' : 'Negras'}). ¿Cuál es la jugada clave de esta apertura?`,
      },
    };

    this.board.setFlipped(op.side === 'b');
    this.onUpdatePlayerLabels?.(
      op.side === 'b' ? 'Tú (Negras)' : 'Rival (Negras)',
      op.side === 'w' ? 'Tú (Blancas)' : 'Rival (Blancas)',
      `⚡ Reto: ${op.name} (${op.eco})`
    );

    this._renderFlashBoard(true);
    this._renderActiveFlash();
  }

  _renderFlashBoard(animate = false) {
    const s = this.session;
    if (!s || s.kind !== 'flash') return;
    const arrows = [];
    let hintSq = null;
    if (s.hintLevel >= 1 && !s.solved) {
      const c = new Chess(s.chess.fen());
      const m = c.move(s.expected.san);
      if (m) {
        hintSq = m.from;
        if (s.hintLevel >= 2) {
          arrows.push({ from: m.from, to: m.to, color: '#81b64c', opacity: 0.92, width: 18 });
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

  _renderActiveFlash() {
    const s = this.session;
    if (!s || s.kind !== 'flash') return;
    const iconSvg =
      s.feedback.type === 'done'
        ? getClassificationIconSvg('brilliant', 20)
        : s.feedback.type === 'wrong'
        ? getClassificationIconSvg('blunder', 20)
        : getClassificationIconSvg('book', 20);

    this.openingsRoot.innerHTML = `
      <div class="drill-top">
        <button id="btn-back-openings" class="btn-back">← Volver al catálogo</button>
        <span class="eco-pill">🔥 Racha: ${this.flashStreak}</span>
      </div>

      <div class="trainer-h1">${s.spacedMode ? '🎯 Repaso de Fallos' : '⚡ Reto Rápido de Teoría'}</div>
      <div class="trainer-sub">${s.item.name} · ${s.item.side === 'w' ? '♔ Blancas' : '♚ Negras'}</div>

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
            ? `<button id="btn-flash-hint" class="btn btn-subtle">💡 Pista ${s.hintLevel === 1 ? '(2/2)' : '(1/2)'}</button>
               <button id="btn-flash-skip" class="btn btn-subtle">⏭ Siguiente reto</button>`
            : `<button id="btn-flash-next" class="btn-review-cta">Siguiente reto →</button>
               <button id="btn-flash-bot" class="btn btn-subtle" style="width:100%;">🤖 Seguir jugando desde aquí vs Bot</button>`
        }
      </div>
    `;

    document.getElementById('btn-back-openings').onclick = () => {
      this.session = null;
      this.renderOpeningsCatalog();
    };

    document.getElementById('btn-flash-hint')?.addEventListener('click', () => {
      s.hintLevel = s.hintLevel === 0 ? 1 : 2;
      this._renderFlashBoard(false);
      this._renderActiveFlash();
    });

    const goNextFlash = () => (s.spacedMode ? this.startSpacedReview() : this.startOpeningFlash(s.pool));
    document.getElementById('btn-flash-skip')?.addEventListener('click', goNextFlash);
    document.getElementById('btn-flash-next')?.addEventListener('click', goNextFlash);
    document.getElementById('btn-flash-bot')?.addEventListener('click', () => {
      this.onSendToAnalyzer?.(s.chess.pgn(), {
        flipped: s.item.side === 'b',
        enableBot: true,
        elo: this.botElo,
        botSide: s.item.side === 'w' ? 'b' : 'w',
      });
    });
  }

  _handleFlashUserMove({ from, to, promotion }) {
    const s = this.session;
    if (!s || s.kind !== 'flash' || s.solved) return;
    if (s.chess.turn() !== s.item.side) return;

    const clone = new Chess(s.chess.fen());
    const played = clone.move({ from, to, promotion });
    if (!played) return;

    const expClone = new Chess(s.chess.fen());
    const expMove = expClone.move(s.expected.san);
    const isCorrect =
      expMove &&
      played.from === expMove.from &&
      played.to === expMove.to &&
      (played.promotion || '') === (expMove.promotion || '');

    if (!isCorrect) {
      this.flashStreak = 0;
      sounds.playError();
      this.board.flashSquare(played.to, 'err');
      s.failedThisSpot = true;
      this._recordWeakSpot(s.item, s.targetIdx, s.chess.fen(), s.expected);
      s.feedback = {
        type: 'wrong',
        title: `${played.san} no es la jugada clave`,
        text: `En ${s.item.name} buscamos otra continuación teórica. Se ha guardado en «🎯 Repasar tus fallos».`,
      };
      this._renderFlashBoard(false);
      this._renderActiveFlash();
      return;
    }

    const mv = s.chess.move({ from, to, promotion });
    s.solved = true;
    s.lastMove = mv;
    s.lastBadge = { square: mv.to, id: 'brilliant', label: '¡Exacto!' };
    const usedHint = s.hintLevel > 0;
    s.hintLevel = 0;
    this.flashStreak++;
    sounds.playComplete();

    let spacedMsg = '';
    if (s.spacedMode && s.spotKey && this.progress.weakSpots?.[s.spotKey]) {
      if (!s.failedThisSpot && !usedHint) {
        this.progress.weakSpots[s.spotKey].hitsNeeded--;
        if (this.progress.weakSpots[s.spotKey].hitsNeeded <= 0) {
          delete this.progress.weakSpots[s.spotKey];
          spacedMsg = ' ✅ ¡Fallo superado y eliminado de tu lista!';
        } else {
          spacedMsg = ` (Te falta ${this.progress.weakSpots[s.spotKey].hitsNeeded} acierto más para dominarla).`;
        }
      }
    }
    this._saveTrainerProgress();

    s.feedback = {
      type: 'done',
      title: `¡Clavado! ${mv.san}`,
      text: `${s.expected.note}${spacedMsg}`,
    };
    this._renderFlashBoard(false);
    this.board.flashSquare(mv.to, 'ok');
    this._renderActiveFlash();
  }

  // =========================================================================
  // OPENING BOT MODE (Play live vs Stockfish 19 + Opening Book + Surprise)
  // =========================================================================

  startOpeningBot(op, { surprise = false } = {}) {
    this.clearTimers();
    const chess = new Chess();
    const userSide = this.botUserSide === 'auto' ? op.side : this.botUserSide;

    this.session = {
      kind: 'bot',
      item: op,
      surprise,
      revealed: !surprise,
      userSide,
      elo: this.botElo,
      chess,
      inBook: true,
      thinking: false,
      lastMove: null,
      lastBadge: null,
      lastFeedback: {
        type: 'info',
        title: surprise ? '🎲 Apertura Sorpresa' : `Bot: ${op.name}`,
        text: surprise
          ? `El Bot (${ELO_LABELS[this.botElo]}) ha elegido una apertura o trampa secreta. ¡Juega y descúbrela!`
          : `Juegas con ${userSide === 'w' ? 'Blancas' : 'Negras'} contra el Bot (${ELO_LABELS[this.botElo]}). Seguirá la teoría de ${op.name} y luego jugará con Stockfish 19.`,
      },
      gameOver: false,
    };

    this.board.setFlipped(userSide === 'b');
    this.onUpdatePlayerLabels?.(
      userSide === 'b' ? 'Tú (Negras)' : `Bot ${ELO_LABELS[this.botElo]}`,
      userSide === 'w' ? 'Tú (Blancas)' : `Bot ${ELO_LABELS[this.botElo]}`,
      surprise ? '🎲 Modo Sorpresa — Apertura oculta' : `${op.name} (${op.eco})`
    );

    this._renderBotBoard();
    this._renderActiveBot();

    if (chess.turn() !== userSide) {
      this._triggerBotTurn();
    }
  }

  _renderActiveBot() {
    const s = this.session;
    if (!s || s.kind !== 'bot') return;
    const op = s.item;

    const iconSvg =
      s.lastFeedback.type === 'warn'
        ? getClassificationIconSvg('mistake', 20)
        : s.lastFeedback.type === 'good'
        ? getClassificationIconSvg('best', 20)
        : s.lastFeedback.type === 'done'
        ? getClassificationIconSvg('brilliant', 20)
        : getClassificationIconSvg('book', 20);

    const playedMoves = s.chess.history();
    const movesStr = playedMoves
      .map((m, idx) => (idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ${m}` : m))
      .join(' ');

    const headerName = s.revealed ? op.name : '🎲 Apertura Sorpresa (oculta)';
    const statusBadge = s.gameOver
      ? 'Partida terminada'
      : s.thinking
      ? '🤖 Bot pensando...'
      : s.inBook
      ? '📖 En teoría'
      : '⚡ Fuera de libro (Stockfish 19)';

    this.openingsRoot.innerHTML = `
      <div class="drill-top">
        <button id="btn-back-openings" class="btn-back">← Volver al catálogo</button>
        <span class="eco-pill">${statusBadge}</span>
      </div>

      <div class="trainer-h1">${headerName}</div>
      <div class="trainer-sub">Nivel Bot: ${ELO_LABELS[s.elo]} · Juegas con ${s.userSide === 'w' ? 'Blancas' : 'Negras'}</div>

      <div class="bot-live-bar">
        <label class="toggle-inline">
          <input type="checkbox" id="chk-bot-coach-live" ${this.liveCoach ? 'checked' : ''} />
          <span>Entrenador en vivo</span>
        </label>
        ${
          s.surprise && !s.revealed
            ? `<button id="btn-reveal-surprise" class="btn-mini-tag">👁 Revelar apertura</button>`
            : ''
        }
      </div>

      <div class="coach-wrap">
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            ${iconSvg}
            <span class="coach-title">${s.lastFeedback.title}</span>
          </div>
          <p class="coach-text">${s.lastFeedback.text}</p>
        </div>
      </div>

      ${s.revealed ? this._buildPlanCardHtml(op, false) : ''}

      <div class="drill-moves-box">
        <div class="block-label"><span>Partida actual</span></div>
        <div class="drill-moves-text">${movesStr || 'Haz tu primera jugada en el tablero...'}</div>
      </div>

      <div class="drill-actions">
        ${
          this.liveCoach && !s.gameOver
            ? `<button id="btn-bot-hint" class="btn btn-subtle">💡 Pista</button>
               <button id="btn-bot-undo" class="btn btn-subtle">↩ Deshacer</button>`
            : ''
        }
        <button id="btn-bot-restart" class="btn btn-subtle">↺ Reiniciar</button>
        <button id="btn-bot-analyze" class="btn-review-cta" style="margin-top:4px;">⚡ Analizar partida con Stockfish 19</button>
      </div>
    `;

    document.getElementById('btn-back-openings').onclick = () => {
      this.clearTimers();
      this.engine.stop();
      this.session = null;
      this.renderOpeningsCatalog();
    };

    const chk = document.getElementById('chk-bot-coach-live');
    if (chk) {
      chk.onchange = (e) => {
        this.liveCoach = e.target.checked;
        this._renderActiveBot();
      };
    }

    const btnReveal = document.getElementById('btn-reveal-surprise');
    if (btnReveal) {
      btnReveal.onclick = () => {
        s.revealed = true;
        s.lastFeedback = {
          type: 'info',
          title: `Era: ${op.name} (${op.eco})`,
          text: op.summary,
        };
        this.onUpdatePlayerLabels?.(
          s.userSide === 'b' ? 'Tú (Negras)' : `Bot ${ELO_LABELS[s.elo]}`,
          s.userSide === 'w' ? 'Tú (Blancas)' : `Bot ${ELO_LABELS[s.elo]}`,
          `${op.name} (${op.eco})`
        );
        this._renderActiveBot();
      };
    }

    const btnHint = document.getElementById('btn-bot-hint');
    if (btnHint) {
      btnHint.onclick = async () => {
        if (s.thinking || s.gameOver || s.chess.turn() !== s.userSide) return;
        const ply = s.chess.history().length;
        if (s.inBook && ply < op.steps.length) {
          const clone = new Chess(s.chess.fen());
          const m = clone.move(op.steps[ply].san);
          if (m) {
            this.board.setArrows([{ from: m.from, to: m.to, color: '#81b64c', opacity: 0.92, width: 18 }]);
            return;
          }
        }
        const bestUci = await this.engine.getBotMove(s.chess.fen(), 'max');
        if (bestUci && bestUci.length >= 4 && this.session === s) {
          this.board.setArrows([
            { from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), color: '#81b64c', opacity: 0.92, width: 18 },
          ]);
        }
      };
    }

    const btnUndo = document.getElementById('btn-bot-undo');
    if (btnUndo) {
      btnUndo.onclick = () => {
        if (s.thinking) return;
        this.clearTimers();
        // Undo bot reply + user move (2 plies) so it's user's turn again
        if (s.chess.history().length >= 2) {
          s.chess.undo();
          s.chess.undo();
        } else if (s.chess.history().length === 1 && s.chess.turn() !== s.userSide) {
          s.chess.undo();
        }
        s.lastMove = null;
        s.lastBadge = null;
        s.gameOver = false;
        this._renderBotBoard();
        this._renderActiveBot();
      };
    }

    document.getElementById('btn-bot-restart').onclick = () => {
      this.startOpeningBot(op, { surprise: s.surprise });
    };

    document.getElementById('btn-bot-analyze').onclick = () => {
      const pgn = s.chess.pgn();
      this.onSendToAnalyzer?.(pgn);
    };
  }

  async _handleBotUserMove({ from, to, promotion }) {
    const s = this.session;
    if (!s || s.kind !== 'bot' || s.thinking || s.gameOver) return;
    if (s.chess.turn() !== s.userSide) return;

    const plyBefore = s.chess.history().length;
    const fenBefore = s.chess.fen();
    const moveObj = s.chess.move({ from, to, promotion });
    if (!moveObj) return;

    sounds.playMove(moveObj);
    s.lastMove = moveObj;
    s.lastBadge = null;

    // Check if still following book
    const bookStep = s.inBook && plyBefore < s.item.steps.length ? s.item.steps[plyBefore] : null;
    if (bookStep) {
      if (moveObj.san === bookStep.san) {
        if (this.liveCoach) {
          s.lastFeedback = {
            type: 'good',
            title: `En teoría: ${moveObj.san}`,
            text: bookStep.note,
          };
          s.lastBadge = { square: moveObj.to, id: 'book', label: 'Libro' };
        }
      } else {
        s.inBook = false;
        if (this.liveCoach) {
          s.lastFeedback = {
            type: 'warn',
            title: `Fuera de teoría (${moveObj.san})`,
            text: `La línea teórica aquí era ${bookStep.san}. ¡No pasa nada! Stockfish 19 sigue jugando la partida desde aquí.`,
          };
        }
      }
    } else {
      s.inBook = false;
    }

    if (s.chess.isGameOver()) {
      this._finishBotGame();
      return;
    }

    this._renderBotBoard();
    this._renderActiveBot();

    // Optional lightweight live blunder check when out of book and liveCoach is ON
    if (this.liveCoach && !s.inBook && this.engine.ready) {
      try {
        const evalBefore = await this.engine.analyzePosition(fenBefore, { depth: 10, multiPV: 1 });
        if (this.session !== s) return;
        const evalAfter = await this.engine.analyzePosition(s.chess.fen(), { depth: 10, multiPV: 1 });
        if (this.session !== s) return;
        const sign = s.userSide === 'w' ? 1 : -1;
        const cpBefore = (evalBefore.lines?.[0]?.cpWhite ?? 0) * sign;
        const cpAfter = (evalAfter.lines?.[0]?.cpWhite ?? 0) * sign;
        const drop = cpBefore - cpAfter;
        const bestUci = evalBefore.lines?.[0]?.pv?.[0];
        const bestSan = bestUci ? uciToSan(fenBefore, bestUci) : '';
        if (drop >= 180 && bestSan && bestSan !== moveObj.san) {
          s.lastFeedback = {
            type: 'warn',
            title: `¡Cuidado con ${moveObj.san}!`,
            text: `Esa jugada pierde ventaja (~${(drop / 100).toFixed(1)}). Stockfish 19 prefería ${bestSan}. Puedes deshacer o seguir jugando.`,
          };
          s.lastBadge = { square: moveObj.to, id: drop >= 300 ? 'blunder' : 'mistake', label: 'Error' };
          this._renderBotBoard();
          this._renderActiveBot();
        }
      } catch {
        // ignore live coach interruption
      }
    }

    this._triggerBotTurn();
  }

  async _triggerBotTurn() {
    const s = this.session;
    if (!s || s.kind !== 'bot' || s.gameOver) return;
    if (s.chess.turn() === s.userSide) return;

    s.thinking = true;
    this._renderActiveBot();

    const ply = s.chess.history().length;
    const bookStep = s.inBook && ply < s.item.steps.length ? s.item.steps[ply] : null;

    if (bookStep) {
      this._replyTimer = setTimeout(() => {
        this._replyTimer = null;
        if (this.session !== s || s.gameOver) return;
        const mv = s.chess.move(bookStep.san);
        s.thinking = false;
        if (mv) {
          sounds.playMove(mv);
          s.lastMove = mv;
          s.lastBadge = null;
          if (this.liveCoach && !s.surprise) {
            s.lastFeedback = {
              type: 'info',
              title: `Bot jugó ${mv.san}`,
              text: bookStep.note,
            };
          }
          if (s.chess.history().length >= s.item.steps.length) {
            s.inBook = false;
            s.revealed = true;
            this.progress.openings[s.item.id] = true;
            this._saveTrainerProgress();
          }
        }
        if (s.chess.isGameOver()) {
          this._finishBotGame();
          return;
        }
        this._renderBotBoard();
        this._renderActiveBot();
      }, 420);
      return;
    }

    // Out of book -> Stockfish 19 Bot move!
    s.inBook = false;
    try {
      const uci = await this.engine.getBotMove(s.chess.fen(), s.elo);
      if (this.session !== s || s.gameOver) return;
      s.thinking = false;
      if (uci && uci.length >= 4) {
        const mv = s.chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        if (mv) {
          sounds.playMove(mv);
          s.lastMove = mv;
          s.lastBadge = null;
        }
      }
      if (s.chess.isGameOver()) {
        this._finishBotGame();
        return;
      }
      this._renderBotBoard();
      this._renderActiveBot();
    } catch {
      s.thinking = false;
      this._renderActiveBot();
    }
  }

  _finishBotGame() {
    const s = this.session;
    s.gameOver = true;
    s.thinking = false;
    s.revealed = true;
    let msg = 'Tablas.';
    let outcome = 'draw';
    if (s.chess.isCheckmate()) {
      const userWon = s.chess.turn() !== s.userSide;
      outcome = userWon ? 'win' : 'loss';
      msg = userWon ? '¡Jaque mate! Has vencido al Bot.' : 'Jaque mate del Bot. ¡Analiza la partida para ver qué mejorar!';
    } else if (s.chess.isStalemate()) {
      msg = 'Tablas por ahogado.';
    }
    this.store?.recordBotResult(outcome);
    s.lastFeedback = {
      type: 'done',
      title: `Fin de la partida (${s.item.name})`,
      text: msg,
    };
    this._renderBotBoard();
    this._renderActiveBot();
  }

  _renderBotBoard(animate = true) {
    const s = this.session;
    if (!s || s.kind !== 'bot') return;
    this.board.setState(s.chess, {
      lastMove: s.lastMove,
      badge: s.lastBadge,
      arrows: [],
      animate,
    });
  }

  // =========================================================================
  // GUIDED / PRACTICE OPENING DRILL (Original drill modes preserved!)
  // =========================================================================

  startOpening(op) {
    this.clearTimers();
    const chess = new Chess();
    this.session = {
      kind: 'opening',
      item: op,
      chess,
      stepIdx: 0,
      mistakes: 0,
      playerMoves: 0,
      lastMove: null,
      lastFeedback: {
        type: 'info',
        title: op.name,
        text:
          this.drillMode === 'guided'
            ? `${op.summary} Sigue la flecha verde para aprender cada jugada clave.`
            : `${op.summary} Modo test: juega la línea de memoria sin flechas.`,
      },
      completed: false,
      hintShown: false,
    };

    this.board.setFlipped(op.side === 'b');
    this.onUpdatePlayerLabels?.(
      op.side === 'b' ? 'Tú (Negras)' : 'Rival (Negras)',
      op.side === 'w' ? 'Tú (Blancas)' : 'Rival (Blancas)',
      `${op.name} (${op.eco})`
    );

    this._renderSessionBoard();
    this._renderActiveOpening();
    this._maybePlayOpponentStep();
  }

  _renderActiveOpening() {
    const s = this.session;
    if (!s || s.kind !== 'opening') return;
    const op = s.item;
    const total = op.steps.length;
    const pct = Math.round((s.stepIdx / total) * 100);

    const iconSvg =
      s.lastFeedback.type === 'correct'
        ? getClassificationIconSvg('best', 20)
        : s.lastFeedback.type === 'wrong'
        ? getClassificationIconSvg('blunder', 20)
        : s.lastFeedback.type === 'done'
        ? getClassificationIconSvg('brilliant', 20)
        : getClassificationIconSvg('book', 20);

    const playedMoves = s.chess.history();
    const movesPreview = playedMoves
      .map((m, idx) => (idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ${m}` : m))
      .join(' ');

    this.openingsRoot.innerHTML = `
      <div class="drill-top">
        <button id="btn-back-openings" class="btn-back">← Volver al catálogo</button>
        <span class="eco-pill">${op.eco}</span>
      </div>

      <div class="drill-title-row">
        <div class="trainer-h1">${op.name}</div>
        <div class="mode-toggle-3" style="margin-top:8px;">
          <button class="mode-seg" data-drill="bot">🤖 vs Bot</button>
          <button class="mode-seg ${this.drillMode === 'guided' ? 'active' : ''}" data-drill="guided">📘 Guiado</button>
          <button class="mode-seg ${this.drillMode === 'practice' ? 'active' : ''}" data-drill="practice">🎯 Test</button>
        </div>
      </div>

      <div class="drill-progress">
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="progress-row">
          <span>Progreso: ${s.stepIdx} / ${total}</span>
          <span>Errores: ${s.mistakes}</span>
        </div>
      </div>

      ${this._buildPlanCardHtml(op, this.drillMode === 'guided' && s.stepIdx <= 2)}

      ${
        this.drillMode === 'guided' && !s.completed && s.chess.turn() === op.side && op.steps[s.stepIdx]
          ? `<div class="guided-why-box"><strong>🧭 Siguiente jugada (${op.steps[s.stepIdx].san}):</strong> ${op.steps[s.stepIdx].note}</div>`
          : ''
      }

      <div class="coach-wrap">
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            ${iconSvg}
            <span class="coach-title">${s.lastFeedback.title}</span>
          </div>
          <p class="coach-text">${s.lastFeedback.text}</p>
        </div>
      </div>

      <div class="drill-moves-box">
        <div class="block-label"><span>Línea jugada</span></div>
        <div class="drill-moves-text">${movesPreview || 'Mueve en el tablero para comenzar...'}</div>
      </div>

      <div class="drill-actions">
        ${
          !s.completed
            ? `<button id="btn-drill-hint" class="btn btn-subtle">💡 Ver pista</button>
               <button id="btn-drill-restart" class="btn btn-subtle">↺ Reiniciar</button>
               <button id="btn-drill-continue-bot" class="btn btn-subtle" style="flex-basis:100%;">🤖 Seguir desde aquí vs Bot</button>`
            : `<button id="btn-drill-continue-bot" class="btn-review-cta">🤖 Seguir jugando vs Bot</button>
               <button id="btn-drill-to-analyzer" class="btn btn-subtle" style="width:100%;">♟️ Seguir jugando solo (Analizador)</button>`
        }
      </div>
    `;

    document.getElementById('btn-back-openings').onclick = () => {
      this.clearTimers();
      this.session = null;
      this.renderOpeningsCatalog();
    };

    this.openingsRoot.querySelectorAll('.mode-seg').forEach((btn) => {
      btn.onclick = () => {
        this.drillMode = btn.dataset.drill;
        if (this.drillMode === 'bot') this.startOpeningBot(op, { surprise: false });
        else this.startOpening(op);
      };
    });

    const btnHint = document.getElementById('btn-drill-hint');
    if (btnHint) btnHint.onclick = () => this._showHintArrow();

    const btnRestart = document.getElementById('btn-drill-restart');
    if (btnRestart) btnRestart.onclick = () => this.startOpening(op);

    const btnContinueBot = document.getElementById('btn-drill-continue-bot');
    if (btnContinueBot) {
      btnContinueBot.onclick = () => {
        const pgn = s.chess.history().length > 0 ? s.chess.pgn() : s.chess.fen();
        this.onSendToAnalyzer?.(pgn, {
          flipped: op.side === 'b',
          enableBot: true,
          elo: this.botElo,
          botSide: op.side === 'w' ? 'b' : 'w',
        });
      };
    }

    const btnToAnalyzer = document.getElementById('btn-drill-to-analyzer');
    if (btnToAnalyzer) {
      btnToAnalyzer.onclick = () =>
        this.onSendToAnalyzer?.(s.chess.pgn(), {
          flipped: op.side === 'b',
          enableBot: false,
        });
    }
  }

  // =========================================================================
  // COURSES: INFINITE GENERATIVE MODULES + GUIDED LESSONS
  // =========================================================================

  renderCoursesCatalog() {
    const genHtml = GENERATIVE_MODULES.map((mod) => {
      const wins = this.progress.genWins[mod.id] || 0;
      return `
        <button class="catalog-card ${wins > 0 ? 'completed' : ''}" data-gen-id="${mod.id}">
          <div class="catalog-card-top">
            <span class="catalog-title">${mod.icon} ${mod.title}</span>
            <span class="eco-pill">${wins > 0 ? `✓ ${wins} ganadas` : '♾️ Infinito'}</span>
          </div>
          <p class="catalog-desc">${mod.description}</p>
          <div class="catalog-meta">
            <span class="meta-pill side-w">Siempre posiciones nuevas</span>
            <span class="meta-pill">${mod.level}</span>
          </div>
        </button>
      `;
    }).join('');

    const guidedHtml = COURSES_LIBRARY.map((course) => {
      const total = course.lessons.length;
      const done = course.lessons.filter((l) => this.progress.lessons[l.id]).length;
      const pct = Math.round((done / total) * 100);

      const lessonsHtml = course.lessons
        .map((lesson, idx) => {
          const isDone = !!this.progress.lessons[lesson.id];
          return `
            <button class="lesson-row ${isDone ? 'completed' : ''}" data-course="${course.id}" data-lesson="${idx}">
              <span class="lesson-status">${isDone ? '✓' : idx + 1}</span>
              <span class="lesson-name">${lesson.title}</span>
              <span class="lesson-go">▶</span>
            </button>
          `;
        })
        .join('');

      return `
        <div class="course-card">
          <div class="course-head">
            <span class="course-icon">${course.icon}</span>
            <div class="course-info">
              <div class="course-title">${course.title}</div>
              <div class="course-meta">${course.level} · ${done}/${total} completadas</div>
            </div>
          </div>
          <p class="course-desc">${course.description}</p>
          <div class="progress-track" style="margin:8px 0 10px;"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="lesson-list">${lessonsHtml}</div>
        </div>
      `;
    }).join('');

    this.coursesRoot.innerHTML = `
      <div class="trainer-header">
        <div>
          <div class="trainer-h1">Cursos y Entrenamiento</div>
          <div class="trainer-sub">Ejercicios infinitos contra Stockfish 19 y lecciones guiadas</div>
        </div>
      </div>

      <div class="mode-toggle-row">
        <button class="mode-seg ${this.coursesTab === 'generative' ? 'active' : ''}" data-ctab="generative">♾️ Generativos infinitos</button>
        <button class="mode-seg ${this.coursesTab === 'guided' ? 'active' : ''}" data-ctab="guided">📚 Lecciones guiadas</button>
      </div>

      <div class="catalog-list">
        ${this.coursesTab === 'generative' ? genHtml : guidedHtml}
      </div>
    `;

    this.coursesRoot.querySelectorAll('[data-ctab]').forEach((btn) => {
      btn.onclick = () => {
        this.coursesTab = btn.dataset.ctab;
        this.renderCoursesCatalog();
      };
    });

    this.coursesRoot.querySelectorAll('[data-gen-id]').forEach((btn) => {
      btn.onclick = () => {
        const mod = GENERATIVE_MODULES.find((m) => m.id === btn.dataset.genId);
        if (mod) this.startGenerative(mod);
      };
    });

    this.coursesRoot.querySelectorAll('.lesson-row').forEach((btn) => {
      btn.onclick = () => {
        const course = COURSES_LIBRARY.find((c) => c.id === btn.dataset.course);
        const idx = parseInt(btn.dataset.lesson, 10);
        if (course && course.lessons[idx]) this.startLesson(course, idx);
      };
    });
  }

  startGenerative(mod) {
    this.clearTimers();
    const generated = mod.generate();
    const chess = new Chess(generated.fen);

    this.session = {
      kind: 'generative',
      mod,
      startFen: generated.fen,
      generated,
      userSide: generated.side || 'w',
      chess,
      thinking: false,
      lastMove: null,
      lastBadge: null,
      hintShown: false,
      finished: false,
      lastFeedback: {
        type: 'info',
        title: generated.subtitle,
        text: generated.goal,
      },
    };

    this.board.setFlipped(this.session.userSide === 'b');
    this.onUpdatePlayerLabels?.(
      'Stockfish 19 (Defensa)',
      'Tú (Blancas)',
      `${mod.title} — ${generated.subtitle}`
    );

    this._renderGenBoard();
    this._renderActiveGenerative();
  }

  _renderActiveGenerative() {
    const s = this.session;
    if (!s || s.kind !== 'generative') return;
    const wins = this.progress.genWins[s.mod.id] || 0;

    const iconSvg =
      s.lastFeedback.type === 'win'
        ? getClassificationIconSvg('brilliant', 20)
        : s.lastFeedback.type === 'fail'
        ? getClassificationIconSvg('blunder', 20)
        : getClassificationIconSvg('great', 20);

    this.coursesRoot.innerHTML = `
      <div class="drill-top">
        <button id="btn-back-courses" class="btn-back">← Volver a cursos</button>
        <span class="eco-pill">🏆 ${wins} completadas</span>
      </div>

      <div class="trainer-h1">${s.mod.icon} ${s.mod.title}</div>
      <div class="trainer-sub">${s.thinking ? '🤖 Stockfish 19 defendiéndose...' : 'Juega contra Stockfish 19 para ganar'}</div>

      <div class="coach-wrap">
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            ${iconSvg}
            <span class="coach-title">${s.lastFeedback.title}</span>
          </div>
          <p class="coach-text">${s.lastFeedback.text}</p>
        </div>
      </div>

      ${
        s.hintShown && !s.finished
          ? `<div class="hint-box">💡 <strong>Consejo:</strong> ${s.generated.tip}</div>`
          : ''
      }

      <div class="drill-actions">
        <button id="btn-gen-new" class="btn-review-cta">🎲 Generar nueva posición</button>
        ${
          !s.finished
            ? `<button id="btn-gen-hint" class="btn btn-subtle">💡 Pista Stockfish</button>
               <button id="btn-gen-undo" class="btn btn-subtle">↩ Deshacer</button>`
            : ''
        }
        <button id="btn-gen-retry" class="btn btn-subtle">↺ Reintentar esta</button>
      </div>
    `;

    document.getElementById('btn-back-courses').onclick = () => {
      this.clearTimers();
      this.engine.stop();
      this.session = null;
      this.renderCoursesCatalog();
    };

    document.getElementById('btn-gen-new').onclick = () => this.startGenerative(s.mod);

    document.getElementById('btn-gen-retry').onclick = () => {
      this.clearTimers();
      this.engine.stop();
      s.chess = new Chess(s.startFen);
      s.thinking = false;
      s.lastMove = null;
      s.lastBadge = null;
      s.finished = false;
      s.lastFeedback = { type: 'info', title: s.generated.subtitle, text: s.generated.goal };
      this._renderGenBoard();
      this._renderActiveGenerative();
    };

    const btnHint = document.getElementById('btn-gen-hint');
    if (btnHint) {
      btnHint.onclick = async () => {
        if (s.thinking || s.finished || s.chess.turn() !== s.userSide) return;
        s.hintShown = true;
        this._renderActiveGenerative();
        const bestUci = await this.engine.getBotMove(s.chess.fen(), 'max');
        if (bestUci && bestUci.length >= 4 && this.session === s) {
          this.board.setArrows([
            { from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), color: '#81b64c', opacity: 0.92, width: 18 },
          ]);
        }
      };
    }

    const btnUndo = document.getElementById('btn-gen-undo');
    if (btnUndo) {
      btnUndo.onclick = () => {
        if (s.thinking) return;
        if (s.chess.history().length >= 2) {
          s.chess.undo();
          s.chess.undo();
        } else if (s.chess.history().length === 1) {
          s.chess.undo();
        }
        s.lastMove = null;
        s.lastBadge = null;
        s.finished = false;
        this._renderGenBoard();
        this._renderActiveGenerative();
      };
    }
  }

  async _handleGenerativeUserMove({ from, to, promotion }) {
    const s = this.session;
    if (!s || s.kind !== 'generative' || s.thinking || s.finished) return;
    if (s.chess.turn() !== s.userSide) return;

    const mv = s.chess.move({ from, to, promotion });
    if (!mv) return;
    sounds.playMove(mv);
    s.lastMove = mv;
    s.lastBadge = null;

    if (s.chess.isCheckmate()) {
      s.finished = true;
      this.progress.genWins[s.mod.id] = (this.progress.genWins[s.mod.id] || 0) + 1;
      this._saveTrainerProgress();
      s.lastBadge = { square: mv.to, id: 'brilliant', label: '¡Jaque mate!' };
      s.lastFeedback = {
        type: 'win',
        title: '¡Jaque mate limpio!',
        text: '¡Excelente técnica! Pulsa «🎲 Generar nueva posición» para seguir practicando un escenario distinto.',
      };
      this._renderGenBoard();
      this._renderActiveGenerative();
      return;
    }

    if (s.chess.isStalemate()) {
      s.finished = true;
      s.lastBadge = { square: mv.to, id: 'blunder', label: 'Ahogado' };
      s.lastFeedback = {
        type: 'fail',
        title: '⚠️ ¡Ahogado (Stalemate)!',
        text: `${mv.san} dejó al rey rival sin casillas legales sin estar en jaque. ¡Son tablas! Pulsa «↺ Reintentar esta» o deshaz para buscar el remate limpio.`,
      };
      this._renderGenBoard();
      this._renderActiveGenerative();
      return;
    }

    if (s.chess.isDraw()) {
      s.finished = true;
      s.lastFeedback = {
        type: 'fail',
        title: 'Tablas',
        text: 'La posición terminó en tablas (material insuficiente o repetición). ¡Inténtalo de nuevo!',
      };
      this._renderGenBoard();
      this._renderActiveGenerative();
      return;
    }

    // Stockfish 19 defends accurately!
    s.thinking = true;
    this._renderGenBoard();
    this._renderActiveGenerative();

    try {
      const replyUci = await this.engine.getBotMove(s.chess.fen(), '2000');
      if (this.session !== s || s.finished) return;
      s.thinking = false;
      if (replyUci && replyUci.length >= 4) {
        const oppMv = s.chess.move({
          from: replyUci.slice(0, 2),
          to: replyUci.slice(2, 4),
          promotion: replyUci.length > 4 ? replyUci[4] : undefined,
        });
        if (oppMv) {
          sounds.playMove(oppMv);
          s.lastMove = oppMv;
        }
      }
      if (s.chess.isGameOver()) {
        s.finished = true;
        s.lastFeedback = {
          type: 'fail',
          title: 'Fin del ejercicio',
          text: s.chess.isDraw() ? 'La posición terminó en tablas. ¡Vuelve a intentarlo!' : 'Partida terminada.',
        };
      }
      this._renderGenBoard();
      this._renderActiveGenerative();
    } catch {
      s.thinking = false;
      this._renderActiveGenerative();
    }
  }

  _renderGenBoard(animate = true) {
    const s = this.session;
    if (!s || s.kind !== 'generative') return;
    this.board.setState(s.chess, {
      lastMove: s.lastMove,
      badge: s.lastBadge,
      arrows: [],
      animate,
    });
  }

  // =========================================================================
  // GUIDED LESSONS (Original curated lessons preserved)
  // =========================================================================

  startLesson(course, lessonIdx) {
    this.clearTimers();
    const lesson = course.lessons[lessonIdx];
    const chess = new Chess(lesson.fen);

    this.session = {
      kind: 'course',
      course,
      lessonIdx,
      item: lesson,
      chess,
      stepIdx: 0,
      mistakes: 0,
      playerMoves: 0,
      lastMove: null,
      lastFeedback: {
        type: 'info',
        title: lesson.title,
        text: lesson.intro,
      },
      completed: false,
      hintShown: false,
    };

    this.board.setFlipped(lesson.side === 'b');
    this.onUpdatePlayerLabels?.(
      lesson.side === 'b' ? 'Tú (Negras)' : 'Entrenador (Negras)',
      lesson.side === 'w' ? 'Tú (Blancas)' : 'Entrenador (Blancas)',
      `${course.title} · ${lesson.title}`
    );

    this._renderSessionBoard();
    this._renderActiveLesson();
    this._maybePlayOpponentStep();
  }

  _renderActiveLesson() {
    const s = this.session;
    if (!s || s.kind !== 'course') return;
    const { course, lessonIdx, item: lesson } = s;
    const hasNext = lessonIdx + 1 < course.lessons.length;

    const iconSvg =
      s.lastFeedback.type === 'correct'
        ? getClassificationIconSvg('best', 20)
        : s.lastFeedback.type === 'wrong'
        ? getClassificationIconSvg('blunder', 20)
        : s.lastFeedback.type === 'done'
        ? getClassificationIconSvg('brilliant', 20)
        : getClassificationIconSvg('great', 20);

    this.coursesRoot.innerHTML = `
      <div class="drill-top">
        <button id="btn-back-courses" class="btn-back">← Volver a cursos</button>
        <span class="eco-pill">${course.icon} ${lessonIdx + 1}/${course.lessons.length}</span>
      </div>

      <div class="trainer-h1" style="margin-top:2px;">${course.title}</div>

      <div class="coach-wrap">
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            ${iconSvg}
            <span class="coach-title">${s.lastFeedback.title}</span>
          </div>
          <p class="coach-text">${s.lastFeedback.text}</p>
        </div>
      </div>

      ${
        s.hintShown && !s.completed
          ? `<div class="hint-box">💡 <strong>Pista:</strong> ${lesson.hint}</div>`
          : ''
      }

      <div class="drill-actions">
        ${
          !s.completed
            ? `<button id="btn-lesson-hint" class="btn btn-subtle">💡 Pista</button>
               <button id="btn-lesson-restart" class="btn btn-subtle">↺ Reintentar</button>
               <button id="btn-lesson-bot" class="btn btn-subtle" style="flex-basis:100%;">🤖 Jugar esta posición vs Bot</button>`
            : `${
                hasNext
                  ? `<button id="btn-lesson-next" class="btn-review-cta">Siguiente lección →</button>`
                  : `<button id="btn-lesson-finish" class="btn-review-cta">🎉 Volver a cursos</button>`
              }
               <button id="btn-lesson-bot" class="btn btn-subtle">🤖 Seguir vs Bot</button>
               <button id="btn-lesson-restart" class="btn btn-subtle">↺ Repetir</button>`
        }
      </div>
    `;

    document.getElementById('btn-back-courses').onclick = () => {
      this.clearTimers();
      this.session = null;
      this.renderCoursesCatalog();
    };

    const btnHint = document.getElementById('btn-lesson-hint');
    if (btnHint) {
      btnHint.onclick = () => {
        s.hintShown = true;
        this._showHintArrow();
        this._renderActiveLesson();
      };
    }

    const btnRestart = document.getElementById('btn-lesson-restart');
    if (btnRestart) btnRestart.onclick = () => this.startLesson(course, lessonIdx);

    const btnNext = document.getElementById('btn-lesson-next');
    if (btnNext) btnNext.onclick = () => this.startLesson(course, lessonIdx + 1);

    const btnFinish = document.getElementById('btn-lesson-finish');
    if (btnFinish) {
      btnFinish.onclick = () => {
        this.session = null;
        this.renderCoursesCatalog();
      };
    }

    const btnLessonBot = document.getElementById('btn-lesson-bot');
    if (btnLessonBot) {
      btnLessonBot.onclick = () => {
        const pgnOrFen = s.chess.history().length > 0 ? s.chess.pgn() : s.chess.fen();
        this.onSendToAnalyzer?.(pgnOrFen, {
          flipped: lesson.side === 'b',
          enableBot: true,
          elo: this.botElo,
          botSide: lesson.side === 'w' ? 'b' : 'w',
        });
      };
    }
  }

  // =========================================================================
  // UNIFIED MOVE ROUTER
  // =========================================================================

  handleUserMove(moveInput) {
    const s = this.session;
    if (!s) return;
    if (s.kind === 'bot') {
      this._handleBotUserMove(moveInput);
      return;
    }
    if (s.kind === 'flash') {
      this._handleFlashUserMove(moveInput);
      return;
    }
    if (s.kind === 'generative') {
      this._handleGenerativeUserMove(moveInput);
      return;
    }

    // Guided / Practice opening or guided lesson
    if (s.completed) return;
    const expected = s.item.steps[s.stepIdx];
    if (!expected || s.chess.turn() !== s.item.side) return;

    const clone = new Chess(s.chess.fen());
    const played = clone.move(moveInput);
    if (!played) return;

    const expClone = new Chess(s.chess.fen());
    const expMove = expClone.move(expected.san);
    const isCorrect =
      expMove &&
      played.from === expMove.from &&
      played.to === expMove.to &&
      (played.promotion || '') === (expMove.promotion || '');

    if (!isCorrect) {
      s.mistakes++;
      sounds.playError();
      this.board.flashSquare(played.to, 'err');
      if (s.kind === 'opening') {
        this._recordWeakSpot(s.item, s.stepIdx, s.chess.fen(), expected);
      }
      s.lastFeedback = {
        type: 'wrong',
        title: `${played.san} no es la jugada de la línea`,
        text:
          s.kind === 'opening'
            ? `En ${s.item.name} buscamos otra jugada aquí (guardada en «🎯 Repasar tus fallos»). Inténtalo de nuevo o pulsa «💡 Ver pista».`
            : `No es la solución exacta de este ejercicio. Inténtalo de nuevo o pulsa «💡 Pista».`,
      };
      this._renderSessionBoard({
        badge: { square: played.to, id: 'blunder', label: 'Intenta otra jugada' },
      });
      if (s.kind === 'opening') this._renderActiveOpening();
      else this._renderActiveLesson();
      return;
    }

    const committed = s.chess.move(moveInput);
    sounds.playSuccess();
    this.board.flashSquare(committed.to, 'ok');
    s.lastMove = committed;
    s.stepIdx++;
    s.playerMoves++;
    s.hintShown = false;

    if (s.stepIdx >= s.item.steps.length) {
      this._finishSession(expected.note);
      return;
    }

    s.lastFeedback = {
      type: 'correct',
      title: `¡Correcto! ${committed.san}`,
      text: expected.note,
    };

    this._renderSessionBoard({
      badge: { square: committed.to, id: 'best', label: 'Correcto' },
    });
    if (s.kind === 'opening') this._renderActiveOpening();
    else this._renderActiveLesson();

    this._maybePlayOpponentStep();
  }

  _maybePlayOpponentStep() {
    const s = this.session;
    if (!s || s.completed || s.stepIdx >= s.item.steps.length) return;
    if (s.chess.turn() === s.item.side) {
      this._renderSessionBoard();
      return;
    }

    const oppStep = s.item.steps[s.stepIdx];
    this._replyTimer = setTimeout(() => {
      this._replyTimer = null;
      if (this.session !== s || s.completed) return;
      const mv = s.chess.move(oppStep.san);
      if (!mv) return;
      sounds.playMove(mv);
      s.lastMove = mv;
      s.stepIdx++;

      if (s.stepIdx >= s.item.steps.length) {
        this._finishSession(oppStep.note);
        return;
      }

      if (s.stepIdx === 1 && s.item.side === 'b') {
        s.lastFeedback = {
          type: 'info',
          title: `Rival jugó ${mv.san}`,
          text: `${oppStep.note} Ahora es tu turno: responde con la defensa.`,
        };
      }

      this._renderSessionBoard();
      if (s.kind === 'opening') this._renderActiveOpening();
      else this._renderActiveLesson();
    }, 450);
  }

  _finishSession(finalNote) {
    const s = this.session;
    s.completed = true;

    if (s.kind === 'opening') {
      this.progress.openings[s.item.id] = true;
      this._saveTrainerProgress();
      const perfect = s.mistakes === 0;
      s.lastFeedback = {
        type: 'done',
        title: perfect ? '¡Línea dominada sin errores!' : '¡Línea completada!',
        text: `${finalNote} ${perfect ? 'Has clavado todas las jugadas a la primera.' : `Completada con ${s.mistakes} ${s.mistakes === 1 ? 'error' : 'errores'}.`}`,
      };
      this._renderSessionBoard({
        badge: s.lastMove ? { square: s.lastMove.to, id: 'brilliant', label: 'Completada' } : null,
      });
      this._renderActiveOpening();
    } else {
      this.progress.lessons[s.item.id] = true;
      this._saveTrainerProgress();
      s.lastFeedback = {
        type: 'done',
        title: '¡Lección completada!',
        text: finalNote,
      };
      this._renderSessionBoard({
        badge: s.lastMove ? { square: s.lastMove.to, id: 'brilliant', label: 'Completada' } : null,
      });
      this._renderActiveLesson();
    }
  }

  _getNextExpectedMoveObj() {
    const s = this.session;
    if (!s || s.completed || s.stepIdx >= s.item.steps.length) return null;
    if (s.chess.turn() !== s.item.side) return null;
    try {
      const c = new Chess(s.chess.fen());
      return c.move(s.item.steps[s.stepIdx].san);
    } catch {
      return null;
    }
  }

  _showHintArrow() {
    const exp = this._getNextExpectedMoveObj();
    if (!exp) return;
    this.board.setArrows([
      { from: exp.from, to: exp.to, color: '#81b64c', opacity: 0.92, width: 18 },
    ]);
  }

  _renderSessionBoard({ badge = null } = {}) {
    const s = this.session;
    if (!s) return;

    const arrows = [];
    if (s.kind === 'opening' && this.drillMode === 'guided' && !s.completed) {
      const exp = this._getNextExpectedMoveObj();
      if (exp) {
        arrows.push({ from: exp.from, to: exp.to, color: '#81b64c', opacity: 0.88, width: 17 });
      }
      const guide = getOpeningGuide(s.item);
      if (guide?.keyArrows?.length) {
        for (const ka of guide.keyArrows) {
          if (exp && ka.from === exp.from && ka.to === exp.to) continue;
          arrows.push({ from: ka.from, to: ka.to, color: '#f7c631', opacity: 0.55, width: 13 });
        }
      }
    }

    this.board.setState(s.chess, {
      lastMove: s.lastMove,
      badge,
      arrows,
      animate: !!s.lastMove,
    });
  }
}
