// Persistent Disk + LocalStorage Memory & Chess.com-style Stats Dashboard

import { CLASSIFICATIONS } from './classifier.js?v=12';
import { getClassificationIconSvg } from './icons.js?v=2';
import { OPENINGS_LIBRARY } from './openings_data.js?v=2';
import { COURSES_LIBRARY } from './courses_data.js?v=5';
import { GENERATIVE_MODULES } from './generators.js';

const LOCAL_KEY = 'sf19_persistent_memory_v1';
const LEGACY_TRAINER_KEY = 'sf19_trainer_progress_v2';
const IDB_NAME = 'sf19_chess_memory_db';
const IDB_STORE = 'kv';
const IDB_KEY = 'memory_v1';

function hasLocalBackend() {
  const h = window.location.hostname || '';
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.startsWith('192.168.') ||
    h.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  );
}

function openMemoryIDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('No IndexedDB'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbRead() {
  try {
    const db = await openMemoryIDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbWrite(value) {
  try {
    const db = await openMemoryIDB();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function defaultState() {
  return {
    prefs: {
      username: 'Ropaigoo',
      depth: 15,
      multiPV: 3,
      theme: 'classic',
      sound: true,
      botElo: '1200',
    },
    lastGame: null, // { pgn, fen, currentPly, flipped }
    gamesHistory: [], // newest first, up to 100
    deletedGameIds: {}, // tombstones so deleted games stay deleted across merges
    chesscomFeed: {
      username: '',
      updatedAt: null,
      games: [],
    },
    trainer: {
      openings: {},
      lessons: {},
      genWins: {},
      weakSpots: {},
      botStats: { wins: 0, draws: 0, losses: 0 },
    },
    puzzles: {
      elo: 1000,
      streak: 0,
      bestStreak: 0,
      solved: 0,
      solvedIds: {},
      bestMarathon: 0,
    },
    streak: {
      lastDate: null,
      current: 0,
      best: 0,
    },
  };
}

function mergeGamesHistory(baseList, incomingList, deletedMap) {
  const byId = new Map();
  for (const g of baseList || []) {
    if (g?.id && !deletedMap[g.id]) byId.set(g.id, g);
  }
  for (const g of incomingList || []) {
    if (g?.id && !deletedMap[g.id]) {
      const prev = byId.get(g.id);
      if (!prev || (g.date || '') >= (prev.date || '')) {
        byId.set(g.id, g);
      }
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 100);
}

function mergeDeep(base, incoming) {
  if (!incoming || typeof incoming !== 'object') return base;
  const out = { ...base };
  if (incoming.prefs) out.prefs = { ...base.prefs, ...incoming.prefs };
  if (incoming.lastGame !== undefined && incoming.lastGame !== null) out.lastGame = incoming.lastGame;
  const mergedDeleted = { ...(base.deletedGameIds || {}), ...(incoming.deletedGameIds || {}) };
  out.deletedGameIds = mergedDeleted;
  if (Array.isArray(incoming.gamesHistory)) {
    out.gamesHistory = mergeGamesHistory(base.gamesHistory, incoming.gamesHistory, mergedDeleted);
  }
  if (incoming.chesscomFeed && Array.isArray(incoming.chesscomFeed.games)) {
    if (!base.chesscomFeed?.updatedAt || (incoming.chesscomFeed.updatedAt || '') >= (base.chesscomFeed.updatedAt || '')) {
      out.chesscomFeed = incoming.chesscomFeed;
    }
  }
  if (incoming.trainer) {
    out.trainer = {
      openings: { ...base.trainer.openings, ...(incoming.trainer.openings || {}) },
      lessons: { ...base.trainer.lessons, ...(incoming.trainer.lessons || {}) },
      genWins: { ...base.trainer.genWins, ...(incoming.trainer.genWins || {}) },
      weakSpots: { ...(base.trainer.weakSpots || {}), ...(incoming.trainer.weakSpots || {}) },
      botStats: { ...base.trainer.botStats, ...(incoming.trainer.botStats || {}) },
    };
  }
  if (incoming.puzzles) {
    out.puzzles = {
      ...base.puzzles,
      ...incoming.puzzles,
      solvedIds: { ...base.puzzles.solvedIds, ...(incoming.puzzles.solvedIds || {}) },
    };
  }
  if (incoming.streak) out.streak = { ...base.streak, ...incoming.streak };
  return out;
}

export class MemoryStore {
  constructor() {
    this.state = defaultState();
    this._saveTimer = null;
    this._loaded = false;
    // Read localStorage synchronously right away so state is NEVER empty during early UI interactions!
    this._loadLocalSync();
  }

  _loadLocalSync() {
    try {
      const localRaw = localStorage.getItem(LOCAL_KEY);
      if (localRaw) {
        this.state = mergeDeep(this.state, JSON.parse(localRaw));
      }
      const legacyRaw = localStorage.getItem(LEGACY_TRAINER_KEY);
      if (legacyRaw) {
        const leg = JSON.parse(legacyRaw);
        this.state = mergeDeep(this.state, { trainer: leg });
      }
    } catch {
      // ignore
    }
  }

  async init() {
    // Request persistent non-evictable storage on Android Chrome (Samsung) & iOS/iPadOS
    if (navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }

    // 1. Read localStorage + IndexedDB durable device backup and union-merge them
    this._loadLocalSync();
    const idbData = await idbRead();
    if (idbData && typeof idbData === 'object') {
      this.state = mergeDeep(this.state, idbData);
    }

    // 2. Only read disk storage from server.py when running on local Mac/LAN (not on GitHub Pages)
    if (hasLocalBackend()) {
      try {
        const resp = await fetch('/api/storage');
        if (resp.ok) {
          const json = await resp.json();
          if (json?.data && Object.keys(json.data).length > 0) {
            this.state = mergeDeep(this.state, json.data);
          }
        }
      } catch {
        // Offline / static mode fallback: localStorage + IndexedDB still work!
      }
    }

    // Seed one real Tricky Move (!?) example game into History (once, removable anytime)
    if (!this.state.prefs.seededTrickyDemoV2) {
      const demoPgn = `[Event "Ejemplo Tricky Move (!?) — Contraataque Traxler"]
[White "Ejemplo_Italiana"]
[Black "Ropaigoo"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 Bc5 5. Nxf7 Bxf2+ 6. Kxf2 Nxe4+ 7. Kg1 Qh4 8. g3 Nxg3 9. Nxh8 Qd4+ 10. Kg2 Qxc4 11. hxg3 Qe4+ 12. Kh2 d5 0-1`;
      const demoId = `Ejemplo_Italiana|${this.state.prefs.username || 'Ropaigoo'}|24|${demoPgn.slice(-40)}`;
      this.state.gamesHistory = this.state.gamesHistory.filter(
        (g) => g.id !== 'demo-tricky-traxler-v1' && g.white !== 'Ejemplo_Italiana'
      );
      this.state.gamesHistory.unshift({
        id: demoId,
        date: new Date().toISOString(),
        white: 'Ejemplo_Italiana',
        black: this.state.prefs.username || 'Ropaigoo',
        result: '0-1',
        opening: 'Ejemplo Tricky (!?) — Contraataque Traxler',
        whiteAccuracy: 95.2,
        blackAccuracy: 74.0,
        whiteCounts: { brilliant: 0, great: 0, tricky: 0, best: 5, excellent: 3, good: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0 },
        blackCounts: { brilliant: 0, great: 3, tricky: 1, best: 2, excellent: 1, good: 0, inaccuracy: 0, mistake: 2, miss: 0, blunder: 0 },
        movesCount: 24,
        pgn: demoPgn,
      });
      this.state.prefs.seededTrickyDemoV2 = true;
    }

    this._loaded = true;
    this._persistDevice();
    if (hasLocalBackend()) {
      this._pushToServer();
    }
    return this.state;
  }

  _persistDevice() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this.state));
    } catch {
      // If localStorage is full/blocked, IndexedDB still holds the full memory!
    }
    idbWrite(this.state);
  }

  _pushToServer() {
    if (!hasLocalBackend()) return;
    fetch('/api/storage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.state),
    }).catch(() => {});
  }

  save() {
    this._persistDevice();
    if (!hasLocalBackend()) return;
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this._pushToServer();
    }, 250);
  }

  touchActivity() {
    const today = todayISO();
    const s = this.state.streak;
    if (s.lastDate === today) return;

    if (s.lastDate) {
      const prev = new Date(s.lastDate + 'T00:00:00');
      const cur = new Date(today + 'T00:00:00');
      const diffDays = Math.round((cur - prev) / 86400000);
      if (diffDays === 1) {
        s.current = (s.current || 0) + 1;
      } else {
        s.current = 1;
      }
    } else {
      s.current = 1;
    }
    s.lastDate = today;
    if (s.current > (s.best || 0)) s.best = s.current;
    this.save();
  }

  updatePrefs(partial) {
    this.state.prefs = { ...this.state.prefs, ...partial };
    this.save();
  }

  saveLastGame(lastGame) {
    this.state.lastGame = lastGame;
    this.save();
  }

  recordAnalyzedGame({ white, black, result, opening, whiteAccuracy, blackAccuracy, whiteCounts, blackCounts, movesCount, pgn }) {
    if (!pgn || movesCount < 2) return;
    this.touchActivity();

    const sig = `${white}|${black}|${movesCount}|${pgn.slice(-40)}`;
    const entry = {
      id: sig,
      date: new Date().toISOString(),
      white: white || 'Blancas',
      black: black || 'Negras',
      result: result || '*',
      opening: opening || '',
      whiteAccuracy: whiteAccuracy != null ? Number(whiteAccuracy.toFixed(1)) : null,
      blackAccuracy: blackAccuracy != null ? Number(blackAccuracy.toFixed(1)) : null,
      whiteCounts: { ...whiteCounts },
      blackCounts: { ...blackCounts },
      movesCount,
      pgn,
    };

    const existingIdx = this.state.gamesHistory.findIndex((g) => g.id === sig);
    if (existingIdx >= 0) {
      this.state.gamesHistory[existingIdx] = entry;
    } else {
      this.state.gamesHistory.unshift(entry);
      if (this.state.gamesHistory.length > 100) {
        this.state.gamesHistory = this.state.gamesHistory.slice(0, 100);
      }
    }
    this.save();
  }

  deleteHistoryGame(id) {
    if (!this.state.deletedGameIds) this.state.deletedGameIds = {};
    this.state.deletedGameIds[id] = true;
    this.state.gamesHistory = this.state.gamesHistory.filter((g) => g.id !== id);
    this.save();
  }

  recordBotResult(outcome) {
    // outcome: 'win' | 'draw' | 'loss'
    this.touchActivity();
    const bs = this.state.trainer.botStats;
    if (outcome === 'win') bs.wins = (bs.wins || 0) + 1;
    else if (outcome === 'draw') bs.draws = (bs.draws || 0) + 1;
    else if (outcome === 'loss') bs.losses = (bs.losses || 0) + 1;
    this.save();
  }
}

export function getUserGamePerspective(g, username) {
  const u = (username || 'Ropaigoo').trim().toLowerCase();
  const w = (g.white || '').trim().toLowerCase();
  const b = (g.black || '').trim().toLowerCase();

  let userSide = null;
  if (u && w === u) userSide = 'w';
  else if (u && b === u) userSide = 'b';

  let outcome = 'unknown'; // 'win' | 'loss' | 'draw' | 'unknown'
  if (g.result === '1/2-1/2') {
    outcome = 'draw';
  } else if (userSide === 'w') {
    if (g.result === '1-0') outcome = 'win';
    else if (g.result === '0-1') outcome = 'loss';
  } else if (userSide === 'b') {
    if (g.result === '0-1') outcome = 'win';
    else if (g.result === '1-0') outcome = 'loss';
  }

  const userAcc =
    userSide === 'w'
      ? g.whiteAccuracy
      : userSide === 'b'
      ? g.blackAccuracy
      : g.whiteAccuracy != null && g.blackAccuracy != null
      ? Number(((g.whiteAccuracy + g.blackAccuracy) / 2).toFixed(1))
      : g.whiteAccuracy ?? g.blackAccuracy;

  const oppAcc =
    userSide === 'w' ? g.blackAccuracy : userSide === 'b' ? g.whiteAccuracy : null;

  const userCounts =
    userSide === 'w' ? g.whiteCounts : userSide === 'b' ? g.blackCounts : null;

  const oppName =
    userSide === 'w' ? g.black : userSide === 'b' ? g.white : null;

  return { userSide, outcome, userAcc, oppAcc, userCounts, oppName };
}

let _statsSubTab = 'chesscom'; // 'chesscom' | 'history' | 'overview'
let _histFilter = 'all'; // 'all' | 'win' | 'loss' | 'draw'
let _ccSyncState = { loading: false, error: null, autoFetchedFor: '' };

export async function fetchChesscomRecentGames(username, limit = 20) {
  const user = (username || '').trim().toLowerCase();
  if (!user) return [];

  // Prefer local proxy on Mac/LAN if available; go straight to Chess.com public CORS API on GitHub Pages
  if (hasLocalBackend()) {
    try {
      const resp = await fetch(`/api/chesscom/user?username=${encodeURIComponent(user)}`);
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data?.games) && data.games.length > 0) {
          return data.games.slice(0, limit);
        }
      }
    } catch {
      // Fallback to direct Chess.com public API
    }
  }

  const archResp = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`);
  if (!archResp.ok) {
    throw new Error(
      archResp.status === 404
        ? `Usuario «${username}» no encontrado en Chess.com.`
        : `Error HTTP ${archResp.status} al conectar con Chess.com.`
    );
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
        id: g.url || `${w.username}|${b.username}|${g.end_time}`,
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
      if (collected.length >= limit) break;
    }
    if (collected.length >= limit) break;
  }
  return collected;
}

function normalizePgnMoves(pgn) {
  return (pgn || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findAnalyzedMatch(ccGame, analyzedGames) {
  if (!ccGame || !analyzedGames?.length) return null;
  const wL = (ccGame.white || '').toLowerCase();
  const bL = (ccGame.black || '').toLowerCase();
  const ccMoves = normalizePgnMoves(ccGame.pgn);
  return (
    analyzedGames.find((ag) => {
      if ((ag.white || '').toLowerCase() !== wL || (ag.black || '').toLowerCase() !== bL) return false;
      if (ag.result && ccGame.result && ag.result !== ccGame.result) return false;
      const agMoves = normalizePgnMoves(ag.pgn);
      return ccMoves && agMoves && agMoves === ccMoves;
    }) || null
  );
}

export function renderStatsDashboard(containerEl, store, { onLoadGame, onAnalyzeGame, onDeleteGame } = {}) {
  const st = store.state;
  const username = st.prefs?.username || 'Ropaigoo';
  const games = st.gamesHistory || [];
  const trainer = st.trainer || { openings: {}, lessons: {}, genWins: {}, botStats: {} };
  const streak = st.streak || { current: 0, best: 0 };

  // Compute personal W/D/L & personal average accuracy for `username`
  const accValues = [];
  let wins = 0;
  let losses = 0;
  let draws = 0;
  const totalCounts = {
    brilliant: 0,
    great: 0,
    tricky: 0,
    best: 0,
    excellent: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };

  for (const g of games) {
    const p = getUserGamePerspective(g, username);
    if (p.outcome === 'win') wins++;
    else if (p.outcome === 'loss') losses++;
    else if (p.outcome === 'draw') draws++;

    if (p.userAcc != null) accValues.push(p.userAcc);

    const srcCounts = p.userCounts || null;
    for (const k of Object.keys(totalCounts)) {
      if (srcCounts) {
        totalCounts[k] += srcCounts[k] || 0;
      } else {
        totalCounts[k] += (g.whiteCounts?.[k] || 0) + (g.blackCounts?.[k] || 0);
      }
    }
  }

  const avgAcc = accValues.length
    ? (accValues.reduce((a, b) => a + b, 0) / accValues.length).toFixed(1) + '%'
    : '—';

  const decided = wins + losses + draws;
  const winRate = decided > 0 ? Math.round((wins / decided) * 100) + '%' : '—';

  const openingsDone = OPENINGS_LIBRARY.filter((o) => trainer.openings?.[o.id]).length;
  const totalLessons = COURSES_LIBRARY.reduce((acc, c) => acc + c.lessons.length, 0);
  const lessonsDone = Object.values(trainer.lessons || {}).filter(Boolean).length;
  const genTotalWins = Object.values(trainer.genWins || {}).reduce((a, b) => a + (b || 0), 0);
  const bs = trainer.botStats || { wins: 0, draws: 0, losses: 0 };

  // Accuracy trend SVG (last 15 analyzed games, oldest -> newest, user's own accuracy!)
  const trendGames = games.slice(0, 15).reverse();
  const trendHtml = buildAccuracyTrendSvg(trendGames, username);

  // Cumulative move classification rows
  const clsKeys = ['brilliant', 'great', 'tricky', 'best', 'excellent', 'inaccuracy', 'mistake', 'miss', 'blunder'];
  const clsRowsHtml = clsKeys
    .map((k) => {
      const meta = CLASSIFICATIONS[k];
      return `
        <div class="stats-agg-row">
          <span class="stat-icon">${getClassificationIconSvg(k, 18)}</span>
          <span class="stat-name">${meta.label}</span>
          <span class="stats-agg-num" style="color:${totalCounts[k] > 0 ? meta.color : 'var(--muted)'}">${totalCounts[k]}</span>
        </div>
      `;
    })
    .join('');

  const genRowsHtml = GENERATIVE_MODULES.map((m) => {
    const w = trainer.genWins?.[m.id] || 0;
    return `
      <div class="stats-agg-row">
        <span>${m.icon}</span>
        <span class="stat-name">${m.title}</span>
        <span class="stats-agg-num" style="color:${w > 0 ? 'var(--green)' : 'var(--muted)'}">${w}</span>
      </div>
    `;
  }).join('');

  // Filter history
  const filteredGames = games.filter((g) => {
    if (_histFilter === 'all') return true;
    return getUserGamePerspective(g, username).outcome === _histFilter;
  });

  // Visual Chess.com-style History Cards
  const historyHtml = filteredGames.length
    ? filteredGames
        .map((g) => {
          const p = getUserGamePerspective(g, username);
          const dateStr = formatShortDate(g.date);
          const outcomeLabel =
            p.outcome === 'win'
              ? 'VICTORIA'
              : p.outcome === 'loss'
              ? 'DERROTA'
              : p.outcome === 'draw'
              ? 'TABLAS'
              : g.result || 'PARTIDA';
          const outcomeCls = p.outcome; // win | loss | draw | unknown
          const accNum = p.userAcc != null ? `${p.userAcc.toFixed(1)}%` : '—';
          const accTone =
            p.userAcc == null
              ? 'mid'
              : p.userAcc >= 80
              ? 'high'
              : p.userAcc >= 60
              ? 'mid'
              : 'low';

          const sideIcon = p.userSide === 'w' ? '♔' : p.userSide === 'b' ? '♚' : '♟';
          const titleHtml = p.oppName
            ? `<span class="vh-me">${sideIcon} ${username}</span> <span class="rg-vs">vs</span> <span class="vh-opp">${p.oppName}</span>`
            : `<span>♔ ${g.white}</span> <span class="rg-vs">vs</span> <span>♚ ${g.black}</span>`;

          // Compact highlight chips from user's counts (brilliant, great, mistake, blunder)
          const c = p.userCounts || g.whiteCounts || {};
          const chips = [];
          if (c.brilliant) chips.push(`<span class="vh-chip" style="color:#26c2a3">!! ${c.brilliant}</span>`);
          if (c.great) chips.push(`<span class="vh-chip" style="color:#5c8bb0">! ${c.great}</span>`);
          if (c.tricky) chips.push(`<span class="vh-chip" style="color:#c084fc">!? ${c.tricky}</span>`);
          if (c.mistake) chips.push(`<span class="vh-chip" style="color:#e6912c">? ${c.mistake}</span>`);
          if (c.blunder) chips.push(`<span class="vh-chip" style="color:#ff7769">?? ${c.blunder}</span>`);

          return `
            <div class="vh-card outcome-${outcomeCls}" data-load-id="${g.id}">
              <div class="vh-left">
                <div class="vh-top-row">
                  <span class="vh-outcome-badge ${outcomeCls}">${outcomeLabel}</span>
                  <span class="vh-date">${dateStr} · ${Math.ceil((g.movesCount || 0) / 2)} jug.</span>
                </div>
                <div class="vh-players">${titleHtml}</div>
                <div class="vh-bottom-row">
                  ${g.opening ? `<span class="vh-opening">${g.opening}</span>` : ''}
                  ${chips.length ? `<div class="vh-chips">${chips.join('')}</div>` : ''}
                </div>
              </div>
              <div class="vh-right">
                <div class="vh-acc-box ${accTone}">
                  <div class="vh-acc-main">${accNum}</div>
                  <div class="vh-acc-sub">${p.oppAcc != null ? `rival ${p.oppAcc.toFixed(0)}%` : 'precisión'}</div>
                </div>
                <button class="hist-del" data-del-id="${g.id}" title="Eliminar del historial">✕</button>
              </div>
            </div>
          `;
        })
        .join('')
    : `<div class="review-hint">${
        games.length === 0
          ? 'Aún no has analizado ninguna partida completa. Analiza una partida y aparecerá aquí con tu resultado y precisión.'
          : 'No hay partidas con ese filtro.'
      }</div>`;

  const historyTabHtml = `
    <div class="filter-pills filter-moves">
      <button class="filter-pill ${_histFilter === 'all' ? 'active' : ''}" data-hfilter="all">Todas (${games.length})</button>
      <button class="filter-pill ${_histFilter === 'win' ? 'active' : ''}" data-hfilter="win">✅ ${wins}</button>
      <button class="filter-pill ${_histFilter === 'loss' ? 'active' : ''}" data-hfilter="loss">❌ ${losses}</button>
      <button class="filter-pill ${_histFilter === 'draw' ? 'active' : ''}" data-hfilter="draw">🤝 ${draws}</button>
    </div>
    <div class="hist-list">${historyHtml}</div>
  `;

  const overviewTabHtml = `
    <div class="section-block">
      <div class="block-label"><span>Evolución de precisión (${username})</span></div>
      ${trendHtml}
    </div>

    <div class="section-block">
      <div class="block-label"><span>Entrenamiento, Puzles y Bot</span></div>
      <div class="stats-card-box">
        <div class="stats-agg-row">
          <span>🧩</span>
          <span class="stat-name">ELO Puzles (Récord Maratón: ${st.puzzles?.bestMarathon || 0})</span>
          <span class="stats-agg-num" style="color:var(--green)">${st.puzzles?.elo || 1000}</span>
        </div>
        <div class="stats-agg-row">
          <span>🤖</span>
          <span class="stat-name">Partidas vs Bot (G / E / P)</span>
          <span class="stats-agg-num">${bs.wins || 0} / ${bs.draws || 0} / ${bs.losses || 0}</span>
        </div>
        <div class="stats-agg-row">
          <span>📖</span>
          <span class="stat-name">Aperturas dominadas</span>
          <span class="stats-agg-num">${openingsDone}/${OPENINGS_LIBRARY.length}</span>
        </div>
        <div class="stats-agg-row">
          <span>📚</span>
          <span class="stat-name">Lecciones guiadas</span>
          <span class="stats-agg-num">${lessonsDone}/${totalLessons}</span>
        </div>
        <div class="stats-agg-row">
          <span>♾️</span>
          <span class="stat-name">Ejercicios generativos ganados</span>
          <span class="stats-agg-num" style="color:var(--green)">${genTotalWins}</span>
        </div>
        ${genRowsHtml}
      </div>
    </div>

    <div class="section-block">
      <div class="block-label"><span>Tus jugadas acumuladas</span></div>
      <div class="stats-card-box">${clsRowsHtml}</div>
    </div>
  `;

  const syncChesscomNow = async () => {
    if (_ccSyncState.loading) return;
    _ccSyncState.loading = true;
    _ccSyncState.error = null;
    _ccSyncState.autoFetchedFor = username.toLowerCase();
    renderStatsDashboard(containerEl, store, { onLoadGame, onAnalyzeGame, onDeleteGame });
    try {
      const fresh = await fetchChesscomRecentGames(username, 20);
      store.state.chesscomFeed = {
        username,
        updatedAt: new Date().toISOString(),
        games: fresh,
      };
      store.save();
    } catch (e) {
      _ccSyncState.error = e.message || 'No se pudo conectar con Chess.com.';
    } finally {
      _ccSyncState.loading = false;
      renderStatsDashboard(containerEl, store, { onLoadGame, onAnalyzeGame, onDeleteGame });
    }
  };

  // Auto-sync once per session when opening Chess.com tab for this linked username
  const feed = st.chesscomFeed || { username: '', updatedAt: null, games: [] };
  const feedMatchesUser = (feed.username || '').toLowerCase() === username.toLowerCase();
  const ccGames = feedMatchesUser ? feed.games || [] : [];
  const lastSyncStr =
    feedMatchesUser && feed.updatedAt ? formatRelativeSync(feed.updatedAt) : 'Sin sincronizar';

  if (
    _statsSubTab === 'chesscom' &&
    !_ccSyncState.loading &&
    _ccSyncState.autoFetchedFor !== username.toLowerCase()
  ) {
    setTimeout(() => syncChesscomNow(), 20);
  }

  const ccListHtml = _ccSyncState.error
    ? `<div class="import-error">${_ccSyncState.error}</div>`
    : ccGames.length
    ? ccGames
        .map((cg, idx) => {
          const analyzed = findAnalyzedMatch(cg, games);
          const p = getUserGamePerspective(
            {
              white: cg.white,
              black: cg.black,
              result: cg.result,
              whiteAccuracy: analyzed?.whiteAccuracy ?? null,
              blackAccuracy: analyzed?.blackAccuracy ?? null,
              whiteCounts: analyzed?.whiteCounts ?? null,
              blackCounts: analyzed?.blackCounts ?? null,
            },
            username
          );
          const dateStr = cg.createdAt ? formatShortDate(new Date(cg.createdAt).toISOString()) : '';
          const outcomeLabel =
            p.outcome === 'win'
              ? 'VICTORIA'
              : p.outcome === 'loss'
              ? 'DERROTA'
              : p.outcome === 'draw'
              ? 'TABLAS'
              : cg.result || 'PARTIDA';
          const outcomeCls = p.outcome;
          const sideIcon = p.userSide === 'w' ? '♔' : p.userSide === 'b' ? '♚' : '♟';
          const oppElo = p.userSide === 'w' ? cg.blackElo : cg.whiteElo;
          const speedMap = { rapid: 'Rápida', blitz: 'Blitz', bullet: 'Bala', daily: 'Diaria' };
          const speedLabel = speedMap[cg.speed] || cg.speed || '';

          let rightHtml = '';
          let chipsHtml = '';
          if (analyzed && p.userAcc != null) {
            const accTone = p.userAcc >= 80 ? 'high' : p.userAcc >= 60 ? 'mid' : 'low';
            rightHtml = `
              <div class="vh-acc-box ${accTone}">
                <div class="vh-acc-main">${p.userAcc.toFixed(1)}%</div>
                <div class="vh-acc-sub">${p.oppAcc != null ? `rival ${p.oppAcc.toFixed(0)}%` : 'analizada'}</div>
              </div>
            `;
            const c = p.userCounts || {};
            const chips = [];
            if (c.brilliant) chips.push(`<span class="vh-chip" style="color:#26c2a3">!! ${c.brilliant}</span>`);
            if (c.great) chips.push(`<span class="vh-chip" style="color:#5c8bb0">! ${c.great}</span>`);
            if (c.tricky) chips.push(`<span class="vh-chip" style="color:#c084fc">!? ${c.tricky}</span>`);
            if (c.blunder) chips.push(`<span class="vh-chip" style="color:#ff7769">?? ${c.blunder}</span>`);
            if (chips.length) chipsHtml = `<div class="vh-chips">${chips.join('')}</div>`;
          } else {
            rightHtml = `<button class="vh-analyze-btn" data-cc-analyze="${idx}" title="Cargar y analizar ahora con Stockfish 19">⚡ Analizar</button>`;
          }

          return `
            <div class="vh-card cc-card outcome-${outcomeCls}" data-cc-idx="${idx}">
              <div class="vh-left">
                <div class="vh-top-row">
                  <span class="vh-outcome-badge ${outcomeCls}">${outcomeLabel}</span>
                  <span class="vh-date">${dateStr}${speedLabel ? ` · ${speedLabel}` : ''}</span>
                </div>
                <div class="vh-players">
                  <span class="vh-me">${sideIcon} ${username}</span>
                  <span class="rg-vs">vs</span>
                  <span class="vh-opp">${p.oppName || (p.userSide === 'w' ? cg.black : cg.white)}${oppElo ? ` (${oppElo})` : ''}</span>
                </div>
                ${chipsHtml ? `<div class="vh-bottom-row">${chipsHtml}</div>` : ''}
              </div>
              <div class="vh-right">${rightHtml}</div>
            </div>
          `;
        })
        .join('')
    : `<div class="review-hint">${
        _ccSyncState.loading
          ? `Buscando partidas recientes de <strong>${username}</strong> en Chess.com...`
          : `Pulsa <strong>🔄 Actualizar partidas</strong> para traer tus partidas recientes de Chess.com.`
      }</div>`;

  const chesscomTabHtml = `
    <div class="cc-sync-bar">
      <button id="btn-sync-chesscom" class="btn-cc-refresh" ${_ccSyncState.loading ? 'disabled' : ''}>
        ${_ccSyncState.loading ? '⏳ Actualizando...' : '🔄 Actualizar partidas'}
      </button>
      <span class="cc-sync-meta">${lastSyncStr}</span>
    </div>
    <div class="hist-list">${ccListHtml}</div>
  `;

  containerEl.innerHTML = `
    <div class="stats-profile-bar">
      <div class="stats-profile-left">
        <div class="stats-avatar">♞</div>
        <div>
          <div class="stats-name-row">
            <span class="trainer-h1">${username}</span>
            <span class="cc-linked-pill" title="Cuenta pública de Chess.com vinculada">● Chess.com</span>
          </div>
          <div class="trainer-sub">🔥 Racha ${streak.current || 0}d · Récord ${streak.best || 0}d</div>
        </div>
      </div>
      <button id="btn-edit-username" class="btn-mini-tag" title="Cambiar cuenta vinculada de Chess.com">✎ Cuenta</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-val" style="color:var(--green)">${avgAcc}</div>
        <div class="kpi-lbl">Tu precisión media</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">${winRate}</div>
        <div class="kpi-lbl">${wins}V · ${draws}E · ${losses}D</div>
      </div>
    </div>

    <div class="mode-toggle-3">
      <button class="mode-seg ${_statsSubTab === 'chesscom' ? 'active' : ''}" data-stab="chesscom">🌐 Chess.com</button>
      <button class="mode-seg ${_statsSubTab === 'history' ? 'active' : ''}" data-stab="history">📜 Analizadas (${games.length})</button>
      <button class="mode-seg ${_statsSubTab === 'overview' ? 'active' : ''}" data-stab="overview">📊 Resumen</button>
    </div>

    ${_statsSubTab === 'chesscom' ? chesscomTabHtml : _statsSubTab === 'history' ? historyTabHtml : overviewTabHtml}
  `;

  document.getElementById('btn-edit-username')?.addEventListener('click', () => {
    const next = window.prompt('Tu usuario de Chess.com para vincular tus partidas:', username);
    if (next && next.trim()) {
      store.updatePrefs({ username: next.trim() });
      _ccSyncState.autoFetchedFor = '';
      renderStatsDashboard(containerEl, store, { onLoadGame, onAnalyzeGame, onDeleteGame });
    }
  });

  document.getElementById('btn-sync-chesscom')?.addEventListener('click', () => {
    syncChesscomNow();
  });

  containerEl.querySelectorAll('[data-stab]').forEach((btn) => {
    btn.onclick = () => {
      _statsSubTab = btn.dataset.stab;
      renderStatsDashboard(containerEl, store, { onLoadGame, onAnalyzeGame, onDeleteGame });
    };
  });

  containerEl.querySelectorAll('[data-hfilter]').forEach((btn) => {
    btn.onclick = () => {
      _histFilter = btn.dataset.hfilter;
      renderStatsDashboard(containerEl, store, { onLoadGame, onAnalyzeGame, onDeleteGame });
    };
  });

  containerEl.querySelectorAll('.vh-card[data-load-id]').forEach((item) => {
    item.onclick = (e) => {
      if (e.target.closest('.hist-del')) return;
      const g = games.find((x) => x.id === item.dataset.loadId);
      if (g && onLoadGame) onLoadGame(g);
    };
  });

  containerEl.querySelectorAll('.vh-card[data-cc-idx]').forEach((item) => {
    item.onclick = (e) => {
      const idx = parseInt(item.dataset.ccIdx, 10);
      const cg = ccGames[idx];
      if (!cg) return;
      if (e.target.closest('[data-cc-analyze]')) {
        e.stopPropagation();
        if (onAnalyzeGame) onAnalyzeGame(cg);
        else if (onLoadGame) onLoadGame(cg);
        return;
      }
      if (onLoadGame) onLoadGame(cg);
    };
  });

  containerEl.querySelectorAll('.hist-del').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      if (onDeleteGame) onDeleteGame(btn.dataset.delId);
    };
  });
}

function formatRelativeSync(iso) {
  try {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 45) return 'Actualizado ahora';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `Hace ${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `Hace ${hrs} h`;
    return formatShortDate(iso);
  } catch {
    return '';
  }
}

function buildAccuracyTrendSvg(games, username) {
  const pts = games
    .map((g, idx) => {
      const val = getUserGamePerspective(g, username).userAcc;
      return val != null ? { idx, val } : null;
    })
    .filter(Boolean);

  if (pts.length < 2) {
    return `<div class="graph-empty">Analiza al menos 2 partidas para ver tu curva de evolución.</div>`;
  }

  const W = 360;
  const H = 76;
  const padX = 12;
  const padY = 10;
  const plotW = W - padX * 2;
  const plotH = H - padY * 2;

  const coords = pts.map((p, i) => {
    const x = padX + (i / Math.max(1, pts.length - 1)) * plotW;
    const y = padY + ((100 - Math.max(0, Math.min(100, p.val))) / 100) * plotH;
    return { x, y, val: p.val };
  });

  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const dots = coords
    .map(
      (c) =>
        `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.4" fill="#81b64c" stroke="#21201d" stroke-width="1.2"><title>${c.val.toFixed(1)}%</title></circle>`
    )
    .join('');

  return `
    <svg class="trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <rect width="${W}" height="${H}" rx="7" fill="#21201d" />
      <line x1="${padX}" y1="${H / 2}" x2="${W - padX}" y2="${H / 2}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3,3" />
      <polyline points="${linePts}" fill="none" stroke="#81b64c" stroke-width="2.2" stroke-linejoin="round" />
      ${dots}
    </svg>
  `;
}

function formatShortDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
}
