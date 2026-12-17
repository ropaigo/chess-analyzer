import { Chess } from '../vendor/chess.mjs';
import { StockfishEngine, formatEval } from './engine.js?v=3';
import {
  CLASSIFICATIONS,
  classifyMove,
  compareEngineLines,
  computeVisualAnnotations,
  cpToWinProb,
  detectOpening,
  pvToSan,
  summarizeGame,
} from './classifier.js?v=12';
import { ChessBoardUI } from './board.js?v=9';
import { EvalGraph } from './graph.js?v=4';
import { COACH_AVATAR_SVG, getClassificationIconSvg } from './icons.js?v=2';
import { sounds } from './sounds.js?v=7';
import { TrainerController } from './trainer.js?v=12';
import { PuzzlesController } from './puzzles.js?v=10';
import { MemoryStore, getUserGamePerspective, renderStatsDashboard } from './storage.js?v=13';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const SAMPLE_GAMES = {
  opera: {
    name: 'La Partida de la Ópera (Paul Morphy, 1858)',
    pgn: `[Event "París (Ópera)"]
[White "Paul Morphy"]
[Black "Duque Karl / Conde Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  tactical: {
    name: 'Partida rápida con errores y blunders típicos',
    pgn: `[Event "Partida de ejemplo"]
[White "Jugador Blancas"]
[Black "Jugador Negras"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+
8. Nbxd2 d5 9. exd5 Nxd5 10. Qb3 Nce7 11. O-O O-O 12. Rfe1 c6 13. Ne4 b5
14. Bd3 Nf4 15. Bc2 Be6 16. Qe3 Nfd5 17. Qg5 Ng6 18. Qh5 Ndf4 19. Qc5 Bd5
20. Ne5 Nxe5 21. dxe5 Ne6 22. Qe3 Qh4 23. Nd6 Qg4 24. f3 Qh4 25. Nf5 Qb4
26. Qd3 Qxb2 27. Ne7+ Kh8 28. Qxh7# 1-0`,
  },
  scholars: {
    name: 'Defensa contra el Mate Pastor',
    pgn: `[Event "Ejemplo educativo"]
[White "Blancas"]
[Black "Negras"]
[Result "0-1"]

1. e4 e5 2. Qh5 Nc6 3. Bc4 g6 4. Qf3 Nf6 5. Qb3 Nd4 6. Bxf7+ Ke7 7. Qc4 b5
8. Qc5+ Kxf7 9. Qxe5 Nxc2+ 10. Kd1 Nxa1 0-1`,
  },
  tricky: {
    name: 'Ejemplo Tricky Move (!?) — Contraataque Traxler',
    pgn: `[Event "Ejemplo Tricky Move (!?) — Contraataque Traxler"]
[White "Ejemplo_Italiana"]
[Black "Ropaigoo"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 Bc5 5. Nxf7 Bxf2+ 6. Kxf2 Nxe4+ 7. Kg1 Qh4 8. g3 Nxg3 9. Nxh8 Qd4+ 10. Kg2 Qxc4 11. hxg3 Qe4+ 12. Kh2 d5 0-1`,
  },
};

const ARROW_COLORS = ['#81b64c', '#5c8bb0', '#a88865'];

class ChessAnalyzerApp {
  constructor() {
    this.engine = new StockfishEngine();
    this.store = new MemoryStore();
    this.board = null;
    this.graph = null;

    // Game state
    this.startFen = START_FEN;
    this.moves = [];
    this.fens = [START_FEN];
    this.currentPly = 0;
    this.evals = [null];
    this.classifications = [null];
    this.players = { white: 'Blancas', whiteElo: '', black: 'Negras', blackElo: '', result: '*' };
    this.opening = { name: '', bookPlies: 0 };

    // Settings
    this.depth = 15;
    this.multiPV = 3;
    this.showArrows = true;
    this.showEvalBar = true;
    this.visualMode = true;
    this._visualAnnotations = null;
    this._lastEvalLine = null;
    this.hoveredLineIdx = null;
    this.isAnalyzingGame = false;
    this.cancelBatch = false;
    this.autoPlayTimer = null;
    this.savedGame = null;
    this.liveAnalyzingPly = null;
    this._navTimer = null;
    this._keyJumpTimer = null;
    this.seqAnim = null;
    this.lineComparison = null;
    this.appMode = 'analyzer'; // 'analyzer' | 'puzzles' | 'openings' | 'courses' | 'stats'
    this.trainer = null;
    this.puzzles = null;
    this.globalBot = {
      enabled: false,
      elo: '1200',
      side: 'auto', // 'auto' (rival según tablero) | 'w' | 'b'
      commentMyMoves: true,
      showBarInBot: false,
      showArrowsInBot: false,
      thinking: false,
      lastUserCommentPly: null,
    };

    this._cacheDOM();
    this._initComponents();
    this._bindUI();
    this._registerServiceWorker();
    this._bootEngine();
  }

  _cacheDOM() {
    this.el = {
      enginePill: document.getElementById('engine-pill'),
      engineText: document.getElementById('engine-text'),
      engineMeta: document.getElementById('engine-meta'),
      boardContainer: document.getElementById('chessboard'),
      evalBar: document.querySelector('.eval-bar'),
      evalBarWhite: document.getElementById('eval-bar-white'),
      evalScoreTop: document.getElementById('eval-score-top'),
      evalScoreBottom: document.getElementById('eval-score-bottom'),

      // Global Bot UI
      btnGlobalBot: document.getElementById('btn-global-bot'),
      globalBotLabel: document.getElementById('global-bot-label'),
      globalBotPopover: document.getElementById('global-bot-popover'),
      chkGlobalBotOn: document.getElementById('chk-global-bot-on'),
      lblGlobalBotState: document.getElementById('lbl-global-bot-state'),
      selGlobalBotElo: document.getElementById('sel-global-bot-elo'),
      selGlobalBotSide: document.getElementById('sel-global-bot-side'),
      chkGlobalBotComments: document.getElementById('chk-global-bot-comments'),
      chkGlobalBotBar: document.getElementById('chk-global-bot-bar'),
      chkGlobalBotArrows: document.getElementById('chk-global-bot-arrows'),
      btnPlayFromHere: document.getElementById('btn-play-from-here'),
      topPlayerName: document.getElementById('top-player-name'),
      topPlayerAvatar: document.getElementById('top-player-avatar'),
      topPlayerAcc: document.getElementById('top-player-acc'),
      topPlayerMat: document.getElementById('top-player-mat'),
      bottomPlayerName: document.getElementById('bottom-player-name'),
      bottomPlayerAvatar: document.getElementById('bottom-player-avatar'),
      bottomPlayerAcc: document.getElementById('bottom-player-acc'),
      bottomPlayerMat: document.getElementById('bottom-player-mat'),
      openingTag: document.getElementById('opening-tag'),

      // Mode views
      viewAnalyzer: document.getElementById('view-analyzer'),
      viewPuzzles: document.getElementById('view-puzzles'),
      viewOpenings: document.getElementById('view-openings'),
      viewCourses: document.getElementById('view-courses'),
      viewStats: document.getElementById('view-stats'),

      // Coach & Engine Lines
      exploreBanner: document.getElementById('explore-banner'),
      btnRestoreGame: document.getElementById('btn-restore-game'),
      coachCard: document.getElementById('coach-card'),
      pvLines: document.getElementById('pv-lines'),
      graphContainer: document.getElementById('eval-graph'),
      summaryBox: document.getElementById('game-summary'),
      reviewEmptyHint: document.getElementById('review-empty-hint'),
      moveList: document.getElementById('move-list'),

      // Buttons & Progress
      btnAnalyzeGame: document.getElementById('btn-analyze-game'),
      btnCancelAnalysis: document.getElementById('btn-cancel-analysis'),
      analysisProgressWrap: document.getElementById('analysis-progress-wrap'),
      analysisProgressFill: document.getElementById('analysis-progress-fill'),
      analysisProgressText: document.getElementById('analysis-progress-text'),

      btnNewGame: document.getElementById('btn-new-game'),
      btnImport: document.getElementById('btn-import'),
      btnFlip: document.getElementById('btn-flip'),
      btnVisualMode: document.getElementById('btn-visual-mode'),
      btnEvalBarToggle: document.getElementById('btn-eval-bar-toggle'),
      btnArrows: document.getElementById('btn-arrows'),
      btnSound: document.getElementById('btn-sound'),
      btnFirst: document.getElementById('btn-first'),
      btnPrev: document.getElementById('btn-prev'),
      btnPlay: document.getElementById('btn-play'),
      btnNext: document.getElementById('btn-next'),
      btnLast: document.getElementById('btn-last'),
      keyMoveBar: document.getElementById('key-move-bar'),
      btnPrevKey: document.getElementById('btn-prev-key'),
      btnNextKey: document.getElementById('btn-next-key'),
      nextKeyLabel: document.getElementById('next-key-label'),
      keyMoveCounter: document.getElementById('key-move-counter'),
      selectDepth: document.getElementById('select-depth'),
      selectMultiPV: document.getElementById('select-multipv'),
      selectTheme: document.getElementById('select-theme'),

      // Modal
      modal: document.getElementById('import-modal'),
      btnCloseModal: document.getElementById('btn-close-modal'),
      pgnInput: document.getElementById('pgn-input'),
      btnLoadPgn: document.getElementById('btn-load-pgn'),
      pgnError: document.getElementById('pgn-error'),
      lichessGameInput: document.getElementById('lichess-game-input'),
      btnFetchLichessGame: document.getElementById('btn-fetch-lichess-game'),
      lichessUserInput: document.getElementById('lichess-user-input'),
      btnFetchLichessUser: document.getElementById('btn-fetch-lichess-user'),
      lichessResults: document.getElementById('lichess-results'),
      chesscomUserInput: document.getElementById('chesscom-user-input'),
      btnFetchChesscom: document.getElementById('btn-fetch-chesscom'),
      chesscomResults: document.getElementById('chesscom-results'),
    };
  }

  _initComponents() {
    this.board = new ChessBoardUI(this.el.boardContainer, {
      onUserMove: (moveInput) => {
        if (this.appMode === 'analyzer') {
          this.handleBoardMove(moveInput);
        } else if (this.appMode === 'puzzles') {
          this.puzzles?.handleUserMove(moveInput);
        } else {
          this.trainer?.handleUserMove(moveInput);
        }
      },
    });

    this.graph = new EvalGraph(this.el.graphContainer, {
      onSelectPly: (ply) => this.goToPly(ply),
    });

    const updateTrainerPlayerLabels = (topName, bottomName, openingText) => {
      const flipped = this.board.flipped;
      this.el.topPlayerName.textContent = flipped ? bottomName : topName;
      this.el.topPlayerAvatar.textContent = flipped ? '♔' : '♚';
      this.el.topPlayerAvatar.className = `player-avatar ${flipped ? 'light' : 'dark'}`;
      this.el.topPlayerAcc.classList.add('hidden');
      this.el.topPlayerMat.textContent = '';

      this.el.bottomPlayerName.textContent = flipped ? topName : bottomName;
      this.el.bottomPlayerAvatar.textContent = flipped ? '♚' : '♔';
      this.el.bottomPlayerAvatar.className = `player-avatar ${flipped ? 'dark' : 'light'}`;
      this.el.bottomPlayerAcc.classList.add('hidden');
      this.el.bottomPlayerMat.textContent = '';

      if (openingText) {
        this.el.openingTag.textContent = openingText;
        this.el.openingTag.classList.remove('hidden');
      } else {
        this.el.openingTag.classList.add('hidden');
      }
    };

    const sendToAnalyzer = (pgn, opts = {}) => {
      this.setAppMode('analyzer');
      if (pgn) this.loadFromText(pgn);
      if (opts.flipped !== undefined) this.board.setFlipped(opts.flipped);
      if (opts.enableBot) {
        this.setGlobalBotEnabled(true, {
          elo: opts.elo || this.globalBot.elo,
          side: opts.botSide || 'auto',
        });
      } else {
        this.setGlobalBotEnabled(false);
      }
    };

    this.trainer = new TrainerController({
      board: this.board,
      engine: this.engine,
      store: this.store,
      onSendToAnalyzer: sendToAnalyzer,
      onUpdatePlayerLabels: updateTrainerPlayerLabels,
    });

    this.puzzles = new PuzzlesController({
      board: this.board,
      store: this.store,
      onSendToAnalyzer: sendToAnalyzer,
      onUpdatePlayerLabels: updateTrainerPlayerLabels,
    });

    this.renderAll();
  }

  setAppMode(mode) {
    if (this.appMode === mode) return;
    this.appMode = mode;
    this.stopSequenceAnimation(false);
    this._stopKeyJump();
    this.stopAutoPlay();
    this.cancelFullAnalysis();
    this.trainer?.clearTimers();
    this.puzzles?.clearTimers();

    document.querySelectorAll('.main-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.appMode === mode);
    });

    this.el.viewAnalyzer.classList.toggle('hidden', mode !== 'analyzer');
    this.el.viewPuzzles.classList.toggle('hidden', mode !== 'puzzles');
    this.el.viewOpenings.classList.toggle('hidden', mode !== 'openings');
    this.el.viewCourses.classList.toggle('hidden', mode !== 'courses');
    this.el.viewStats.classList.toggle('hidden', mode !== 'stats');

    if (mode === 'analyzer') {
      this._syncGlobalBotUI();
      this.renderAll();
      if (this.globalBot.enabled) {
        this._maybePlayGlobalBotMove();
      } else {
        this.analyzeCurrentPosition(false);
      }
    } else if (mode === 'puzzles') {
      this.el.evalBar?.classList.remove('bot-hidden');
      this.puzzles.enterPuzzlesMode();
    } else if (mode === 'openings') {
      this.el.evalBar?.classList.remove('bot-hidden');
      this.trainer.enterOpeningsMode();
    } else if (mode === 'courses') {
      this.el.evalBar?.classList.remove('bot-hidden');
      this.trainer.enterCoursesMode();
    } else if (mode === 'stats') {
      this.el.evalBar?.classList.remove('bot-hidden');
      this._renderStatsView();
    }
  }

  _renderStatsView() {
    const orientForUser = (g) => {
      const u = (this.store.state.prefs?.username || '').trim().toLowerCase();
      if (u && g?.black && g.black.toLowerCase() === u && g.white?.toLowerCase() !== u) {
        this.board.setFlipped(true);
      } else if (u && g?.white && g.white.toLowerCase() === u) {
        this.board.setFlipped(false);
      }
      this._renderPlayerBars();
      this._renderEvalBar(this.evals[this.currentPly]);
    };

    renderStatsDashboard(this.el.viewStats, this.store, {
      onLoadGame: (g) => {
        this.setAppMode('analyzer');
        if (g?.pgn) {
          this.loadFromText(g.pgn);
          orientForUser(g);
        }
      },
      onAnalyzeGame: (g) => {
        this.setAppMode('analyzer');
        if (g?.pgn && this.loadFromText(g.pgn)) {
          orientForUser(g);
          setTimeout(() => this.analyzeFullGame(), 120);
        }
      },
      onDeleteGame: (id) => {
        this.store.deleteHistoryGame(id);
        this._renderStatsView();
      },
    });
  }

  _buildCurrentPgn() {
    const c = new Chess(this.startFen);
    if (this.players.white) c.header('White', this.players.white);
    if (this.players.black) c.header('Black', this.players.black);
    if (this.players.result) c.header('Result', this.players.result);
    if (this.startFen !== START_FEN) c.header('FEN', this.startFen);
    for (const m of this.moves) {
      c.move({ from: m.from, to: m.to, promotion: m.promotion });
    }
    return c.pgn();
  }

  _persistLastGame() {
    if (!this.store?._loaded) return;
    if (this.moves.length === 0 && this.startFen === START_FEN) {
      this.store.saveLastGame(null);
      return;
    }
    this.store.saveLastGame({
      pgn: this.moves.length > 0 ? this._buildCurrentPgn() : this.startFen,
      currentPly: this.currentPly,
      flipped: this.board?.flipped || false,
    });
  }

  _getBotColor() {
    if (this.globalBot.side === 'w') return 'w';
    if (this.globalBot.side === 'b') return 'b';
    // 'auto' = opposite of bottom side on board
    return this.board.flipped ? 'w' : 'b';
  }

  _isEvalBarVisible() {
    if (this.appMode === 'analyzer' && this.globalBot.enabled) {
      return !!this.globalBot.showBarInBot;
    }
    return !!this.showEvalBar;
  }

  _areEngineArrowsVisible() {
    if (this.appMode === 'analyzer' && this.globalBot.enabled) {
      return !!this.globalBot.showArrowsInBot;
    }
    return !!this.showArrows;
  }

  _syncGlobalBotUI() {
    const on = this.globalBot.enabled;
    const eloTxt = this.globalBot.elo === 'max' ? 'SF19' : this.globalBot.elo;
    this.el.btnGlobalBot.classList.toggle('active', on);
    document.getElementById('btn-mobile-bot')?.classList.toggle('bot-on', on);
    this.el.globalBotLabel.textContent = on ? `🤖 Bot · ${eloTxt}` : '🤖 Bot: OFF';
    this.el.chkGlobalBotOn.checked = on;
    this.el.lblGlobalBotState.textContent = on ? 'Activo' : 'Inactivo';
    this.el.selGlobalBotElo.value = this.globalBot.elo;
    this.el.selGlobalBotSide.value = this.globalBot.side;
    if (this.el.chkGlobalBotComments) this.el.chkGlobalBotComments.checked = this.globalBot.commentMyMoves;
    if (this.el.chkGlobalBotBar) this.el.chkGlobalBotBar.checked = this.globalBot.showBarInBot;
    if (this.el.chkGlobalBotArrows) this.el.chkGlobalBotArrows.checked = this.globalBot.showArrowsInBot;

    const barVis = this._isEvalBarVisible();
    const arrVis = this._areEngineArrowsVisible();
    this.el.evalBar?.classList.toggle('bot-hidden', !barVis);
    this.el.btnEvalBarToggle?.classList.toggle('active', barVis);
    this.el.btnArrows?.classList.toggle('active', arrVis);
  }

  setGlobalBotEnabled(enabled, { elo, side } = {}) {
    this.globalBot.enabled = !!enabled;
    if (elo) {
      this.globalBot.elo = elo;
      if (this.trainer) this.trainer.botElo = elo;
    }
    if (side) this.globalBot.side = side;

    if (!this.globalBot.enabled) {
      this.globalBot.thinking = false;
    }

    this._syncGlobalBotUI();

    if (this.appMode === 'analyzer') {
      this._renderBoardArrows();
      this._renderPvLines(this.evals[this.currentPly], this.fens[this.currentPly]);
      if (this.globalBot.enabled) {
        this._maybePlayGlobalBotMove();
      } else {
        this.analyzeCurrentPosition(false);
      }
    } else if (this.globalBot.enabled) {
      // User toggled Bot ON while inside Openings or Courses -> seamlessly play from current position vs Bot!
      this.playFromCurrentPositionVsBot();
    }
  }

  playFromCurrentPositionVsBot() {
    // Grab current position from Trainer if currently in Openings or Courses
    if (this.appMode !== 'analyzer' && this.trainer?.session?.chess) {
      const s = this.trainer.session;
      const pgn = s.chess.history().length > 0 ? s.chess.pgn() : s.chess.fen();
      const flipped = this.board.flipped;
      this.setAppMode('analyzer');
      this.loadFromText(pgn);
      this.board.setFlipped(flipped);
      this.setGlobalBotEnabled(true);
      return;
    }

    if (this.appMode !== 'analyzer') {
      this.setAppMode('analyzer');
    }
    this.setGlobalBotEnabled(true);
  }

  async _maybePlayGlobalBotMove() {
    if (
      this.appMode !== 'analyzer' ||
      !this.globalBot.enabled ||
      this.globalBot.thinking ||
      this.isAnalyzingGame ||
      !this.engine.ready
    ) {
      return;
    }
    if (this.currentPly !== this.moves.length) return;

    const fen = this.fens[this.currentPly];
    const chess = new Chess(fen);
    if (chess.isGameOver()) return;

    const botColor = this._getBotColor();
    if (chess.turn() !== botColor) return;

    this.globalBot.thinking = true;
    this.el.enginePill.dataset.state = 'thinking';
    this.el.engineText.textContent = `🤖 Bot (${this.globalBot.elo === 'max' ? 'SF19' : this.globalBot.elo}) pensando...`;

    try {
      const uci = await this.engine.getBotMove(fen, this.globalBot.elo);
      if (
        !this.globalBot.enabled ||
        this.appMode !== 'analyzer' ||
        this.fens[this.currentPly] !== fen
      ) {
        return;
      }
      if (uci && uci.length >= 4) {
        const moveObj = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        if (moveObj) {
          const enriched = { ...moveObj, uci: moveObj.from + moveObj.to + (moveObj.promotion || '') };
          this.moves.push(enriched);
          this.fens.push(chess.fen());
          this.evals.push(null);
          this.classifications.push(null);
          this.currentPly = this.moves.length;
          if (this.startFen === START_FEN) {
            this.opening = detectOpening(this.moves.map((m) => m.uci));
          }
          sounds.playMove(enriched);
          this.renderAll({ animateMove: true });
        }
      }
    } finally {
      this.globalBot.thinking = false;
      if (!this.isAnalyzingGame) {
        this.el.enginePill.dataset.state = 'ready';
        this.el.engineText.textContent = `${this.engine.engineName} listo`;
      }
      if (this.globalBot.enabled && (this.globalBot.showBarInBot || this.globalBot.showArrowsInBot)) {
        this.analyzeCurrentPosition(true);
      }
    }
  }

  async _bootEngine() {
    // Load persistent disk memory before booting engine
    await this.store.init();
    this._applySavedState();

    this.engine.onStatusChange = (state, text) => {
      this.el.enginePill.dataset.state = state;
      this.el.engineText.textContent = text;
    };

    try {
      await this.engine.init();
      // Start live analysis of current position
      this.analyzeCurrentPosition();
    } catch (err) {
      console.error(err);
    }
  }

  _applySavedState() {
    const prefs = this.store.state.prefs || {};
    if (prefs.depth) {
      this.depth = prefs.depth;
      this.el.selectDepth.value = String(prefs.depth);
    }
    if (prefs.multiPV) {
      this.multiPV = prefs.multiPV;
      this.el.selectMultiPV.value = String(prefs.multiPV);
    }
    if (prefs.theme) {
      document.body.dataset.boardTheme = prefs.theme;
      this.el.selectTheme.value = prefs.theme;
    }
    if (prefs.sound !== undefined) {
      sounds.enabled = !!prefs.sound;
      this.el.btnSound.classList.toggle('active', sounds.enabled);
      this.el.btnSound.textContent = sounds.enabled ? '🔊' : '🔇';
    }
    if (prefs.botElo) {
      this.globalBot.elo = prefs.botElo;
      if (this.trainer) this.trainer.botElo = prefs.botElo;
      this._syncGlobalBotUI();
    }
    if (this.trainer) {
      this.trainer.progress = this.store.state.trainer;
    }
    if (this.appMode === 'stats') {
      this._renderStatsView();
    }
    // Restore last game if present
    const last = this.store.state.lastGame;
    if (last?.pgn) {
      this.loadFromText(last.pgn, { skipPersist: true });
      if (typeof last.currentPly === 'number') {
        this.currentPly = Math.max(0, Math.min(this.moves.length, last.currentPly));
      }
      if (last.flipped) this.board.setFlipped(true);
      this.renderAll();
    }
  }

  _bindUI() {
    this.el.btnNewGame.onclick = () => {
      if (this.appMode !== 'analyzer') this.setAppMode('analyzer');
      this.stopAutoPlay();
      this.cancelFullAnalysis();
      this.loadEmptyGame();
    };

    this.el.btnImport.onclick = () => this.openModal();
    this.el.btnCloseModal.onclick = () => this.closeModal();
    this.el.modal.onclick = (e) => {
      if (e.target === this.el.modal) this.closeModal();
    };

    this.el.btnFlip.onclick = () => {
      this.board.toggleFlip();
      this._renderPlayerBars();
      this._renderEvalBar(this.evals[this.currentPly]);
    };

    this.el.btnEvalBarToggle.onclick = () => {
      if (this.appMode === 'analyzer' && this.globalBot.enabled) {
        this.globalBot.showBarInBot = !this.globalBot.showBarInBot;
      } else {
        this.showEvalBar = !this.showEvalBar;
      }
      this._syncGlobalBotUI();
      if (this.globalBot.enabled && this.globalBot.showBarInBot && !this.evals[this.currentPly]) {
        this.analyzeCurrentPosition(true);
      }
    };

    this.el.btnArrows.onclick = () => {
      if (this.appMode === 'analyzer' && this.globalBot.enabled) {
        this.globalBot.showArrowsInBot = !this.globalBot.showArrowsInBot;
      } else {
        this.showArrows = !this.showArrows;
      }
      this._syncGlobalBotUI();
      this._renderBoardArrows();
      this._renderPvLines(this.evals[this.currentPly], this.fens[this.currentPly]);
      if (this.globalBot.enabled && this.globalBot.showArrowsInBot && !this.evals[this.currentPly]) {
        this.analyzeCurrentPosition(true);
      }
    };

    if (this.el.btnVisualMode) {
      this.el.btnVisualMode.onclick = () => {
        this.visualMode = !this.visualMode;
        this.el.btnVisualMode.classList.toggle('active', this.visualMode);
        this.store.updatePrefs({ visualMode: this.visualMode });
        this.renderAll({ triggerVfx: this.visualMode });
      };
    }

    this.el.btnSound.onclick = () => {
      sounds.enabled = !sounds.enabled;
      this.el.btnSound.classList.toggle('active', sounds.enabled);
      this.el.btnSound.textContent = sounds.enabled ? '🔊' : '🔇';
      this.store.updatePrefs({ sound: sounds.enabled });
    };

    this.el.selectTheme.onchange = (e) => {
      const theme = e.target.value || 'classic';
      document.body.dataset.boardTheme = theme;
      this.store.updatePrefs({ theme });
    };

    // Main App Mode Switcher (Analizador | Aperturas y Defensas | Cursos)
    document.querySelectorAll('.main-nav-btn').forEach((btn) => {
      btn.onclick = () => this.setAppMode(btn.dataset.appMode);
    });

    // Global Bot & Settings Popovers
    const btnSettingsPop = document.getElementById('btn-settings-pop');
    const settingsPopover = document.getElementById('settings-popover');
    const btnMobileImport = document.getElementById('btn-mobile-import');
    const btnMobileBot = document.getElementById('btn-mobile-bot');
    const btnMobileSettings = document.getElementById('btn-mobile-settings');
    const btnMobileDevices = document.getElementById('btn-mobile-devices');
    const btnDevicesRail = document.getElementById('btn-devices-rail');
    const mobileSyncModal = document.getElementById('mobile-sync-modal');
    const btnCloseMobileModal = document.getElementById('btn-close-mobile-modal');

    const toggleBotPopover = (e) => {
      e.stopPropagation();
      settingsPopover?.classList.add('hidden');
      this.el.globalBotPopover.classList.toggle('hidden');
    };
    const toggleSettingsPopover = (e) => {
      e.stopPropagation();
      this.el.globalBotPopover.classList.add('hidden');
      settingsPopover?.classList.toggle('hidden');
    };

    this.el.btnGlobalBot.onclick = toggleBotPopover;
    if (btnMobileBot) btnMobileBot.onclick = toggleBotPopover;
    if (btnSettingsPop && settingsPopover) btnSettingsPop.onclick = toggleSettingsPopover;
    if (btnMobileSettings && settingsPopover) btnMobileSettings.onclick = toggleSettingsPopover;
    if (btnMobileImport) btnMobileImport.onclick = () => this.openModal();

    const openMobileSyncModal = () => {
      this.el.globalBotPopover.classList.add('hidden');
      settingsPopover?.classList.add('hidden');
      this._openMobileSyncModal();
    };
    if (btnDevicesRail) btnDevicesRail.onclick = openMobileSyncModal;
    if (btnMobileDevices) btnMobileDevices.onclick = openMobileSyncModal;
    if (btnCloseMobileModal && mobileSyncModal) {
      btnCloseMobileModal.onclick = () => mobileSyncModal.classList.add('hidden');
      mobileSyncModal.onclick = (e) => {
        if (e.target === mobileSyncModal) mobileSyncModal.classList.add('hidden');
      };
    }

    // Export / Import Memory (.json)
    const fileInputMem = document.getElementById('input-import-memory');
    const triggerExport = () => this._exportMemoryJson();
    const triggerImport = () => fileInputMem?.click();
    document.getElementById('btn-export-memory')?.addEventListener('click', triggerExport);
    document.getElementById('btn-modal-export-mem')?.addEventListener('click', triggerExport);
    document.getElementById('btn-import-memory')?.addEventListener('click', triggerImport);
    document.getElementById('btn-modal-import-mem')?.addEventListener('click', triggerImport);
    document.getElementById('btn-force-update')?.addEventListener('click', async () => {
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update().catch(() => {})));
        }
      } catch {
        // ignore
      }
      window.location.reload();
    });
    if (fileInputMem) {
      fileInputMem.onchange = (e) => {
        const file = e.target.files?.[0];
        if (file) this._importMemoryJson(file);
        fileInputMem.value = '';
      };
    }

    document.getElementById('btn-copy-lan-url')?.addEventListener('click', async () => {
      const inp = document.getElementById('lan-url-input');
      if (!inp) return;
      try {
        await navigator.clipboard.writeText(inp.value);
        const btn = document.getElementById('btn-copy-lan-url');
        if (btn) {
          btn.textContent = '✓ Copiado';
          setTimeout(() => (btn.textContent = 'Copiar'), 1800);
        }
      } catch {
        inp.select();
        document.execCommand?.('copy');
      }
    });

    document.addEventListener('click', (e) => {
      if (
        !e.target.closest('#global-bot-popover') &&
        !e.target.closest('#btn-global-bot') &&
        !e.target.closest('#btn-mobile-bot')
      ) {
        this.el.globalBotPopover.classList.add('hidden');
      }
      if (
        !e.target.closest('#settings-popover') &&
        !e.target.closest('#btn-settings-pop') &&
        !e.target.closest('#btn-mobile-settings')
      ) {
        settingsPopover?.classList.add('hidden');
      }
    });
    this.el.chkGlobalBotOn.onchange = (e) => {
      this.setGlobalBotEnabled(e.target.checked);
    };
    this.el.selGlobalBotElo.onchange = (e) => {
      this.globalBot.elo = e.target.value;
      if (this.trainer) this.trainer.botElo = e.target.value;
      this.store.updatePrefs({ botElo: e.target.value });
      this._syncGlobalBotUI();
    };
    this.el.selGlobalBotSide.onchange = (e) => {
      this.globalBot.side = e.target.value;
      if (this.globalBot.enabled && this.appMode === 'analyzer') {
        this._maybePlayGlobalBotMove();
      }
    };
    this.el.chkGlobalBotComments.onchange = (e) => {
      this.globalBot.commentMyMoves = e.target.checked;
      this._renderCoachCard();
    };
    this.el.chkGlobalBotBar.onchange = (e) => {
      this.globalBot.showBarInBot = e.target.checked;
      this._syncGlobalBotUI();
      if (this.globalBot.enabled && this.globalBot.showBarInBot && !this.evals[this.currentPly]) {
        this.analyzeCurrentPosition(true);
      }
    };
    this.el.chkGlobalBotArrows.onchange = (e) => {
      this.globalBot.showArrowsInBot = e.target.checked;
      this._syncGlobalBotUI();
      this._renderBoardArrows();
      this._renderPvLines(this.evals[this.currentPly], this.fens[this.currentPly]);
      if (this.globalBot.enabled && this.globalBot.showArrowsInBot && !this.evals[this.currentPly]) {
        this.analyzeCurrentPosition(true);
      }
    };
    this.el.btnPlayFromHere.onclick = () => {
      this.el.globalBotPopover.classList.add('hidden');
      this.playFromCurrentPositionVsBot();
    };

    // Sidebar Tabs (Revisión vs Análisis y Jugadas)
    document.querySelectorAll('.sidebar-tab').forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll('.sidebar-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.side-tab-content').forEach((p) => p.classList.add('hidden'));
        tab.classList.add('active');
        document.getElementById(`side-tab-${tab.dataset.sideTab}`)?.classList.remove('hidden');
      };
    });

    this.el.btnFirst.onclick = () => this.goToPly(0);
    this.el.btnPrev.onclick = () => this.goToPly(this.currentPly - 1);
    this.el.btnNext.onclick = () => this.goToPly(this.currentPly + 1);
    this.el.btnLast.onclick = () => this.goToPly(this.moves.length);
    this.el.btnPlay.onclick = () => this.toggleAutoPlay();
    this.el.btnNextKey.onclick = () => this.goToNextKeyMove();
    this.el.btnPrevKey.onclick = () => this.goToPrevKeyMove();

    this.el.selectDepth.onchange = (e) => {
      this.depth = parseInt(e.target.value, 10) || 15;
      this.store.updatePrefs({ depth: this.depth });
      if (!this.isAnalyzingGame) this.analyzeCurrentPosition(true);
    };

    this.el.selectMultiPV.onchange = (e) => {
      this.multiPV = parseInt(e.target.value, 10) || 3;
      this.store.updatePrefs({ multiPV: this.multiPV });
      if (!this.isAnalyzingGame) this.analyzeCurrentPosition(true);
    };

    this.el.btnAnalyzeGame.onclick = () => this.analyzeFullGame();
    this.el.btnCancelAnalysis.onclick = () => this.cancelFullAnalysis();
    this.el.btnRestoreGame.onclick = () => this.restoreSavedGame();

    // Modal tabs
    document.querySelectorAll('.modal-tab').forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll('.modal-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
        tab.classList.add('active');
        document.getElementById(`tab-${tab.dataset.tab}`)?.classList.remove('hidden');
      };
    });

    // Sample games
    document.querySelectorAll('[data-sample]').forEach((btn) => {
      btn.onclick = () => {
        const sample = SAMPLE_GAMES[btn.dataset.sample];
        if (!sample) return;
        this.loadFromText(sample.pgn);
        this.closeModal();
      };
    });

    this.el.btnLoadPgn.onclick = () => {
      const text = this.el.pgnInput.value.trim();
      if (!text) {
        this._showPgnError('Introduce un PGN, lista de jugadas o FEN.');
        return;
      }
      const ok = this.loadFromText(text);
      if (ok) this.closeModal();
    };

    // Lichess game by ID/URL
    this.el.btnFetchLichessGame.onclick = () => this.fetchLichessGame();
    this.el.btnFetchLichessUser.onclick = () => this.fetchLichessUser();
    this.el.btnFetchChesscom.onclick = () => this.fetchChesscomUser();

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.goToPly(this.currentPly - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.goToPly(this.currentPly + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.goToPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        this.goToPly(this.moves.length);
      } else if (e.key === 'f' || e.key === 'F') {
        this.board.toggleFlip();
        this._renderPlayerBars();
        this._renderEvalBar(this.evals[this.currentPly]);
      } else if (e.key === ' ') {
        e.preventDefault();
        this.toggleAutoPlay();
      } else if ((e.key === 'n' || e.key === 'N') && this.appMode === 'analyzer') {
        this.goToNextKeyMove();
      } else if ((e.key === 'p' || e.key === 'P') && this.appMode === 'analyzer') {
        this.goToPrevKeyMove();
      }
    });
  }

  openModal() {
    this.el.pgnError.classList.add('hidden');
    if (this.el.chesscomUserInput && !this.el.chesscomUserInput.value.trim()) {
      this.el.chesscomUserInput.value = this.store.state.prefs?.username || 'Ropaigoo';
    }
    this.el.modal.classList.remove('hidden');
  }

  closeModal() {
    this.el.modal.classList.add('hidden');
  }

  _showPgnError(msg) {
    this.el.pgnError.textContent = msg;
    this.el.pgnError.classList.remove('hidden');
  }

  loadEmptyGame() {
    this.engine.newGame();
    this._lastEvalLine = null;
    this.startFen = START_FEN;
    this.moves = [];
    this.fens = [START_FEN];
    this.currentPly = 0;
    this.evals = [null];
    this.classifications = [null];
    this.players = { white: 'Blancas', whiteElo: '', black: 'Negras', blackElo: '', result: '*' };
    this.opening = { name: '', bookPlies: 0 };
    this.savedGame = null;
    this.el.exploreBanner?.classList.add('hidden');
    this._persistLastGame();
    this.renderAll();
    this.analyzeCurrentPosition(true);
  }

  /**
   * Parse PGN, bare move list (English or Spanish algebraic), or FEN string.
   */
  loadFromText(rawText, { skipPersist = false } = {}) {
    if (this.appMode !== 'analyzer') this.setAppMode('analyzer');
    this.stopAutoPlay();
    this.engine.newGame();
    this._lastEvalLine = null;
    this.cancelFullAnalysis();
    const text = rawText.trim();

    // 1. Check if it's a bare FEN
    if (text.split('/').length === 8 && !text.includes('1.')) {
      try {
        const test = new Chess(text);
        this.startFen = test.fen();
        this.moves = [];
        this.fens = [this.startFen];
        this.currentPly = 0;
        this.evals = [null];
        this.classifications = [null];
        this.players = { white: 'Blancas', whiteElo: '', black: 'Negras', blackElo: '', result: '*' };
        this.opening = { name: 'Posición personalizada (FEN)', bookPlies: 0 };
        this.renderAll();
        this.analyzeCurrentPosition(true);
        return true;
      } catch {
        // Not a valid FEN, continue to PGN parsing
      }
    }

    // 2. Try standard PGN with chess.js
    let parsedChess = this._tryParsePgn(text);

    // 3. Fallback: convert Spanish piece letters (R, D, T, A, C) -> (K, Q, R, B, N)
    if (!parsedChess) {
      const converted = this._spanishToEnglishSan(text);
      parsedChess = this._tryParsePgn(converted);
    }

    if (!parsedChess) {
      this._showPgnError(
        'No se pudieron interpretar las jugadas. Verifica el formato PGN (ej. "1. e4 e5 2. Nf3 Nc6" o en español "1. e4 e5 2. Cf3 Cc6").'
      );
      return false;
    }

    const headers = parsedChess.header();
    const startFen = headers.FEN || START_FEN;
    const verboseMoves = parsedChess.history({ verbose: true });

    // Rebuild FEN array cleanly
    const replay = new Chess(startFen);
    const fens = [replay.fen()];
    const moves = [];
    for (const m of verboseMoves) {
      const res = replay.move(m);
      if (!res) break;
      moves.push({ ...res, uci: res.from + res.to + (res.promotion || '') });
      fens.push(replay.fen());
    }

    this.startFen = startFen;
    this.moves = moves;
    this.fens = fens;
    this.currentPly = moves.length; // Jump to end or start? Let's show start or end: jump to 0 if long, or end? Actually jump to 0 makes reviewing easy, or end shows final position. Let's jump to 0 when loading a full game so user sees start, OR let's jump to ply 1 if moves exist, actually ply 0 with immediate prompt to analyze! Let's jump to last move? Actually users love seeing the final board OR move 0. Let's jump to moves.length if <= 6, else 0. Better yet: jump to moves.length? No, in Chess.com/Lichess review you start at move 0 or final position. Let's go to moves.length so they immediately see their pasted game on the board!
    this.currentPly = moves.length;
    this.evals = new Array(fens.length).fill(null);
    this.classifications = new Array(fens.length).fill(null);
    this.players = {
      white: headers.White || 'Blancas',
      whiteElo: headers.WhiteElo || '',
      black: headers.Black || 'Negras',
      blackElo: headers.BlackElo || '',
      result: headers.Result || '*',
    };
    this.opening =
      startFen === START_FEN
        ? detectOpening(moves.map((m) => m.uci))
        : { name: headers.Opening || 'Posición personalizada', bookPlies: 0 };
    this.savedGame = null;
    this.el.exploreBanner?.classList.add('hidden');

    if (!skipPersist) this._persistLastGame();
    this.renderAll();
    this.analyzeCurrentPosition(true);
    return true;
  }

  _tryParsePgn(text) {
    try {
      const c = new Chess();
      c.loadPgn(text, { strict: false });
      if (c.history().length > 0) return c;
    } catch {
      // Fallback: token-by-token lenient move parser
    }
    try {
      const cleaned = text
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\$\d+/g, ' ')
        .replace(/\d+\.(\.\.)?/g, ' ')
        .replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ')
        .trim();
      const tokens = cleaned.split(/\s+/).filter(Boolean);
      if (tokens.length === 0) return null;
      const c = new Chess();
      for (const tok of tokens) {
        const mv = c.move(tok);
        if (!mv) return null;
      }
      return c;
    } catch {
      return null;
    }
  }

  _spanishToEnglishSan(text) {
    // Replace Spanish piece initials at start of SAN tokens (preserve headers)
    return text
      .split('\n')
      .map((line) => {
        if (line.trim().startsWith('[')) return line;
        return line.replace(/(^|[\s.])([RDTAC])(?=[a-h1-8x])/g, (_, pre, piece) => {
          const map = { R: 'K', D: 'Q', T: 'R', A: 'B', C: 'N' };
          return pre + (map[piece] || piece);
        });
      })
      .join('\n');
  }

  handleBoardMove({ from, to, promotion, viaDrag = false }) {
    if (this.seqAnim) this.stopSequenceAnimation(true);
    this._stopKeyJump();
    if (this.globalBot.enabled && this.globalBot.thinking) return;
    this.stopAutoPlay();
    this.cancelFullAnalysis();
    if (this._navTimer) {
      clearTimeout(this._navTimer);
      this._navTimer = null;
    }

    const chess = new Chess(this.fens[this.currentPly]);
    const moveObj = chess.move({ from, to, promotion });
    if (!moveObj) return;

    const uciPlayed = moveObj.from + moveObj.to + (moveObj.promotion || '');

    // If user played the exact next move already in the loaded game, just step forward!
    if (this.currentPly < this.moves.length && this.moves[this.currentPly].uci === uciPlayed) {
      this.goToPly(this.currentPly + 1, { animate: !viaDrag });
      return;
    }

    // If branching off an existing game (playing an alternative move mid-game), snapshot original game so user can return anytime
    if (this.currentPly < this.moves.length && !this.savedGame) {
      this.savedGame = {
        startFen: this.startFen,
        moves: [...this.moves],
        fens: [...this.fens],
        evals: [...this.evals],
        classifications: [...this.classifications],
        players: { ...this.players },
        opening: { ...this.opening },
        returnPly: this.currentPly,
      };
      this.el.exploreBanner?.classList.remove('hidden');
    }

    if (this.currentPly < this.moves.length) {
      this.moves = this.moves.slice(0, this.currentPly);
      this.fens = this.fens.slice(0, this.currentPly + 1);
      this.evals = this.evals.slice(0, this.currentPly + 1);
      this.classifications = this.classifications.slice(0, this.currentPly + 1);
    }

    const enriched = { ...moveObj, uci: uciPlayed };
    this.moves.push(enriched);
    this.fens.push(chess.fen());
    this.evals.push(null);
    this.classifications.push(null);
    this.currentPly = this.moves.length;

    if (this.startFen === START_FEN) {
      this.opening = detectOpening(this.moves.map((m) => m.uci));
    }

    sounds.playMove(enriched);
    this._persistLastGame();
    if (this.globalBot.enabled) {
      this.renderAll({ animateMove: !viaDrag });
      this._evaluateUserMoveVsBotAndReply(this.currentPly);
    } else {
      this.liveAnalyzingPly = this.currentPly;
      this.renderAll({ animateMove: !viaDrag });
      this.analyzeCurrentPosition(true, { ensurePrevEval: true });
    }
  }

  async _evaluateUserMoveVsBotAndReply(userPly) {
    // Only evaluate & comment on the USER's move (never the Bot's moves!)
    if (this.globalBot.commentMyMoves && this.engine.ready && userPly > 0) {
      const fenBefore = this.fens[userPly - 1];
      const fenAfter = this.fens[userPly];
      this.globalBot.thinking = true;
      try {
        if (!this.evals[userPly - 1]) {
          const prevRes = await this.engine.analyzePosition(fenBefore, { depth: 10, multiPV: 2 });
          if (prevRes.cancelled || this.fens[userPly] !== fenAfter) return;
          this.evals[userPly - 1] = prevRes;
        }
        const cAfter = new Chess(fenAfter);
        const afterRes = cAfter.isGameOver()
          ? this._terminalEval(cAfter, fenAfter)
          : await this.engine.analyzePosition(fenAfter, { depth: 10, multiPV: 1 });
        if (afterRes.cancelled || this.fens[userPly] !== fenAfter) return;
        this.evals[userPly] = afterRes;
        this._classifyLivePly(userPly, fenAfter, afterRes);
        this.globalBot.lastUserCommentPly = userPly;
        this.renderAll();
      } finally {
        this.globalBot.thinking = false;
      }
    }
    this._maybePlayGlobalBotMove();
  }

  restoreSavedGame() {
    if (!this.savedGame) return;
    this.stopAutoPlay();
    this.cancelFullAnalysis();
    const g = this.savedGame;
    this.startFen = g.startFen;
    this.moves = g.moves;
    this.fens = g.fens;
    this.evals = g.evals;
    this.classifications = g.classifications;
    this.players = g.players;
    this.opening = g.opening;
    this.currentPly = g.returnPly;
    this.savedGame = null;
    this.liveAnalyzingPly = null;
    this.el.exploreBanner?.classList.add('hidden');
    this.renderAll();
    this.analyzeCurrentPosition(false);
  }

  goToPly(ply, { animate = true } = {}) {
    if (this.seqAnim) this.stopSequenceAnimation(false);
    this._stopKeyJump();
    this.lineComparison = null;
    const prevPly = this.currentPly;
    const target = Math.max(0, Math.min(this.moves.length, ply));
    if (target === this.currentPly) return;
    this.currentPly = target;
    this.hoveredLineIdx = null;
    const isForwardOne = animate && target === prevPly + 1;
    const isBackwardOne = animate && target === prevPly - 1;
    const reverseMove = isBackwardOne ? this.moves[prevPly - 1] : null;
    if (target > 0) {
      sounds.playMove(this.moves[target - 1]);
    } else if (reverseMove) {
      sounds.playMove(reverseMove);
    }
    this.renderAll({
      animateMove: isForwardOne,
      reverseMove,
      animateDuration: 205,
      triggerVfx: true,
    });
    if (!this.isAnalyzingGame) {
      if (this._navTimer) clearTimeout(this._navTimer);
      this._navTimer = setTimeout(() => {
        this._navTimer = null;
        this.analyzeCurrentPosition(false);
      }, 170);
    }
  }

  toggleAutoPlay() {
    if (this.autoPlayTimer) {
      this.stopAutoPlay();
      return;
    }
    if (this.currentPly >= this.moves.length) {
      this.currentPly = 0;
      this.renderAll();
    }
    this.el.btnPlay.textContent = '⏸';
    this.autoPlayTimer = setInterval(() => {
      if (this.currentPly >= this.moves.length) {
        this.stopAutoPlay();
        return;
      }
      this.goToPly(this.currentPly + 1);
    }, 1250);
  }

  stopAutoPlay() {
    if (this.autoPlayTimer) {
      clearInterval(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
    if (this.el?.btnPlay) this.el.btnPlay.textContent = '▶';
  }

  async analyzeCurrentPosition(force = false, { ensurePrevEval = false } = {}) {
    if (!this.engine.ready || this.isAnalyzingGame) return;
    const ply = this.currentPly;
    const fen = this.fens[ply];
    const existing = this.evals[ply];

    const isAlreadySolved =
      existing &&
      (existing.isTerminal ||
        existing.lines?.[0]?.mateWhite != null ||
        (existing.depth >= this.depth && existing.lines.length >= 1));
    if (!force && isAlreadySolved) {
      this._renderEvalBar(existing);
      this._renderPvLines(existing, fen);
      this._renderBoardArrows();
      return;
    }

    this.liveAnalyzingPly = ply;
    this.el.enginePill.dataset.state = 'thinking';
    this.el.engineText.textContent = `Stockfish 19 pensando...`;

    try {
      // If user just played a move and the previous position wasn't evaluated yet, evaluate it first so we can classify this move accurately!
      if (ensurePrevEval && ply > 0 && !this.evals[ply - 1]) {
        const prevFen = this.fens[ply - 1];
        const prevRes = await this.engine.analyzePosition(prevFen, {
          depth: Math.min(this.depth, 12),
          multiPV: Math.max(2, this.multiPV),
        });
        if (prevRes.cancelled || this.currentPly !== ply || this.fens[ply] !== fen) return;
        this.evals[ply - 1] = prevRes;
      }

      // Check if game is over at this FEN
      const c = new Chess(fen);
      if (c.isGameOver()) {
        const terminal = this._terminalEval(c, fen);
        this.evals[ply] = terminal;
        this._classifyLivePly(ply, fen, terminal);
        this.liveAnalyzingPly = null;
        if (this.currentPly === ply) this.renderAll();
        return;
      }

      const result = await this.engine.analyzePosition(fen, {
        depth: this.depth,
        multiPV: this.multiPV,
        onUpdate: (partial) => {
          if (this.currentPly !== ply || this.isAnalyzingGame) return;
          if (!partial?.lines?.[0]) return;
          const prev = this.evals[ply];
          // Never overwrite a deeper existing eval with a shallow depth-1..5 partial (prevents 0.0 flicker!)
          if (prev && prev.fen === fen && prev.depth > partial.depth && partial.lines[0].mateWhite == null) {
            return;
          }
          // Skip noisy depth 1-3 cp jitter if we have no mate yet (prevents jumpy eval bar on mobile)
          if (partial.depth < 4 && partial.lines[0].mateWhite == null && this._lastEvalLine) {
            return;
          }
          this.evals[ply] = partial;
          this._renderEvalBar(partial);
          this._renderPvLines(partial, fen);
          this._renderBoardArrows();
          this.el.engineMeta.textContent = `Prof. ${partial.depth} · ${(partial.nodes / 1000).toFixed(0)}k nodos`;

          // Live preview classification once Stockfish reaches depth >= 10 so feedback feels instant!
          if (partial.depth >= 10 && ply > 0 && this.evals[ply - 1]) {
            this._classifyLivePly(ply, fen, partial);
            this._renderCoachCard();
            this._renderMoveList();
            this._renderGameSummary();
            this._renderPlayerBars();
            this.graph.update({
              evals: this.evals,
              classifications: this.classifications,
              moves: this.moves,
              currentPly: this.currentPly,
            });
          }
        },
      });

      if (!result.cancelled && this.fens[ply] === fen) {
        this.evals[ply] = result;
        this._classifyLivePly(ply, fen, result);
        this.liveAnalyzingPly = null;
        if (this.currentPly === ply) {
          this.renderAll();
        }
      }
    } finally {
      if (this.liveAnalyzingPly === ply) this.liveAnalyzingPly = null;
      if (!this.isAnalyzingGame) {
        this.el.enginePill.dataset.state = 'ready';
        this.el.engineText.textContent = `${this.engine.engineName} listo`;
      }
    }
  }

  _classifyLivePly(ply, fen, evalResult) {
    if (ply <= 0 || !this.evals[ply - 1] || !this.moves[ply - 1]) return;
    // While playing vs Bot, NEVER classify or badge the Bot's own moves — only the user's moves!
    if (this.globalBot.enabled && this.moves[ply - 1].color === this._getBotColor()) return;
    this.classifications[ply] = {
      ...classifyMove({
        moveObj: this.moves[ply - 1],
        prevMoveObj: ply > 1 ? this.moves[ply - 2] : null,
        fenBefore: this.fens[ply - 1],
        fenAfter: fen,
        evalBefore: this.evals[ply - 1],
        evalAfter: evalResult,
        ply,
        bookPlies: this.opening.bookPlies,
      }),
      color: this.moves[ply - 1].color,
    };
  }

  _terminalEval(chessInstance, fen) {
    let cpWhite = 0;
    let mateWhite = null;
    if (chessInstance.isCheckmate()) {
      // Side to move is checkmated
      const winnerIsWhite = chessInstance.turn() === 'b';
      mateWhite = winnerIsWhite ? 0 : -0;
      cpWhite = winnerIsWhite ? 10000 : -10000;
    }
    return {
      fen,
      depth: this.depth,
      nodes: 0,
      lines: [{ multipv: 1, scoreType: mateWhite !== null ? 'mate' : 'cp', cpWhite, mateWhite, pv: [] }],
      bestMove: null,
      isTerminal: true,
    };
  }

  async analyzeFullGame() {
    if (!this.engine.ready) return;
    if (this.moves.length === 0) {
      this.analyzeCurrentPosition(true);
      return;
    }
    if (this.isAnalyzingGame) return;

    this.stopAutoPlay();
    this.isAnalyzingGame = true;
    this.cancelBatch = false;

    this.el.btnAnalyzeGame.classList.add('hidden');
    this.el.analysisProgressWrap.classList.remove('hidden');
    this.el.enginePill.dataset.state = 'thinking';
    this.el.engineText.textContent = 'Analizando partida completa...';

    const total = this.fens.length;
    const batchDepth = this.depth;

    try {
      for (let i = 0; i < total; i++) {
        if (this.cancelBatch) break;

        const pct = Math.round(((i + 1) / total) * 100);
        this.el.analysisProgressFill.style.width = `${pct}%`;
        this.el.analysisProgressText.textContent = `Analizando posición ${i + 1} / ${total} (prof. ${batchDepth})...`;

        const fen = this.fens[i];
        const c = new Chess(fen);
        let result;
        if (c.isGameOver()) {
          result = this._terminalEval(c, fen);
        } else {
          // Use MultiPV=2 during full-game scan for speed + "Great move" gap detection (or user's multiPV)
          result = await this.engine.analyzePosition(fen, {
            depth: batchDepth,
            multiPV: Math.max(2, this.multiPV),
          });
          if (result.cancelled || this.cancelBatch) break;
        }

        this.evals[i] = result;

        if (i > 0 && this.evals[i - 1]) {
          this.classifications[i] = {
            ...classifyMove({
              moveObj: this.moves[i - 1],
              prevMoveObj: i > 1 ? this.moves[i - 2] : null,
              fenBefore: this.fens[i - 1],
              fenAfter: fen,
              evalBefore: this.evals[i - 1],
              evalAfter: result,
              ply: i,
              bookPlies: this.opening.bookPlies,
            }),
            color: this.moves[i - 1].color,
          };
        }

        // Live refresh graph, summary, and move list as we go
        this.graph.update({
          evals: this.evals,
          classifications: this.classifications,
          moves: this.moves,
          currentPly: this.currentPly,
        });
        this._renderMoveList();
        this._renderGameSummary();
        this._renderKeyMoveBar();
        this._renderPlayerBars();
        if (i === this.currentPly) {
          this._renderEvalBar(result);
          this._renderPvLines(result, fen);
          this._renderCoachCard();
          this._renderBoardArrows();
        }
      }
    } finally {
      const completedCleanly = !this.cancelBatch;
      this.isAnalyzingGame = false;
      this.el.btnAnalyzeGame.classList.remove('hidden');
      this.el.analysisProgressWrap.classList.add('hidden');
      this.el.enginePill.dataset.state = 'ready';
      this.el.engineText.textContent = `${this.engine.engineName} listo`;
      if (completedCleanly && this.moves.length >= 2) {
        const analyzed = this.classifications.filter(Boolean);
        if (analyzed.length > 0) {
          const sum = summarizeGame(analyzed);
          this.store.recordAnalyzedGame({
            white: this.players.white,
            black: this.players.black,
            result: this.players.result,
            opening: this.opening.name,
            whiteAccuracy: sum.whiteAccuracy,
            blackAccuracy: sum.blackAccuracy,
            whiteCounts: sum.whiteCounts,
            blackCounts: sum.blackCounts,
            movesCount: this.moves.length,
            pgn: this._buildCurrentPgn(),
          });
        }
      }
      this.renderAll();
    }
  }

  cancelFullAnalysis() {
    if (this.isAnalyzingGame) {
      this.cancelBatch = true;
      this.engine.stop();
    }
  }

  renderAll({
    animateMove = false,
    reverseMove = null,
    animateDuration = 180,
    triggerVfx = false,
    fastStep = false,
  } = {}) {
    const fen = this.fens[this.currentPly];
    const chess = new Chess(fen);
    // Instantly recognize checkmate/stalemate on the board in 0ms (never show 0.0 on a mate!)
    if (chess.isGameOver() && !this.evals[this.currentPly]) {
      this.evals[this.currentPly] = this._terminalEval(chess, fen);
    }
    const lastMove = this.currentPly > 0 ? this.moves[this.currentPly - 1] : null;
    const cls = this.currentPly > 0 ? this.classifications[this.currentPly] : null;

    // Fast intermediate step during smooth multi-move glide: skip heavy Coach/PV/Visual rebuilds for locked 60fps!
    if (fastStep) {
      this._visualAnnotations = null;
      this.board.setState(chess, {
        lastMove,
        badge: null,
        arrows: [],
        highlights: [],
        animate: animateMove,
        reverseMove,
        animateDuration,
      });
      this._renderEvalBar(this.evals[this.currentPly]);
      this._renderMoveList();
      this._renderKeyMoveBar();
      this.graph.update({
        evals: this.evals,
        classifications: this.classifications,
        currentPly: this.currentPly,
      });
      return;
    }

    const badge =
      lastMove && cls
        ? {
            square: lastMove.to,
            id: cls.classification,
            symbol: cls.meta.symbol,
            color: cls.meta.color,
            label: cls.meta.label,
          }
        : null;

    let highlights = [];
    if (this.visualMode && lastMove && cls && !this.seqAnim) {
      this._visualAnnotations = computeVisualAnnotations({
        fenBefore: this.fens[this.currentPly - 1],
        fenAfter: fen,
        moveObj: lastMove,
        cls,
      });
      highlights = this._visualAnnotations.highlights;
    } else {
      this._visualAnnotations = null;
    }

    this.board.setState(chess, {
      lastMove,
      badge,
      highlights,
      animate: animateMove,
      reverseMove,
      animateDuration,
    });
    this._renderBoardArrows();

    if (triggerVfx && this.visualMode && lastMove && cls && !this.seqAnim) {
      const cid = cls.classification;
      if (cid === 'brilliant' || cid === 'great' || cid === 'tricky' || cid === 'blunder' || cid === 'miss') {
        this.board.playMoveEffect(lastMove.to, cid);
        if (cid === 'brilliant') sounds.playBrilliant();
        else if (cid === 'great') sounds.playGreat();
        else if (cid === 'tricky') sounds.playTricky();
        else if (cid === 'blunder') sounds.playBlunder();
      }
    }

    this._renderEvalBar(this.evals[this.currentPly]);
    this._renderPlayerBars();
    this._renderOpening();
    this._renderCoachCard();
    this._renderPvLines(this.evals[this.currentPly], fen);
    this._renderMoveList();
    this._renderGameSummary();
    this._renderKeyMoveBar();
    this.graph.update({
      evals: this.evals,
      classifications: this.classifications,
      currentPly: this.currentPly,
    });
  }

  _renderBoardArrows() {
    if (!this._areEngineArrowsVisible()) {
      this.board.setArrows([]);
      return;
    }

    const arrows = [];
    const curEval = this.evals[this.currentPly];
    const cls = this.currentPly > 0 ? this.classifications[this.currentPly] : null;

    // If hovered over a specific PV line, highlight only that arrow prominently
    if (this.hoveredLineIdx !== null && curEval?.lines?.[this.hoveredLineIdx]) {
      const uci = curEval.lines[this.hoveredLineIdx].pv?.[0];
      if (uci && uci.length >= 4) {
        arrows.push({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          color: ARROW_COLORS[this.hoveredLineIdx] || '#22c55e',
          opacity: 0.92,
          width: 18,
        });
        this.board.setArrows(arrows);
        return;
      }
    }

    // In Visual Analysis mode, show Chess.com semantic arrows (better move / refutation / threat / sacrifice)
    if (this.visualMode && this._visualAnnotations?.arrows?.length > 0) {
      this.board.setArrows(this._visualAnnotations.arrows);
      return;
    }

    // Show top Multi-PV arrows for current position
    if (curEval?.lines?.length) {
      curEval.lines.slice(0, this.multiPV).forEach((line, idx) => {
        const uci = line.pv?.[0];
        if (!uci || uci.length < 4) return;
        arrows.push({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          color: ARROW_COLORS[idx] || '#94a3b8',
          opacity: idx === 0 ? 0.85 : idx === 1 ? 0.55 : 0.4,
          width: idx === 0 ? 16 : 12,
        });
      });
    }

    // Note: if the played move was an error/blunder, we show a subtle note in coach card with a button to preview the best move from the previous ply
    void cls;
    this.board.setArrows(arrows);
  }

  _renderEvalBar(evalResult) {
    const curFen = this.fens[this.currentPly];
    const valid = evalResult && (!evalResult.fen || evalResult.fen === curFen) ? evalResult : null;
    let line = valid?.lines?.[0] || null;

    if (line) {
      this._lastEvalLine = line;
    } else if (this.currentPly === 0 && this.startFen === START_FEN) {
      this._lastEvalLine = null;
    } else if (this._lastEvalLine) {
      // Preserve last valid eval smoothly while Stockfish thinks on mobile (never slam to 0.0!)
      line = this._lastEvalLine;
    }

    const cp = line?.cpWhite ?? 0;
    const winWhite = cpToWinProb(cp); // 0..100
    const scoreText = line ? formatEval(line) : '0.0';

    // When not flipped, white is at bottom (height = winWhite%)
    // When flipped, white is at top (so bottom fill is black = 100 - winWhite%)
    const bottomPct = this.board.flipped ? 100 - winWhite : winWhite;
    this.el.evalBarWhite.style.height = `${Math.max(3, Math.min(97, bottomPct))}%`;
    this.el.evalBarWhite.classList.toggle('flipped-fill', this.board.flipped);

    const whiteAhead = cp >= 0;
    if (!this.board.flipped) {
      this.el.evalScoreBottom.textContent = whiteAhead ? scoreText : '';
      this.el.evalScoreTop.textContent = !whiteAhead ? scoreText : '';
    } else {
      this.el.evalScoreTop.textContent = whiteAhead ? scoreText : '';
      this.el.evalScoreBottom.textContent = !whiteAhead ? scoreText : '';
    }
  }

  _renderPlayerBars() {
    const summary = summarizeGame(this.classifications.filter(Boolean));
    const fen = this.fens[this.currentPly];
    const mat = this._materialDiff(fen);
    const sideToMove = (fen.split(' ')[1] || 'w');

    const whiteLabel = this.players.white + (this.players.whiteElo ? ` (${this.players.whiteElo})` : '');
    const blackLabel = this.players.black + (this.players.blackElo ? ` (${this.players.blackElo})` : '');
    const wAcc = summary.whiteAccuracy !== null ? `${summary.whiteAccuracy.toFixed(1)}%` : '';
    const bAcc = summary.blackAccuracy !== null ? `${summary.blackAccuracy.toFixed(1)}%` : '';
    const wMat = mat > 0 ? `+${mat}` : '';
    const bMat = mat < 0 ? `+${Math.abs(mat)}` : '';
    const wTurnCls = sideToMove === 'w' ? ' turn-active' : '';
    const bTurnCls = sideToMove === 'b' ? ' turn-active' : '';

    if (!this.board.flipped) {
      this.el.topPlayerName.textContent = blackLabel;
      this.el.topPlayerAvatar.textContent = '♚';
      this.el.topPlayerAvatar.className = `player-avatar dark${bTurnCls}`;
      this.el.topPlayerAcc.textContent = bAcc;
      this.el.topPlayerAcc.className = `acc-pill dark${bAcc ? '' : ' hidden'}`;
      this.el.topPlayerMat.textContent = bMat;

      this.el.bottomPlayerName.textContent = whiteLabel;
      this.el.bottomPlayerAvatar.textContent = '♔';
      this.el.bottomPlayerAvatar.className = `player-avatar light${wTurnCls}`;
      this.el.bottomPlayerAcc.textContent = wAcc;
      this.el.bottomPlayerAcc.className = `acc-pill light${wAcc ? '' : ' hidden'}`;
      this.el.bottomPlayerMat.textContent = wMat;
    } else {
      this.el.topPlayerName.textContent = whiteLabel;
      this.el.topPlayerAvatar.textContent = '♔';
      this.el.topPlayerAvatar.className = `player-avatar light${wTurnCls}`;
      this.el.topPlayerAcc.textContent = wAcc;
      this.el.topPlayerAcc.className = `acc-pill light${wAcc ? '' : ' hidden'}`;
      this.el.topPlayerMat.textContent = wMat;

      this.el.bottomPlayerName.textContent = blackLabel;
      this.el.bottomPlayerAvatar.textContent = '♚';
      this.el.bottomPlayerAvatar.className = `player-avatar dark${bTurnCls}`;
      this.el.bottomPlayerAcc.textContent = bAcc;
      this.el.bottomPlayerAcc.className = `acc-pill dark${bAcc ? '' : ' hidden'}`;
      this.el.bottomPlayerMat.textContent = bMat;
    }
  }

  _materialDiff(fen) {
    const vals = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    let diff = 0;
    for (const ch of fen.split(' ')[0]) {
      const l = ch.toLowerCase();
      if (vals[l]) diff += ch === l ? -vals[l] : vals[l];
    }
    return diff;
  }

  _renderOpening() {
    if (this.opening.name) {
      this.el.openingTag.textContent = this.opening.name;
      this.el.openingTag.classList.remove('hidden');
    } else {
      this.el.openingTag.classList.add('hidden');
    }
  }

  _renderCoachCard() {
    // Always prioritize the interactive Sequence Player when animating any line (even at ply 0 or unanalyzed moves!)
    if (this.seqAnim) {
      const a = this.seqAnim;
      const pillsHtml = a.frames
        .slice(1)
        .map(
          (fr, idx) =>
            `<button class="seq-move-pill ${a.step === idx + 1 ? 'active' : ''}" data-seq-step="${idx + 1}">${fr.move.san}</button>`
        )
        .join('');

      this.el.coachCard.innerHTML = `
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            <span class="coach-title">${a.title}</span>
          </div>
          <div class="seq-moves-row">${pillsHtml}</div>
          <div class="seq-controls">
            <button id="btn-seq-prev" class="seq-btn" title="Paso anterior">&lt;</button>
            <button id="btn-seq-toggle" class="seq-btn" title="Pausar / Reanudar">${a.playing ? '⏸' : '▶'}</button>
            <button id="btn-seq-next" class="seq-btn" title="Paso siguiente">&gt;</button>
            <button id="btn-seq-back" class="btn-show-best seq-back-btn">↩ Volver</button>
          </div>
        </div>
      `;

      this.el.coachCard.querySelectorAll('[data-seq-step]').forEach((btn) => {
        btn.onclick = () => this._stepSequenceTo(parseInt(btn.dataset.seqStep, 10), false);
      });
      document.getElementById('btn-seq-prev').onclick = () => this._stepSequenceTo(a.step - 1, false);
      document.getElementById('btn-seq-next').onclick = () => this._stepSequenceTo(a.step + 1, false);
      document.getElementById('btn-seq-toggle').onclick = () => this._toggleSequencePlay();
      document.getElementById('btn-seq-back').onclick = () => this.stopSequenceAnimation(true);
      return;
    }

    if (this.currentPly === 0) {
      this.el.coachCard.innerHTML = `
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            <span class="coach-title">Entrenador Stockfish 19</span>
          </div>
          <p class="coach-text">
            Importa una partida o mueve las piezas en el tablero. Pulsa <strong>Analizar partida completa</strong> para revisar cada jugada.
          </p>
        </div>
      `;
      return;
    }

    if (this.globalBot.enabled && !this.globalBot.commentMyMoves) {
      this.el.coachCard.innerHTML = `
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            <span class="coach-title">🤖 Partida contra el Bot</span>
          </div>
          <p class="coach-text">
            Comentarios en vivo desactivados. Activa <strong>Comentarios tras mis jugadas</strong> en el menú 🤖 Bot si quieres feedback después de cada jugada tuya.
          </p>
        </div>
      `;
      return;
    }

    // When playing vs Bot with "Comentarios tras mis jugadas" ON, keep displaying the comment
    // for YOUR last move even right after the Bot replies (never comment on the Bot's moves!)
    let targetPly = this.currentPly;
    if (
      this.globalBot.enabled &&
      this.globalBot.commentMyMoves &&
      !this.classifications[targetPly] &&
      this.globalBot.lastUserCommentPly &&
      this.classifications[this.globalBot.lastUserCommentPly] &&
      targetPly === this.globalBot.lastUserCommentPly + 1
    ) {
      targetPly = this.globalBot.lastUserCommentPly;
    }

    const move = this.moves[targetPly - 1];
    const moveNum = Math.ceil(targetPly / 2);
    const moveLabel = `${moveNum}${move.color === 'w' ? '.' : '...'} ${move.san}`;
    const cls = this.classifications[targetPly];

    if (!cls) {
      const isThinkingHere = this.liveAnalyzingPly === this.currentPly;
      this.el.coachCard.innerHTML = `
        ${COACH_AVATAR_SVG}
        <div class="coach-bubble">
          <div class="coach-top">
            <span class="coach-title">${moveLabel}</span>
          </div>
          <p class="coach-text">
            ${
              isThinkingHere
                ? `Analizando <strong>${moveLabel}</strong> en vivo con Stockfish 19...`
                : `Pulsa <strong>Analizar partida completa</strong> para calificar esta jugada y ver su explicación.`
            }
          </p>
        </div>
      `;
      return;
    }

    const isBadMove =
      cls.classification === 'inaccuracy' ||
      cls.classification === 'mistake' ||
      cls.classification === 'miss' ||
      cls.classification === 'blunder';

    const refutationPv = cls.refutationPv?.length
      ? cls.refutationPv
      : this.evals[targetPly]?.lines?.[0]?.pv?.slice(0, 6) || [];
    const bestLinePv = cls.bestLinePv?.length
      ? cls.bestLinePv
      : this.evals[targetPly - 1]?.lines?.[0]?.pv?.slice(0, 6) || [];

    const showWhyFailsBtn = isBadMove && refutationPv.length > 0;
    const showBestBtn = isBadMove && cls.bestSan && bestLinePv.length > 0;
    const showGoodSeqBtn =
      !isBadMove &&
      (cls.classification === 'brilliant' || cls.classification === 'great' || cls.classification === 'tricky') &&
      refutationPv.length > 0;

    const legendHtml =
      this.visualMode && this._visualAnnotations?.legend?.length > 0
        ? `<div class="visual-legend">${this._visualAnnotations.legend
            .map(
              (item) =>
                `<span class="visual-legend-chip"><span class="visual-legend-dot" style="background:${item.color}"></span>${item.label}</span>`
            )
            .join('')}</div>`
        : '';

    this.el.coachCard.innerHTML = `
      ${COACH_AVATAR_SVG}
      <div class="coach-bubble">
        <div class="coach-top">
          ${getClassificationIconSvg(cls.classification, 20)}
          <span class="coach-title">${moveLabel} · ${cls.meta.label}</span>
          <span class="coach-acc">${cls.accuracy.toFixed(0)}%</span>
        </div>
        <p class="coach-text">${cls.explanation}</p>
        ${legendHtml}
        ${
          showWhyFailsBtn || showBestBtn || showGoodSeqBtn
            ? `<div class="coach-actions">
                 ${showWhyFailsBtn ? `<button id="btn-show-refutation" class="btn-show-refute">▶ Ver por qué falla</button>` : ''}
                 ${showBestBtn ? `<button id="btn-show-best-prev" class="btn-show-best">▶ Ver mejor (${cls.bestSan})</button>` : ''}
                 ${showGoodSeqBtn ? `<button id="btn-show-good-seq" class="btn-show-best">▶ Mostrar secuencia</button>` : ''}
               </div>`
            : ''
        }
      </div>
    `;

    const btnRefute = document.getElementById('btn-show-refutation');
    if (btnRefute) {
      btnRefute.onclick = () => {
        this.startSequenceAnimation({
          title: `🔍 Por qué falla ${moveLabel}`,
          startFen: this.fens[targetPly],
          pvUci: refutationPv,
          arrowColor: '#ca3431',
        });
      };
    }

    const btnBest = document.getElementById('btn-show-best-prev');
    if (btnBest) {
      btnBest.onclick = () => {
        this.startSequenceAnimation({
          title: `★ Mejor línea: ${cls.bestSan}`,
          startFen: this.fens[targetPly - 1],
          pvUci: bestLinePv,
          arrowColor: '#81b64c',
        });
      };
    }

    const btnGoodSeq = document.getElementById('btn-show-good-seq');
    if (btnGoodSeq) {
      btnGoodSeq.onclick = () => {
        this.startSequenceAnimation({
          title: `✨ Continuación tras ${moveLabel}`,
          startFen: this.fens[targetPly],
          pvUci: refutationPv,
          arrowColor: '#26c2a3',
        });
      };
    }
  }

  startSequenceAnimation({ title, startFen, pvUci, arrowColor = '#81b64c' }) {
    this.stopSequenceAnimation(false);
    this.stopAutoPlay();

    const frames = [{ fen: startFen, move: null }];
    try {
      const c = new Chess(startFen);
      for (let i = 0; i < Math.min(pvUci.length, 6); i++) {
        const uci = pvUci[i];
        if (!uci || uci.length < 4) break;
        const mv = c.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        if (!mv) break;
        frames.push({ fen: c.fen(), move: mv });
      }
    } catch {
      // ignore partial PV
    }

    if (frames.length <= 1) return;

    this.seqAnim = {
      title,
      frames,
      step: 0,
      playing: true,
      arrowColor,
      timer: null,
    };

    // Show step 0 briefly with arrow for move 1, then start stepping cleanly
    this._renderSequenceFrame();
    this._scheduleNextSeqStep();
  }

  _scheduleNextSeqStep() {
    const a = this.seqAnim;
    if (!a || !a.playing) return;
    if (a.timer) clearTimeout(a.timer);
    a.timer = setTimeout(() => {
      if (!this.seqAnim || this.seqAnim !== a || !a.playing) return;
      if (a.step < a.frames.length - 1) {
        this._stepSequenceTo(a.step + 1, true);
      } else {
        a.playing = false;
        this._renderCoachCard();
      }
    }, 1500);
  }

  _stepSequenceTo(targetStep, keepPlaying = false) {
    const a = this.seqAnim;
    if (!a) return;
    const prevStep = a.step;
    const clamped = Math.max(0, Math.min(a.frames.length - 1, targetStep));
    a.step = clamped;
    if (!keepPlaying) {
      a.playing = false;
      if (a.timer) {
        clearTimeout(a.timer);
        a.timer = null;
      }
    }
    const frame = a.frames[a.step];
    const reverseMove = clamped === prevStep - 1 ? a.frames[prevStep]?.move : null;
    if (frame?.move) sounds.playMove(frame.move);
    else if (reverseMove) sounds.playMove(reverseMove);
    this._renderSequenceFrame(clamped === prevStep + 1, reverseMove);
    if (keepPlaying && a.step < a.frames.length - 1) {
      this._scheduleNextSeqStep();
    } else if (keepPlaying) {
      a.playing = false;
      this._renderCoachCard();
    }
  }

  _toggleSequencePlay() {
    const a = this.seqAnim;
    if (!a) return;
    if (a.playing) {
      a.playing = false;
      if (a.timer) clearTimeout(a.timer);
      this._renderCoachCard();
    } else {
      if (a.step >= a.frames.length - 1) {
        a.step = 0;
        this._renderSequenceFrame(false, null);
      }
      a.playing = true;
      this._renderCoachCard();
      this._scheduleNextSeqStep();
    }
  }

  _renderSequenceFrame(animate = false, reverseMove = null) {
    const a = this.seqAnim;
    if (!a) return;
    const frame = a.frames[a.step];
    const nextFrame = a.frames[a.step + 1];
    const c = new Chess(frame.fen);
    const arrows = [];
    if (nextFrame?.move) {
      arrows.push({
        from: nextFrame.move.from,
        to: nextFrame.move.to,
        color: a.arrowColor,
        opacity: 0.88,
        width: 17,
      });
    }
    this.board.setState(c, {
      lastMove: frame.move,
      badge: null,
      arrows,
      animate,
      reverseMove,
      animateDuration: 220,
    });
    this._renderCoachCard();
  }

  stopSequenceAnimation(rerender = true) {
    if (!this.seqAnim) return;
    if (this.seqAnim.timer) clearTimeout(this.seqAnim.timer);
    this.seqAnim = null;
    if (rerender) this.renderAll();
  }

  _renderPvLines(evalResult, fen) {
    if (this.globalBot.enabled && !this.globalBot.showArrowsInBot) {
      this.el.pvLines.innerHTML = `<div class="pv-empty">🤖 Flechas y líneas ocultas mientras juegas vs Bot (actívalas en 🤖 Bot o ↗ Flechas).</div>`;
      return;
    }
    if (!evalResult || !evalResult.lines || evalResult.lines.length === 0) {
      this.el.pvLines.innerHTML = `<div class="pv-empty">Esperando evaluación de Stockfish 19...</div>`;
      return;
    }

    if (evalResult.isTerminal) {
      const c = new Chess(fen);
      const msg = c.isCheckmate() ? 'Jaque mate.' : 'Tablas.';
      this.el.pvLines.innerHTML = `<div class="pv-empty">Fin de la partida: ${msg}</div>`;
      return;
    }

    const html = evalResult.lines
      .slice(0, this.multiPV)
      .map((line, idx) => {
        const score = formatEval(line);
        const isPos = (line.cpWhite ?? 0) >= 0;
        const sanMoves = pvToSan(fen, line.pv, 7);
        const colorDot = ARROW_COLORS[idx] || '#94a3b8';
        return `
          <div class="pv-row" data-line-idx="${idx}">
            <span class="pv-dot" style="background:${colorDot}"></span>
            <span class="pv-score ${isPos ? 'pos' : 'neg'}">${score}</span>
            <span class="pv-moves">${sanMoves.join(' ')}</span>
            <button class="pv-play-btn" data-anim-idx="${idx}" title="Animar esta variante en el tablero">▶</button>
          </div>
        `;
      })
      .join('');

    const hasTwoLines = evalResult.lines.length >= 2 && evalResult.lines[0].pv?.length && evalResult.lines[1].pv?.length;
    const m1 = hasTwoLines ? pvToSan(fen, evalResult.lines[0].pv, 1)[0] || '#1' : '';
    const m2 = hasTwoLines ? pvToSan(fen, evalResult.lines[1].pv, 1)[0] || '#2' : '';

    const compareBtnHtml = hasTwoLines
      ? `<button id="btn-compare-lines" class="btn-compare-lines">⚖️ ¿Por qué ${m1} es mejor que ${m2}?</button>`
      : '';

    const compCardHtml =
      this.lineComparison && this.lineComparison.fen === fen
        ? `
          <div class="compare-card">
            <div class="compare-head">
              <span>${this.lineComparison.title}</span>
              <button id="btn-close-compare" class="compare-close">✕</button>
            </div>
            <p class="compare-text">${this.lineComparison.summary}</p>
            <div class="compare-actions">
              <button id="btn-anim-line-1" class="btn-show-best">▶ Ver #1 (${this.lineComparison.move1San})</button>
              <button id="btn-anim-line-2" class="btn-show-alt">▶ Ver #2 (${this.lineComparison.move2San})</button>
            </div>
          </div>
        `
        : '';

    this.el.pvLines.innerHTML = html + compareBtnHtml + compCardHtml;

    this.el.pvLines.querySelectorAll('.pv-row').forEach((row) => {
      const idx = parseInt(row.dataset.lineIdx, 10);
      row.onmouseenter = () => {
        this.hoveredLineIdx = idx;
        this._renderBoardArrows();
      };
      row.onmouseleave = () => {
        this.hoveredLineIdx = null;
        this._renderBoardArrows();
      };
      row.onclick = (e) => {
        if (e.target.closest('.pv-play-btn')) return;
        const uci = evalResult.lines[idx]?.pv?.[0];
        if (uci && uci.length >= 4) {
          this.handleBoardMove({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci.length > 4 ? uci[4] : undefined,
          });
        }
      };
    });

    this.el.pvLines.querySelectorAll('.pv-play-btn').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.animIdx, 10);
        const line = evalResult.lines[idx];
        if (!line?.pv?.length) return;
        const firstSan = pvToSan(fen, line.pv, 1)[0] || `#${idx + 1}`;
        this.startSequenceAnimation({
          title: `▶ Línea #${idx + 1}: ${firstSan} (${formatEval(line)})`,
          startFen: fen,
          pvUci: line.pv.slice(0, 6),
          arrowColor: ARROW_COLORS[idx] || '#81b64c',
        });
      };
    });

    const btnCompare = document.getElementById('btn-compare-lines');
    if (btnCompare && hasTwoLines) {
      btnCompare.onclick = () => {
        const comp = compareEngineLines(fen, evalResult.lines[0], evalResult.lines[1], formatEval);
        this.lineComparison = { ...comp, fen };
        this._renderPvLines(evalResult, fen);
      };
    }

    const btnCloseComp = document.getElementById('btn-close-compare');
    if (btnCloseComp) {
      btnCloseComp.onclick = () => {
        this.lineComparison = null;
        this._renderPvLines(evalResult, fen);
      };
    }

    const btnAnim1 = document.getElementById('btn-anim-line-1');
    if (btnAnim1 && hasTwoLines) {
      btnAnim1.onclick = () => {
        this.startSequenceAnimation({
          title: `★ Línea #1: ${this.lineComparison.move1San} (${this.lineComparison.eval1Str})`,
          startFen: fen,
          pvUci: evalResult.lines[0].pv.slice(0, 6),
          arrowColor: '#81b64c',
        });
      };
    }

    const btnAnim2 = document.getElementById('btn-anim-line-2');
    if (btnAnim2 && hasTwoLines) {
      btnAnim2.onclick = () => {
        this.startSequenceAnimation({
          title: `⚖️ Línea #2: ${this.lineComparison.move2San} (${this.lineComparison.eval2Str})`,
          startFen: fen,
          pvUci: evalResult.lines[1].pv.slice(0, 6),
          arrowColor: '#5c8bb0',
        });
      };
    }
  }

  _renderMoveList() {
    if (this.moves.length === 0) {
      if (this._moveListSig !== 'empty') {
        this._moveListSig = 'empty';
        this._activeMoveCell = null;
        this.el.moveList.innerHTML = `<div class="moves-empty">Sin jugadas todavía. Mueve una pieza o importa una partida.</div>`;
      }
      return;
    }

    // Build compact structural signature so stepping < / > NEVER rebuilds 80+ move buttons!
    let clsSig = '';
    for (let p = 1; p <= this.moves.length; p++) {
      const c = this.classifications[p];
      if (c) clsSig += `${p}:${c.classification[0]}`;
    }
    const sig = `${this.startFen}|${this.moves.length}|${this.moves[0]?.uci || ''}|${this.moves[this.moves.length - 1]?.uci || ''}|${clsSig}`;

    if (sig === this._moveListSig) {
      if (this._activeMoveCell) {
        this._activeMoveCell.classList.remove('active');
        this._activeMoveCell = null;
      }
      if (this.currentPly > 0) {
        const nextCell = this.el.moveList.querySelector(`.move-cell[data-ply="${this.currentPly}"]`);
        if (nextCell) {
          nextCell.classList.add('active');
          this._activeMoveCell = nextCell;
          nextCell.scrollIntoView({ block: 'nearest' });
        }
      }
      return;
    }

    this._moveListSig = sig;
    let rowsHtml = '';
    for (let i = 0; i < this.moves.length; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      const wPly = i + 1;
      const bPly = i + 2;
      const wMove = this.moves[i];
      const bMove = this.moves[i + 1];

      rowsHtml += `
        <div class="move-row">
          <span class="move-num">${moveNum}.</span>
          ${this._renderMoveCell(wMove, wPly)}
          ${bMove ? this._renderMoveCell(bMove, bPly) : '<span class="move-cell empty"></span>'}
        </div>
      `;
    }

    this.el.moveList.innerHTML = rowsHtml;

    this.el.moveList.querySelectorAll('.move-cell[data-ply]').forEach((cell) => {
      cell.onclick = () => this.goToPly(parseInt(cell.dataset.ply, 10));
    });

    const active = this.el.moveList.querySelector('.move-cell.active');
    this._activeMoveCell = active || null;
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  _renderMoveCell(move, ply) {
    const cls = this.classifications[ply];
    const active = this.currentPly === ply ? 'active' : '';
    const tag = cls
      ? `<span class="move-tag-icon" title="${cls.meta.label}">${getClassificationIconSvg(cls.classification, 16)}</span>`
      : '';
    return `
      <button class="move-cell ${active}" data-ply="${ply}">
        <span>${move.san}</span>
        ${tag}
      </button>
    `;
  }

  _renderGameSummary() {
    const analyzed = this.classifications.filter(Boolean);
    if (analyzed.length === 0) {
      this._summarySig = 'empty';
      this.el.summaryBox.classList.add('hidden');
      this.el.reviewEmptyHint?.classList.remove('hidden');
      return;
    }

    const username = this.store.state.prefs?.username || 'Ropaigoo';
    const histCount = this.store.state.gamesHistory?.length || 0;
    const sumSig = `${analyzed.length}|${analyzed[analyzed.length - 1]?.classification || ''}|${this.players.white}|${this.players.black}|${this.players.result}|${username}|${histCount}`;
    if (sumSig === this._summarySig) return;
    this._summarySig = sumSig;

    const s = summarizeGame(analyzed);
    this.el.summaryBox.classList.remove('hidden');
    this.el.reviewEmptyHint?.classList.add('hidden');

    const keys = ['brilliant', 'great', 'tricky', 'best', 'excellent', 'inaccuracy', 'mistake', 'miss', 'blunder'];
    const breakdownRows = keys
      .map((k) => {
        const meta = CLASSIFICATIONS[k];
        const wc = s.whiteCounts[k];
        const bc = s.blackCounts[k];
        return `
          <div class="stat-row">
            <span class="stat-name">${meta.label}</span>
            <span class="stat-num" style="color:${wc > 0 ? meta.color : 'var(--muted)'}">${wc}</span>
            <span class="stat-icon">${getClassificationIconSvg(k, 20)}</span>
            <span class="stat-num" style="color:${bc > 0 ? meta.color : 'var(--muted)'}">${bc}</span>
          </div>
        `;
      })
      .join('');

    const persp = getUserGamePerspective(
      {
        white: this.players.white,
        black: this.players.black,
        result: this.players.result,
        whiteAcc: s.whiteAccuracy,
        blackAcc: s.blackAccuracy,
        whiteCounts: s.whiteCounts,
        blackCounts: s.blackCounts,
      },
      username
    );

    const wIsMe = persp.userSide === 'w';
    const bIsMe = persp.userSide === 'b';
    const wLabel = this.players.white && this.players.white !== 'Blancas' ? this.players.white : 'Blancas';
    const bLabel = this.players.black && this.players.black !== 'Negras' ? this.players.black : 'Negras';

    let outcomeStripHtml = '';
    if (persp.userSide && persp.outcome !== 'unknown') {
      const lbl =
        persp.outcome === 'win'
          ? 'VICTORIA'
          : persp.outcome === 'loss'
          ? 'DERROTA'
          : 'TABLAS';
      outcomeStripHtml = `
        <div class="summary-outcome-strip">
          <div class="summary-outcome-left">
            <span class="vh-outcome-badge ${persp.outcome}">${lbl}</span>
            <span class="summary-user-name">${wIsMe ? '♔' : '♚'} ${username}</span>
          </div>
          <span style="font-size:12px;font-weight:900;color:var(--green)">${persp.userAcc != null ? persp.userAcc.toFixed(1) + '%' : ''}</span>
        </div>
      `;
    }

    this.el.summaryBox.innerHTML = `
      ${outcomeStripHtml}
      <div class="acc-row-chesscom">
        <div class="acc-box ${wIsMe ? 'acc-box-me' : ''}">
          <span class="acc-box-side" title="${wLabel}">${wLabel}${wIsMe ? '<span class="acc-me-tag">Tú</span>' : ''}</span>
          <span class="acc-box-pill white">${s.whiteAccuracy !== null ? s.whiteAccuracy.toFixed(1) : '—'}</span>
        </div>
        <div class="acc-label-center">Precisión</div>
        <div class="acc-box ${bIsMe ? 'acc-box-me' : ''}">
          <span class="acc-box-side" title="${bLabel}">${bLabel}${bIsMe ? '<span class="acc-me-tag">Tú</span>' : ''}</span>
          <span class="acc-box-pill black">${s.blackAccuracy !== null ? s.blackAccuracy.toFixed(1) : '—'}</span>
        </div>
      </div>
      <div class="stats-table">${breakdownRows}</div>
      <button id="btn-summary-open-history" class="btn-view-history-inline">
        📜 Ver historial de partidas (${histCount})
      </button>
    `;

    document.getElementById('btn-summary-open-history')?.addEventListener('click', () => {
      this.setAppMode('stats');
    });
  }

  _getKeyMovePlies() {
    const noteworthy = new Set([
      'brilliant',
      'great',
      'tricky',
      'inaccuracy',
      'mistake',
      'miss',
      'blunder',
    ]);
    const plies = [];
    for (let ply = 1; ply <= this.moves.length; ply++) {
      const cls = this.classifications[ply];
      const mv = this.moves[ply - 1];
      if (!cls) continue;
      if (noteworthy.has(cls.classification) || mv?.san?.endsWith('#')) {
        plies.push(ply);
      }
    }
    return plies;
  }

  _renderKeyMoveBar() {
    if (!this.el.keyMoveBar) return;
    const keyPlies = this._getKeyMovePlies();
    if (keyPlies.length === 0) {
      this.el.keyMoveBar.classList.add('hidden');
      return;
    }

    this.el.keyMoveBar.classList.remove('hidden');

    // Find next key ply after currentPly (or wrap to first)
    const nextPly = keyPlies.find((p) => p > this.currentPly);
    const curKeyIdx = keyPlies.indexOf(this.currentPly);

    if (nextPly !== undefined) {
      const mv = this.moves[nextPly - 1];
      const cls = this.classifications[nextPly];
      const moveNum = Math.ceil(nextPly / 2);
      const label = `${moveNum}${mv.color === 'w' ? '.' : '...'} ${mv.san}`;
      this.el.nextKeyLabel.textContent = `Siguiente: ${label} (${cls.meta.label}) →`;
    } else {
      const firstPly = keyPlies[0];
      const mv = this.moves[firstPly - 1];
      const moveNum = Math.ceil(firstPly / 2);
      const label = `${moveNum}${mv.color === 'w' ? '.' : '...'} ${mv.san}`;
      this.el.nextKeyLabel.textContent = `Volver al 1º clave (${label}) ↺`;
    }

    if (curKeyIdx >= 0) {
      this.el.keyMoveCounter.textContent = `${curKeyIdx + 1} / ${keyPlies.length}`;
    } else {
      const passed = keyPlies.filter((p) => p < this.currentPly).length;
      this.el.keyMoveCounter.textContent = `${passed} / ${keyPlies.length}`;
    }
  }

  _stopKeyJump() {
    if (this._keyJumpTimer) {
      clearTimeout(this._keyJumpTimer);
      this._keyJumpTimer = null;
    }
  }

  animateToPly(targetPly, { instantWrap = false } = {}) {
    this._stopKeyJump();
    if (this.seqAnim) this.stopSequenceAnimation(false);
    this.stopAutoPlay();
    this.lineComparison = null;

    const target = Math.max(0, Math.min(this.moves.length, targetPly));
    if (target === this.currentPly) return;

    const dist = Math.abs(target - this.currentPly);
    if (instantWrap && dist > 12) {
      this.goToPly(target, { animate: false });
      return;
    }

    // Chess.com-style accelerated curve: starts calm & readable, accelerates smoothly up to a
    // readable speed cap when far away, then eases gently into the key move!
    const goingForward = target > this.currentPly;
    const minStepMs = dist <= 5 ? 175 : dist <= 12 ? 140 : 115; // readable top speed cap
    let stepIdx = 0;

    const getStepTiming = (idx, remaining) => {
      if (dist === 1) return { glideMs: 220, nextDelayMs: 0 };
      if (remaining === 0) return { glideMs: 220, nextDelayMs: 0 };
      // Smooth acceleration from 260ms down to minStepMs
      const accelDelay = Math.max(minStepMs, 260 - idx * 20);
      // Gentle braking on the move right before the key move
      const nextDelayMs = remaining === 1 ? Math.max(accelDelay, 185) : accelDelay;
      const glideMs = Math.max(95, Math.round(nextDelayMs * 0.88));
      return { glideMs, nextDelayMs };
    };

    const tick = () => {
      if (goingForward ? this.currentPly >= target : this.currentPly <= target) {
        this._keyJumpTimer = null;
        if (!this.isAnalyzingGame) this.analyzeCurrentPosition(false);
        return;
      }

      const remaining = Math.abs(target - this.currentPly) - 1;
      const { glideMs, nextDelayMs } = getStepTiming(stepIdx, remaining);
      stepIdx += 1;

      if (goingForward) {
        this.currentPly += 1;
        const mv = this.moves[this.currentPly - 1];
        const isFinal = this.currentPly === target;
        if (mv) sounds.playMove(mv);
        this.renderAll({
          animateMove: true,
          animateDuration: glideMs,
          triggerVfx: isFinal,
          fastStep: !isFinal,
        });
      } else {
        const revMove = this.moves[this.currentPly - 1];
        this.currentPly -= 1;
        const isFinal = this.currentPly === target;
        if (this.currentPly > 0) sounds.playMove(this.moves[this.currentPly - 1]);
        else if (revMove) sounds.playMove(revMove);
        this.renderAll({
          animateMove: false,
          reverseMove: revMove,
          animateDuration: glideMs,
          triggerVfx: isFinal,
          fastStep: !isFinal,
        });
      }

      if (this.currentPly !== target) {
        this._keyJumpTimer = setTimeout(tick, nextDelayMs);
      } else {
        this._keyJumpTimer = null;
        if (!this.isAnalyzingGame) this.analyzeCurrentPosition(false);
      }
    };

    tick();
  }

  goToNextKeyMove() {
    const keyPlies = this._getKeyMovePlies();
    if (keyPlies.length === 0) return;
    const nextPly = keyPlies.find((p) => p > this.currentPly);
    if (nextPly !== undefined) {
      this.animateToPly(nextPly);
    } else {
      this.animateToPly(keyPlies[0], { instantWrap: true });
    }
  }

  goToPrevKeyMove() {
    const keyPlies = this._getKeyMovePlies();
    if (keyPlies.length === 0) return;
    let prevPly = null;
    for (let i = keyPlies.length - 1; i >= 0; i--) {
      if (keyPlies[i] < this.currentPly) {
        prevPly = keyPlies[i];
        break;
      }
    }
    if (prevPly !== null) {
      this.animateToPly(prevPly);
    } else {
      this.animateToPly(keyPlies[keyPlies.length - 1], { instantWrap: true });
    }
  }

  // --- Remote Importers (Local server.py proxy + direct CORS fallback for GitHub Pages / static hosts) ---

  async fetchLichessGame() {
    const raw = this.el.lichessGameInput.value.trim();
    if (!raw) return;
    this.el.lichessResults.innerHTML = `<div class="import-status">Cargando partida de Lichess...</div>`;
    try {
      let pgn = null;
      try {
        const resp = await fetch(`/api/lichess/game?id=${encodeURIComponent(raw)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (data?.pgn) pgn = data.pgn;
        }
      } catch {
        // Fallback to direct Lichess CORS API
      }
      if (!pgn) {
        const m = raw.match(/(?:lichess\.org\/)?([a-zA-Z0-9]{8})/);
        if (!m) {
          this.el.lichessResults.innerHTML = `<div class="import-error">ID o enlace de Lichess no válido.</div>`;
          return;
        }
        const direct = await fetch(
          `https://lichess.org/game/export/${m[1]}?evals=0&clocks=0&opening=1`,
          { headers: { Accept: 'application/x-chess-pgn' } }
        );
        if (!direct.ok) {
          this.el.lichessResults.innerHTML = `<div class="import-error">No se encontró la partida en Lichess (HTTP ${direct.status}).</div>`;
          return;
        }
        pgn = (await direct.text()).trim();
      }
      if (pgn && this.loadFromText(pgn)) {
        this.closeModal();
      }
    } catch (e) {
      this.el.lichessResults.innerHTML = `<div class="import-error">Error de red: ${e.message}</div>`;
    }
  }

  async fetchLichessUser() {
    const user = this.el.lichessUserInput.value.trim();
    if (!user) return;
    this.el.lichessResults.innerHTML = `<div class="import-status">Buscando partidas de ${user} en Lichess...</div>`;
    try {
      let games = null;
      try {
        const resp = await fetch(`/api/lichess/user?username=${encodeURIComponent(user)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data?.games)) games = data.games;
        }
      } catch {
        // Fallback to direct Lichess CORS API
      }
      if (!games) {
        const direct = await fetch(
          `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=12&pgnInJson=true&opening=true&clocks=false&evals=false`,
          { headers: { Accept: 'application/x-ndjson' } }
        );
        if (!direct.ok) {
          const msg = direct.status === 404 ? 'Usuario no encontrado en Lichess.' : `Error HTTP ${direct.status} de Lichess.`;
          this.el.lichessResults.innerHTML = `<div class="import-error">${msg}</div>`;
          return;
        }
        const text = await direct.text();
        games = text
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((line) => {
            const g = JSON.parse(line);
            const w = g.players?.white || {};
            const b = g.players?.black || {};
            const res = g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '1/2-1/2';
            return {
              id: g.id || '',
              white: w.user?.name || 'Anónimo',
              whiteElo: w.rating || '',
              black: b.user?.name || 'Anónimo',
              blackElo: b.rating || '',
              result: res,
              speed: g.speed || '',
              opening: g.opening?.name || '',
              createdAt: g.createdAt || 0,
              pgn: g.pgn || '',
            };
          });
      }
      this._renderRemoteGameList(this.el.lichessResults, games || []);
    } catch (e) {
      this.el.lichessResults.innerHTML = `<div class="import-error">Error de red: ${e.message}</div>`;
    }
  }

  async fetchChesscomUser() {
    const user = this.el.chesscomUserInput.value.trim().toLowerCase();
    if (!user) return;
    this.el.chesscomResults.innerHTML = `<div class="import-status">Buscando partidas de ${user} en Chess.com...</div>`;
    try {
      let games = null;
      try {
        const resp = await fetch(`/api/chesscom/user?username=${encodeURIComponent(user)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data?.games)) games = data.games;
        }
      } catch {
        // Fallback to direct Chess.com public CORS API
      }
      if (!games) {
        const archResp = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`);
        if (!archResp.ok) {
          const msg = archResp.status === 404 ? 'Usuario no encontrado en Chess.com.' : `Error HTTP ${archResp.status} de Chess.com.`;
          this.el.chesscomResults.innerHTML = `<div class="import-error">${msg}</div>`;
          return;
        }
        const archData = await archResp.json();
        const archives = (archData.archives || []).slice(-2).reverse();
        const collected = [];
        for (const aUrl of archives) {
          const mr = await fetch(aUrl);
          if (!mr.ok) continue;
          const mData = await mr.json();
          const monthGames = (mData.games || []).slice().reverse();
          for (const g of monthGames) {
            if (!g.pgn) continue;
            const w = g.white || {};
            const b = g.black || {};
            const result = w.result === 'win' ? '1-0' : b.result === 'win' ? '0-1' : '1/2-1/2';
            collected.push({
              id: g.url || '',
              white: w.username || 'Blancas',
              whiteElo: w.rating || '',
              black: b.username || 'Negras',
              blackElo: b.rating || '',
              result,
              speed: g.time_class || '',
              opening: '',
              createdAt: (g.end_time || 0) * 1000,
              pgn: g.pgn,
            });
            if (collected.length >= 12) break;
          }
          if (collected.length >= 12) break;
        }
        games = collected;
      }
      this._renderRemoteGameList(this.el.chesscomResults, games || []);
    } catch (e) {
      this.el.chesscomResults.innerHTML = `<div class="import-error">Error de red: ${e.message}</div>`;
    }
  }

  _renderRemoteGameList(container, games) {
    if (!games.length) {
      container.innerHTML = `<div class="import-status">No se encontraron partidas recientes.</div>`;
      return;
    }
    container.innerHTML = games
      .map(
        (g, idx) => `
        <button class="remote-game-item" data-idx="${idx}">
          <div class="rg-players">
            <span>♔ ${g.white} ${g.whiteElo ? `(${g.whiteElo})` : ''}</span>
            <span class="rg-vs">vs</span>
            <span>♚ ${g.black} ${g.blackElo ? `(${g.blackElo})` : ''}</span>
          </div>
          <div class="rg-meta">
            <span class="rg-res">${g.result}</span>
            ${g.speed ? `<span class="rg-tag">${g.speed}</span>` : ''}
            ${g.opening ? `<span class="rg-opening">${g.opening}</span>` : ''}
          </div>
        </button>
      `
      )
      .join('');

    container.querySelectorAll('.remote-game-item').forEach((btn) => {
      btn.onclick = () => {
        const g = games[parseInt(btn.dataset.idx, 10)];
        if (g?.pgn && this.loadFromText(g.pgn)) {
          this.closeModal();
        }
      };
    });
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  async _openMobileSyncModal() {
    const modal = document.getElementById('mobile-sync-modal');
    const urlInput = document.getElementById('lan-url-input');
    const statusEl = document.getElementById('mem-sync-status');
    if (statusEl) statusEl.textContent = '';
    if (urlInput) {
      urlInput.value = window.location.origin;
      try {
        const resp = await fetch('/api/network');
        if (resp.ok) {
          const data = await resp.json();
          if (data?.url) urlInput.value = data.url;
        }
      } catch {
        // Keep current origin
      }
    }
    modal?.classList.remove('hidden');
  }

  _exportMemoryJson() {
    try {
      const payload = JSON.stringify(this.store.state, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const d = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `stockfish19-memoria-${d}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const statusEl = document.getElementById('mem-sync-status');
      if (statusEl) statusEl.textContent = '✅ Copia de seguridad descargada.';
    } catch (e) {
      alert('No se pudo exportar la memoria: ' + e.message);
    }
  }

  async _importMemoryJson(file) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || (!parsed.prefs && !parsed.gamesHistory && !parsed.puzzles)) {
        throw new Error('Archivo no válido.');
      }
      this.store.state = {
        ...this.store.state,
        ...parsed,
        prefs: { ...this.store.state.prefs, ...(parsed.prefs || {}) },
        puzzles: { ...this.store.state.puzzles, ...(parsed.puzzles || {}) },
        trainer: { ...this.store.state.trainer, ...(parsed.trainer || {}) },
        streak: { ...this.store.state.streak, ...(parsed.streak || {}) },
      };
      this.store.save();
      this.renderAll();
      if (this.appMode === 'stats') this.renderStatsView();
      const statusEl = document.getElementById('mem-sync-status');
      if (statusEl) {
        statusEl.textContent = `✅ Memoria restaurada (${this.store.state.gamesHistory?.length || 0} partidas).`;
      }
    } catch (e) {
      alert('No se pudo importar la copia: ' + e.message);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__chessApp = new ChessAnalyzerApp();
});
