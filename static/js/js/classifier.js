// Context-Aware Move Classification, Calibrated Accuracy, Opening Book & Spanish Coach Explanations

import { Chess } from '../vendor/chess.mjs';

export const CLASSIFICATIONS = {
  brilliant: {
    id: 'brilliant',
    label: 'Brillante',
    symbol: '!!',
    color: '#26c2a3',
    bg: 'rgba(38, 194, 163, 0.16)',
  },
  great: {
    id: 'great',
    label: 'Genial',
    symbol: '!',
    color: '#5c8bb0',
    bg: 'rgba(92, 139, 176, 0.16)',
  },
  tricky: {
    id: 'tricky',
    label: 'Tricky',
    symbol: '!?',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.18)',
  },
  best: {
    id: 'best',
    label: 'Mejor',
    symbol: '★',
    color: '#81b64c',
    bg: 'rgba(129, 182, 76, 0.18)',
  },
  excellent: {
    id: 'excellent',
    label: 'Excelente',
    symbol: '👍',
    color: '#96bc4b',
    bg: 'rgba(150, 188, 75, 0.14)',
  },
  good: {
    id: 'good',
    label: 'Buena',
    symbol: '✓',
    color: '#96af8b',
    bg: 'rgba(150, 175, 139, 0.14)',
  },
  forced: {
    id: 'forced',
    label: 'Forzado',
    symbol: '→',
    color: '#96af8b',
    bg: 'rgba(150, 175, 139, 0.16)',
  },
  book: {
    id: 'book',
    label: 'Libro',
    symbol: '📖',
    color: '#d5a47d',
    bg: 'rgba(213, 164, 125, 0.18)',
  },
  inaccuracy: {
    id: 'inaccuracy',
    label: 'Imprecisión',
    symbol: '?!',
    color: '#f7c631',
    bg: 'rgba(247, 198, 49, 0.16)',
  },
  mistake: {
    id: 'mistake',
    label: 'Error',
    symbol: '?',
    color: '#e6912c',
    bg: 'rgba(230, 145, 44, 0.18)',
  },
  miss: {
    id: 'miss',
    label: 'Omisión',
    symbol: '✕',
    color: '#ff7769',
    bg: 'rgba(255, 119, 105, 0.18)',
  },
  blunder: {
    id: 'blunder',
    label: 'Error grave',
    symbol: '??',
    color: '#ca3431',
    bg: 'rgba(202, 52, 49, 0.22)',
  },
};

const OPENINGS = [
  ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', 'Apertura Española (Ruy López) — Defensa Morphy'],
  ['e2e4 e7e5 g1f3 b8c6 f1b5', 'Apertura Española (Ruy López)'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'Apertura Italiana — Giuoco Piano'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', 'Apertura Italiana — Defensa de los Dos Caballos'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4', 'Apertura Italiana'],
  ['e2e4 e7e5 g1f3 b8c6 d2d4', 'Apertura Escocesa'],
  ['e2e4 e7e5 g1f3 g8f6', 'Defensa Petrov (Rusa)'],
  ['e2e4 e7e5 g1f3 d7d6', 'Defensa Philidor'],
  ['e2e4 e7e5 f2f4', 'Gambito de Rey'],
  ['e2e4 e7e5 b1c3', 'Apertura Vienesa'],
  ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 'Defensa Siciliana — Variante Najdorf'],
  ['e2e4 c7c5 g1f3 b8c6 d2d4', 'Defensa Siciliana Abierta'],
  ['e2e4 c7c5 g1f3 d7d6 d2d4', 'Defensa Siciliana Abierta'],
  ['e2e4 c7c5 b1c3', 'Defensa Siciliana Cerrada'],
  ['e2e4 c7c5', 'Defensa Siciliana'],
  ['e2e4 e7e6 d2d4 d7d5', 'Defensa Francesa'],
  ['e2e4 e7e6', 'Defensa Francesa'],
  ['e2e4 c7c6 d2d4 d7d5', 'Defensa Caro-Kann'],
  ['e2e4 c7c6', 'Defensa Caro-Kann'],
  ['e2e4 d7d5', 'Defensa Escandinava'],
  ['e2e4 g8f6', 'Defensa Alekhine'],
  ['e2e4 d7d6 d2d4 g8f6', 'Defensa Pirc'],
  ['d2d4 d7d5 c2c4 e7e6', 'Gambito de Dama Declinado'],
  ['d2d4 d7d5 c2c4 c7c6', 'Defensa Eslava'],
  ['d2d4 d7d5 c2c4 d5c4', 'Gambito de Dama Aceptado'],
  ['d2d4 d7d5 c2c4', 'Gambito de Dama'],
  ['d2d4 d7d5 c1f4', 'Sistema Londres'],
  ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7', 'Defensa India de Rey'],
  ['d2d4 g8f6 c2c4 e7e6 b1c3 f8b4', 'Defensa Nimzo-India'],
  ['d2d4 g8f6 c2c4 e7e6 g1f3 b7b6', 'Defensa India de Dama'],
  ['d2d4 g8f6 c1f4', 'Sistema Londres'],
  ['c2c4', 'Apertura Inglesa'],
  ['g1f3 d7d5', 'Apertura Réti'],
  ['e2e4 e7e5', 'Apertura de Peón de Rey'],
  ['d2d4 d7d5', 'Apertura de Peón de Dama'],
  ['e2e4', 'Apertura de Peón de Rey (1. e4)'],
  ['d2d4', 'Apertura de Peón de Dama (1. d4)'],
];

const PIECE_NAMES_ES = {
  p: 'el peón',
  n: 'el caballo',
  b: 'el alfil',
  r: 'la torre',
  q: 'la dama',
  k: 'el rey',
};

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function detectOpening(uciMoves) {
  const joined = uciMoves.join(' ');
  for (const [seq, name] of OPENINGS) {
    if (joined === seq || joined.startsWith(seq + ' ')) {
      return { name, bookPlies: seq.split(' ').length };
    }
  }
  return { name: '', bookPlies: 0 };
}

export function cpToWinProb(cp) {
  const clamped = Math.max(-2000, Math.min(2000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

export function moveAccuracyFromLoss(winProbLoss, cpLoss = 0, isTopMove = false) {
  if (isTopMove) return 100;

  // 1. Win-probability component (Chess.com CAPS2-style decay)
  let winAcc = 100;
  if (winProbLoss > 0.15) {
    winAcc = 103.1668 * Math.exp(-0.056 * winProbLoss) - 3.1669;
  }

  // 2. Centipawn-loss component applies to BOTH sides (prevents 95% inflation when already ahead +6)
  const cappedCp = Math.max(0, Math.min(800, cpLoss));
  const cpAcc = 100 * Math.exp(-0.0035 * cappedCp);

  return Math.max(0, Math.min(100, Math.min(winAcc, cpAcc)));
}

export function uciToSan(fen, uci) {
  if (!uci || uci.length < 4) return uci || '';
  try {
    const c = new Chess(fen);
    const move = c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    return move ? move.san : uci;
  } catch {
    return uci;
  }
}

export function pvToSan(fen, pv, maxMoves = 6) {
  const out = [];
  try {
    const c = new Chess(fen);
    for (let i = 0; i < Math.min(pv.length, maxMoves); i++) {
      const uci = pv[i];
      if (!uci || uci.length < 4) break;
      const move = c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!move) break;
      out.push(move.san);
    }
  } catch {
    // ignore partial pv errors
  }
  return out;
}

/**
 * Check if `square` is defended by `color` in `chessInstance` by testing whether
 * replacing the piece on `square` with an opponent pawn allows `color` to capture it.
 */
function isSquareDefendedBy(fen, square, defenderColor) {
  try {
    const parts = fen.split(' ');
    parts[1] = defenderColor;
    parts[3] = '-'; // clear en passant
    const c = new Chess(parts.join(' '));
    const oppColor = defenderColor === 'w' ? 'b' : 'w';
    c.put({ type: 'p', color: oppColor }, square);
    return c.moves({ verbose: true }).some((m) => m.to === square && m.captured);
  } catch {
    return false;
  }
}

function materialForColor(fen, color) {
  let total = 0;
  for (const ch of fen.split(' ')[0]) {
    const l = ch.toLowerCase();
    if (!PIECE_VALUES[l]) continue;
    const isWhitePiece = ch !== l;
    if ((color === 'w' && isWhitePiece) || (color === 'b' && !isWhitePiece)) {
      total += PIECE_VALUES[l];
    }
  }
  return total;
}

/**
 * Simulate up to 6 plies of a Stockfish PV on a shadow board to extract real tactical motifs:
 * - net material swing, captured piece & square, hanging piece, fork/double attack, checkmate, promotion.
 */
function analyzePvTactics(startFen, pv, attackerColor) {
  const result = {
    sanMoves: [],
    firstMove: null,
    netMaterialGain: 0,
    biggestCapture: null, // { piece, square, value, san }
    endsInMate: false,
    mateSan: null,
    hasPromotion: false,
    hasFork: false,
    forkTargets: [],
  };
  if (!startFen || !pv || pv.length === 0) return result;

  try {
    const c = new Chess(startFen);
    const oppColor = attackerColor === 'w' ? 'b' : 'w';
    const startDiff =
      materialForColor(startFen, attackerColor) - materialForColor(startFen, oppColor);

    for (let i = 0; i < Math.min(pv.length, 6); i++) {
      const uci = pv[i];
      if (!uci || uci.length < 4) break;
      const mv = c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!mv) break;
      result.sanMoves.push(mv.san);
      if (i === 0) result.firstMove = mv;

      if (mv.color === attackerColor) {
        if (mv.captured) {
          const val = PIECE_VALUES[mv.captured] || 1;
          if (!result.biggestCapture || val > result.biggestCapture.value) {
            result.biggestCapture = {
              piece: mv.captured,
              square: mv.to,
              value: val,
              san: mv.san,
            };
          }
        }
        if (mv.promotion) result.hasPromotion = true;
        if (mv.san.endsWith('#')) {
          result.endsInMate = true;
          result.mateSan = mv.san;
        }

        // Detect fork/double-attack on move 0 or 2 (attacker's first/second move)
        if (i <= 2 && !result.hasFork) {
          const targets = detectForkTargets(c.fen(), mv.to, attackerColor);
          if (targets.length >= 2) {
            result.hasFork = true;
            result.forkTargets = targets;
          }
        }
      }
    }

    const endFen = c.fen();
    const endDiff = materialForColor(endFen, attackerColor) - materialForColor(endFen, oppColor);
    result.netMaterialGain = endDiff - startDiff;
  } catch {
    // ignore partial PV errors
  }

  return result;
}

function detectForkTargets(fen, attackerSq, attackerColor) {
  try {
    const parts = fen.split(' ');
    parts[1] = attackerColor;
    parts[3] = '-';
    const c = new Chess(parts.join(' '));
    const oppColor = attackerColor === 'w' ? 'b' : 'w';
    const moves = c.moves({ square: attackerSq, verbose: true });
    const targets = [];
    for (const m of moves) {
      if (!m.captured) continue;
      const val = PIECE_VALUES[m.captured] || 0;
      if (val >= 3) {
        targets.push(PIECE_NAMES_ES[m.captured] || 'una pieza');
      }
    }
    // Also check if opponent king is in check on the original fen
    const orig = new Chess(fen);
    if (orig.turn() === oppColor && orig.inCheck()) {
      targets.unshift('el rey');
    }
    return [...new Set(targets)].slice(0, 2);
  } catch {
    return [];
  }
}

export function classifyMove({
  moveObj,
  prevMoveObj = null,
  fenBefore,
  fenAfter,
  evalBefore,
  evalAfter,
  ply,
  bookPlies,
}) {
  const isWhite = moveObj.color === 'w';
  const sign = isWhite ? 1 : -1;
  const uciPlayed = moveObj.from + moveObj.to + (moveObj.promotion || '');

  // Inspect board context BEFORE the move (legal move count & check status)
  let legalMovesCount = 2;
  let wasInCheck = false;
  try {
    const boardBefore = new Chess(fenBefore);
    legalMovesCount = boardBefore.moves().length;
    wasInCheck = boardBefore.inCheck();
  } catch {
    // ignore
  }

  const bestLineBefore = evalBefore?.lines?.[0];
  const secondLineBefore = evalBefore?.lines?.[1];
  const bestLineAfter = evalAfter?.lines?.[0];

  const bestUci = bestLineBefore?.pv?.[0] || evalBefore?.bestMove || null;
  const bestSan = bestUci ? uciToSan(fenBefore, bestUci) : null;

  const cpBeforeMover = (bestLineBefore?.cpWhite ?? 0) * sign;
  const cpAfterMover = (bestLineAfter?.cpWhite ?? cpBeforeMover) * sign;
  const mateBeforeMover =
    bestLineBefore?.mateWhite != null ? bestLineBefore.mateWhite * sign : null;
  const mateAfterMover =
    bestLineAfter?.mateWhite != null ? bestLineAfter.mateWhite * sign : null;

  const winBefore = cpToWinProb(cpBeforeMover);
  const winAfter = cpToWinProb(cpAfterMover);
  const isTopMove = bestUci === uciPlayed;

  // If the player played the exact #1 engine move, depth-horizon noise should NEVER count as winLoss
  const winLoss = isTopMove ? 0 : Math.max(0, winBefore - winAfter);
  const cpLoss = isTopMove ? 0 : Math.max(0, cpBeforeMover - cpAfterMover);

  const cpSecondMover = secondLineBefore ? secondLineBefore.cpWhite * sign : null;
  const winSecond = cpSecondMover !== null ? cpToWinProb(cpSecondMover) : null;
  const gapToSecond = cpSecondMover !== null ? cpBeforeMover - cpSecondMover : 0;
  const winGapToSecond = winSecond !== null ? Math.max(0, winBefore - winSecond) : 0;

  // 1. FORCED MOVE DETECTION (only 1 legal move — can NEVER be Blunder, Great, or Brilliant!)
  if (legalMovesCount <= 1) {
    const explanation = `${moveObj.san} es la única jugada legal disponible en esta posición (movimiento forzado).`;
    return {
      classification: 'forced',
      meta: CLASSIFICATIONS.forced,
      accuracy: 100,
      winBefore,
      winAfter,
      winLoss: 0,
      cpLoss: 0,
      bestUci,
      bestSan,
      explanation,
    };
  }

  // Detect obvious recapture (capturing on the exact square the opponent just moved to, or trading equal/higher pieces)
  const pieceVal = PIECE_VALUES[moveObj.piece] || 0;
  const capturedVal = moveObj.captured ? PIECE_VALUES[moveObj.captured] || 0 : 0;
  const isRecaptureOnSameSq = !!(prevMoveObj && moveObj.captured && moveObj.to === prevMoveObj.to);
  const isEqualOrWinningTrade = capturedVal >= pieceVal && capturedVal > 0;

  // 2. CHESS.COM-CALIBRATED SACRIFICE DETECTION (for Brilliant !!)
  // A move is a genuine sacrifice if:
  // - Active sacrifice: we move a piece (val >= 3) with net risk >= 2 (NOT an equal/winning trade like Qxc2!)
  //   to a square where the opponent can capture it either undefended OR with a cheaper piece (e.g. Nd5!! attacked by c6 pawn).
  // - Passive sacrifice: we ignore a threat on ANOTHER valuable piece of ours (val >= 3) left hanging/under-attacked
  //   and play an attacking top move instead.
  // - Not already in a trivial +11.5 crushing blowout (unless it forces mate), and not losing after the sacrifice.
  const isMateSacrifice =
    mateAfterMover !== null && mateAfterMover > 0 && mateAfterMover <= 3 && pieceVal >= 3;

  const piecesOnBoard = fenBefore.split(' ')[0].replace(/[^pnbrqkPNBRQK]/g, '').length;
  const pastOpening = ply >= 6 || piecesOnBoard <= 26;

  let isTrueSacrifice = false;
  if (
    !isEqualOrWinningTrade &&
    !wasInCheck &&
    (cpBeforeMover < 1100 || isMateSacrifice) &&
    cpAfterMover >= -40 &&
    pastOpening
  ) {
    try {
      const boardAfter = new Chess(fenAfter);
      const allOppCaptures = boardAfter.moves({ verbose: true }).filter((m) => m.captured);

      // Case A: Active sacrifice on moveObj.to (e.g. Nd5!! attacked by c6, or Qb8+!! attacked by Nd7)
      if (pieceVal >= 3 && pieceVal - capturedVal >= 2) {
        const capsOnMoved = allOppCaptures.filter((m) => m.to === moveObj.to);
        if (capsOnMoved.length > 0) {
          const minAttacker = Math.min(...capsOnMoved.map((m) => PIECE_VALUES[m.piece] || 1));
          const defended = isSquareDefendedBy(fenAfter, moveObj.to, moveObj.color);
          if (!defended || minAttacker <= pieceVal - 2) {
            isTrueSacrifice = true;
          }
        }
      }

      // Case B: Passive sacrifice — ONLY when it is truly the #1 winning move with a clear gap
      // leaving another valuable piece (>= 3) hanging (avoids false random Brilliants!)
      if (
        !isTrueSacrifice &&
        isTopMove &&
        capturedVal === 0 &&
        cpBeforeMover < 600 &&
        winGapToSecond >= 12 &&
        gapToSecond >= 140
      ) {
        const otherHanging = allOppCaptures.some((m) => {
          if (m.to === moveObj.to) return false;
          const victimVal = PIECE_VALUES[m.captured] || 0;
          const attVal = PIECE_VALUES[m.piece] || 1;
          if (victimVal < 3) return false;
          const defended = isSquareDefendedBy(fenAfter, m.to, moveObj.color);
          return !defended || attVal <= victimVal - 2;
        });
        if (otherHanging) {
          isTrueSacrifice = true;
        }
      }
    } catch {
      // ignore
    }
  }

  // If player missed a mate-in-N but stayed completely winning (+5+), cap cpLoss to 220 so it penalizes fairly without crashing to 0%
  let effectiveCpLoss = cpLoss;
  if (mateBeforeMover !== null && mateBeforeMover > 0 && mateAfterMover === null && cpAfterMover >= 500) {
    effectiveCpLoss = Math.min(cpLoss, 220);
  }
  const accuracy = moveAccuracyFromLoss(winLoss, effectiveCpLoss, isTopMove);

  // 3. CHESS.COM-CALIBRATED CONTEXT-AWARE CLASSIFICATION
  let cls = 'good';

  // Brilliant (!!): genuine sacrifice that is #1, nearly equal to #1 (winLoss <= 2.8%),
  // OR stays completely winning (+4.0+ with winLoss <= 13%) while sacrificing real material (exact Chess.com Nd5!! rule!).
  const isBrilliantCandidate =
    isTrueSacrifice &&
    (isTopMove || (winLoss <= 2.8 && cpLoss <= 110) || (cpAfterMover >= 400 && winLoss <= 13.5)) &&
    (cpAfterMover >= 40 || isMateSacrifice || winGapToSecond >= 6);

  // Great Move (!): the ONLY move that maintains equality, punishes an opponent blunder, or wins cleanly.
  // Calibrated to Chess.com's win-probability gap (~11%+) instead of an overly high flat 160 cp cutoff.
  const isGreatCandidate =
    isTopMove &&
    !isRecaptureOnSameSq &&
    ply >= 5 &&
    cpAfterMover >= -100 &&
    (cpBeforeMover < 850 || (mateAfterMover !== null && mateAfterMover > 0 && mateAfterMover <= 4)) &&
    ((!isEqualOrWinningTrade && (winGapToSecond >= 11.0 || gapToSecond >= 125)) ||
      (isEqualOrWinningTrade && winGapToSecond >= 16.5 && gapToSecond >= 170));

  // Tricky Move (!?): Chess.com official definition — "An OK move (Good / Inaccuracy) that is difficult to play against."
  // Criteria:
  // - Objectively NOT the engine's #1 best move (good / excellent / inaccuracy / mild mistake, winLoss 1.5%–16.5%)
  // - Mover is NOT losing badly after it (cpAfterMover >= -230) and it's not a routine recapture
  // - Creates a concrete tactical threat (check, attacks high-value target or f2/f7, or sets a poisoned sacrifice/bait)
  // - Forces the opponent onto a narrow defensive tightrope: opponent's #1 vs #2 response gap is large
  //   (oppWinGap >= 13% or oppCpGap >= 165 cp; or >= 9.5% / 120 cp when offering a poisoned piece/bait)
  const secondLineAfter = evalAfter?.lines?.[1];
  let isTrickyCandidate = false;
  if (
    !isTopMove &&
    !isBrilliantCandidate &&
    !isGreatCandidate &&
    !isRecaptureOnSameSq &&
    !wasInCheck &&
    pastOpening &&
    winLoss >= 1.5 &&
    winLoss <= 16.5 &&
    cpAfterMover >= -230 &&
    mateAfterMover === null &&
    bestLineAfter &&
    secondLineAfter
  ) {
    const oppSign = -sign;
    const oppCpBest = (bestLineAfter.cpWhite ?? 0) * oppSign;
    const oppCpSecond = (secondLineAfter.cpWhite ?? 0) * oppSign;
    const oppCpGap = oppCpBest - oppCpSecond;
    const oppWinGap = Math.max(0, cpToWinProb(oppCpBest) - cpToWinProb(oppCpSecond));

    // Check concrete tactical threat / bait created by our move
    let posesConcreteThreat = moveObj.san.includes('+');
    let setsPoisonedBait = false;
    try {
      const bAfter = new Chess(fenAfter);
      // Opponent shouldn't just have 1 trivial legal move (that would be forced, not tricky)
      const oppLegalCount = bAfter.moves().length;
      if (oppLegalCount >= 4) {
        // Check if our moved piece or another piece is offered as poisoned bait
        const oppCaps = bAfter.moves({ verbose: true }).filter((m) => m.captured);
        const bestOppUci = bestLineAfter.pv?.[0] || '';
        const bestOppCapturesBait = oppCaps.some(
          (m) => m.from + m.to + (m.promotion || '') === bestOppUci && m.to === moveObj.to
        );
        // If opponent CAN capture our moved piece (or f7/f2) but their #1 move avoids capturing it, or it's a sharp trap
        const baitOnMoved = oppCaps.some((m) => m.to === moveObj.to && (PIECE_VALUES[moveObj.piece] || 1) >= 3);
        if (baitOnMoved && !bestOppCapturesBait) {
          setsPoisonedBait = true;
        }
        // Check if our moved piece directly attacks a key square (f2, f7, Queen, Rook, King)
        const parts = fenAfter.split(' ');
        parts[1] = moveObj.color;
        parts[3] = '-';
        const probe = new Chess(parts.join(' '));
        const attacks = probe.moves({ square: moveObj.to, verbose: true }).filter((m) => m.captured);
        const attacksKeyTarget = attacks.some(
          (m) =>
            (PIECE_VALUES[m.captured] || 1) >= 3 ||
            m.to === 'f2' ||
            m.to === 'f7'
        );
        if (attacksKeyTarget) {
          posesConcreteThreat = true;
        }

        // Check Trigger C (Counter-Attacking Trap — e.g. Traxler 4...Bc5!?):
        // In Stockfish's own #1 continuation, opponent takes the bait/target and our immediate counter-reply is a CHECK!
        let hasCounterCheckTrap = false;
        const pvA = bestLineAfter.pv || [];
        if (pvA.length >= 2 && pvA[0].length >= 4 && pvA[1].length >= 4) {
          try {
            const sim = new Chess(fenAfter);
            const mOpp = sim.move({
              from: pvA[0].slice(0, 2),
              to: pvA[0].slice(2, 4),
              promotion: pvA[0][4] || undefined,
            });
            const mCounter = mOpp
              ? sim.move({
                  from: pvA[1].slice(0, 2),
                  to: pvA[1].slice(2, 4),
                  promotion: pvA[1][4] || undefined,
                })
              : null;
            if (mOpp && mCounter && (mOpp.captured || mOpp.san.includes('+')) && mCounter.san.includes('+')) {
              hasCounterCheckTrap = true;
            }
          } catch {
            // ignore
          }
        }

        if (
          (posesConcreteThreat && (oppWinGap >= 12.5 || oppCpGap >= 160)) ||
          (setsPoisonedBait && (oppWinGap >= 8.5 || oppCpGap >= 110)) ||
          (attacksKeyTarget && hasCounterCheckTrap) ||
          (oppWinGap >= 18.0 && oppCpGap >= 220 && !moveObj.captured)
        ) {
          isTrickyCandidate = true;
        }
      }
    } catch {
      // ignore
    }
  }

  if (ply <= bookPlies && winLoss < 3.0) {
    cls = 'book';
  } else if (moveObj.san.endsWith('#')) {
    cls = 'best';
  } else if (isBrilliantCandidate) {
    cls = 'brilliant';
  } else if (isGreatCandidate) {
    cls = 'great';
  } else if (isTrickyCandidate) {
    cls = 'tricky';
  } else if (isTopMove || (winLoss <= 0.35 && cpLoss <= 12)) {
    // Also: if escaping check with an obvious forced recapture (e.g. Qxc2 taking a checking Queen), mark as Best (or Forced if only 1 safe move)
    cls = 'best';
  } else if (winLoss < 3.5) {
    cls = 'excellent';
  } else if (winLoss < 7.5 || (cpAfterMover >= 450 && cpBeforeMover >= 500)) {
    // If you are still completely winning (+4.5 or more), don't label a solid move as an inaccuracy!
    cls = 'good';
  } else if (winLoss < 13.0) {
    cls = 'inaccuracy';
  } else if (winLoss < 22.0) {
    if (
      (cpBeforeMover >= 250 && cpAfterMover >= -30 && cpAfterMover < 130) ||
      (mateBeforeMover !== null && mateBeforeMover > 0 && cpAfterMover >= 150)
    ) {
      cls = 'miss';
    } else {
      cls = 'mistake';
    }
  } else {
    if (cpBeforeMover >= 300 && cpAfterMover >= -40 && (mateAfterMover === null || mateAfterMover > 0)) {
      cls = 'miss';
    } else {
      cls = 'blunder';
    }
  }

  // 4. FORCED MATE OVERRIDES — ONLY if the player did NOT play the best move!
  if (!isTopMove) {
    // Allowed a forced mate when there was a non-mate defense
    if (mateBeforeMover === null && mateAfterMover !== null && mateAfterMover < 0 && cpBeforeMover > -650) {
      cls = 'blunder';
    }
    // Missed a forced mate and dropped to non-winning
    if (mateBeforeMover !== null && mateBeforeMover > 0 && mateAfterMover === null && cpAfterMover < 250) {
      cls = cpAfterMover >= 0 ? 'miss' : 'blunder';
    }
  }

  const refutationPv = bestLineAfter?.pv?.slice(0, 6) || [];
  const bestLinePv = bestLineBefore?.pv?.slice(0, 6) || [];

  const explanation = buildSpanishExplanation({
    cls,
    moveObj,
    bestSan,
    isTopMove,
    cpBeforeMover,
    cpAfterMover,
    mateBeforeMover,
    mateAfterMover,
    cpLoss,
    fenBefore,
    fenAfter,
    bestPv: bestLinePv,
    afterPv: refutationPv,
  });

  return {
    classification: cls,
    meta: CLASSIFICATIONS[cls],
    accuracy,
    winBefore,
    winAfter,
    winLoss,
    cpLoss,
    bestUci,
    bestSan,
    refutationPv,
    bestLinePv,
    explanation,
  };
}

function buildSpanishExplanation({
  cls,
  moveObj,
  bestSan,
  isTopMove,
  cpBeforeMover,
  cpAfterMover,
  mateBeforeMover,
  mateAfterMover,
  cpLoss,
  fenBefore,
  fenAfter,
  bestPv,
  afterPv,
}) {
  const san = moveObj.san;
  const moverColor = moveObj.color;
  const oppColor = moverColor === 'w' ? 'b' : 'w';
  const pieceEs = PIECE_NAMES_ES[moveObj.piece] || 'la pieza';
  const capturedEs = moveObj.captured ? PIECE_NAMES_ES[moveObj.captured] : null;

  // Analyze real tactical motifs on the actual Stockfish 19 PVs!
  const oppTactics = analyzePvTactics(fenAfter, afterPv, oppColor);
  const bestTactics = analyzePvTactics(fenBefore, bestPv, moverColor);
  const bestLineStr = bestTactics.sanMoves.slice(0, 4).join(' ') || bestSan || '';
  const oppLineStr = oppTactics.sanMoves.slice(0, 4).join(' ');

  if (san.endsWith('#')) {
    return `¡Jaque mate! ${san} remata la partida de forma definitiva.`;
  }

  if (cls === 'forced') {
    return `${san} es la única jugada legal disponible en esta posición (movimiento forzado).`;
  }

  if (cls === 'book') {
    return `${san} es una jugada teórica de apertura que sigue los principios clásicos de desarrollo y control del centro.`;
  }

  if (cls === 'brilliant') {
    const oppReply = oppTactics.firstMove;
    if (oppReply && oppReply.to === moveObj.to && oppTactics.sanMoves.length >= 2) {
      const followUp = oppTactics.sanMoves[1];
      if (mateAfterMover !== null && mateAfterMover > 0) {
        return `¡Jugada brillante! Sacrificas ${pieceEs} en ${moveObj.to}: si el rival acepta con ${oppReply.san}, rematas con ${followUp} hacia un jaque mate imparable en ${mateAfterMover}.`;
      }
      return `¡Jugada brillante! Sacrificas ${pieceEs} en ${moveObj.to}: si el rival captura con ${oppReply.san}, respondes ${followUp} logrando una ventaja decisiva.`;
    }
    if (oppReply) {
      return `¡Jugada brillante! Sacrificas ${pieceEs} en ${moveObj.to}: el rival ni siquiera puede aceptarlo sin perder de inmediato (su mejor defensa es ${oppReply.san}).`;
    }
    return `¡Jugada brillante! ${san} sacrifica ${pieceEs} con una idea táctica profunda que el rival no puede refutar.`;
  }

  if (cls === 'great') {
    if (mateAfterMover !== null && mateAfterMover > 0) {
      return `¡Jugada genial! ${san} era la única jugada que fuerza jaque mate en ${mateAfterMover} ${mateAfterMover === 1 ? 'jugada' : 'jugadas'}.`;
    }
    return `¡Jugada genial! ${san} era la única jugada precisa en esta posición crítica; cualquier otra alternativa cedía la iniciativa o material.`;
  }

  if (cls === 'tricky') {
    const oppReply = oppTactics.firstMove;
    const defenseHint = oppReply
      ? `el rival necesita encontrar la defensa precisa ${oppReply.san} para no caer en tu trampa`
      : 'obliga al rival a caminar por la cuerda floja para no perder ventaja';
    const bestNote = bestSan ? ` Aunque objetivamente ${bestSan} era más sólida,` : '';
    return `¡Jugada Tricky (!?)!${bestNote} ${san} plantea una celada muy incómoda: ${defenseHint}.`;
  }

  if (cls === 'best') {
    if (mateAfterMover !== null && mateAfterMover > 0) {
      return `${san} es la mejor jugada y mantiene un mate forzado en ${mateAfterMover} ${mateAfterMover === 1 ? 'jugada' : 'jugadas'}.`;
    }
    if (capturedEs) {
      return `${san} es la mejor jugada de Stockfish: captura ${capturedEs} rival en el momento óptimo.`;
    }
    if (moveObj.flags.includes('k') || moveObj.flags.includes('q')) {
      return `${san} es la mejor jugada: pone al rey a salvo y conecta las torres.`;
    }
    if (san.includes('+')) {
      return `${san} es la jugada más precisa, dando un jaque que mantiene la presión sobre el rival.`;
    }
    return `${san} coincide con la recomendación principal de Stockfish 19 y optimiza tu posición.`;
  }

  if (cls === 'excellent') {
    return `${san} es una jugada excelente, prácticamente igual de fuerte que ${bestSan || 'la principal del motor'}.`;
  }

  if (cls === 'good') {
    return bestSan && !isTopMove
      ? `${san} es una jugada sólida y jugable, aunque ${bestSan} era ligeramente más precisa.`
      : `${san} mantiene una posición razonable sin cometer errores graves.`;
  }

  // MISS: explain exactly what winning tactic was missed!
  if (cls === 'miss') {
    if (mateBeforeMover !== null && mateBeforeMover > 0) {
      return `Omisión: dejaste escapar un jaque mate forzado en ${mateBeforeMover} empezando con ${bestSan}${bestLineStr ? ` (${bestLineStr})` : ''}.`;
    }
    if (bestTactics.hasFork && bestTactics.firstMove) {
      return `Omisión: dejaste escapar un ataque doble con ${bestTactics.firstMove.san} atacando ${bestTactics.forkTargets.join(' y ')}.`;
    }
    if (bestTactics.netMaterialGain >= 3 && bestTactics.biggestCapture) {
      const capName = PIECE_NAMES_ES[bestTactics.biggestCapture.piece] || 'material';
      return `Omisión: con ${bestSan} ganabas ${capName} (en ${bestTactics.biggestCapture.square}) y tomabas ventaja decisiva.`;
    }
    if (bestTactics.hasPromotion) {
      return `Omisión: con ${bestSan} conseguías coronar tu peón con ventaja ganadora.`;
    }
    return `Omisión: ${san} deja escapar una gran oportunidad ganadora. Con ${bestSan || 'la jugada del motor'} tomabas ventaja decisiva${bestLineStr ? ` (${bestLineStr})` : ''}.`;
  }

  // BLUNDER / MISTAKE / INACCURACY: explain the EXACT refutation motif!
  if (mateAfterMover !== null && mateAfterMover < 0) {
    const m = Math.abs(mateAfterMover);
    const startPunish = oppTactics.firstMove ? ` empezando con ${oppTactics.firstMove.san}` : '';
    return `Error grave: ${san} permite al rival un jaque mate forzado en ${m} ${m === 1 ? 'jugada' : 'jugadas'}${startPunish}. Lo correcto era ${bestSan || 'defender el rey'}.`;
  }

  const pawnsLost = (cpLoss / 100).toFixed(1);

  if (cls === 'blunder' || cls === 'mistake') {
    const prefix = cls === 'blunder' ? 'Error grave' : 'Error';

    // 1. Direct hanging piece (especially if opponent immediately captures our piece!)
    if (oppTactics.firstMove?.captured && oppTactics.netMaterialGain >= 2) {
      const hungPiece = PIECE_NAMES_ES[oppTactics.firstMove.captured] || 'una pieza';
      const hungSq = oppTactics.firstMove.to;
      return `${prefix}: te dejas ${hungPiece} en ${hungSq}. El rival castiga de inmediato con ${oppTactics.firstMove.san} ganando material limpio. ${bestSan ? `Mejor era ${bestSan}.` : ''}`;
    }

    // 2. Opponent gets a fork / double attack
    if (oppTactics.hasFork && oppTactics.firstMove) {
      return `${prefix}: ${san} permite un ataque doble con ${oppTactics.firstMove.san} atacando ${oppTactics.forkTargets.join(' y ')}. ${bestSan ? `Con ${bestSan} lo evitabas.` : ''}`;
    }

    // 3. Opponent wins material in the tactical sequence
    if (oppTactics.netMaterialGain >= 2 && oppTactics.biggestCapture && oppTactics.firstMove) {
      const lostPiece = PIECE_NAMES_ES[oppTactics.biggestCapture.piece] || 'material';
      return `${prefix}: tras ${oppTactics.firstMove.san} el rival gana ${lostPiece} en la secuencia (${oppLineStr}). ${bestSan ? `La mejor jugada era ${bestSan}.` : ''}`;
    }

    // 4. Opponent promotes a pawn
    if (oppTactics.hasPromotion && oppTactics.firstMove) {
      return `${prefix}: ${san} permite al rival coronar un peón tras ${oppTactics.firstMove.san}. ${bestSan ? `Mejor era ${bestSan}.` : ''}`;
    }

    // 5. Positional / advantage collapse
    if (cls === 'blunder' && cpBeforeMover > 150 && cpAfterMover < -100) {
      return `Error grave decisivo: ${san} da la vuelta a la partida (-${pawnsLost}) y entrega la iniciativa tras ${oppLineStr || 'la respuesta rival'}. ${bestSan ? `Mejor era ${bestSan}.` : ''}`;
    }

    return `${prefix}: ${san} pierde ~${pawnsLost} puntos de valoración${oppTactics.firstMove ? ` frente a ${oppTactics.firstMove.san}` : ''}. ${bestSan ? `Stockfish prefería ${bestSan}.` : ''}`;
  }

  return `Imprecisión: ${san} cede una pequeña ventaja (-${pawnsLost}). ${bestSan ? `Una continuación más precisa era ${bestSan}.` : ''}`;
}

function computeSideAccuracy(items) {
  if (!items.length) return null;

  // Exclude trivial 1-legal-move forced moves so they don't artificially pad accuracy
  const scored = items.filter((it) => it.classification !== 'forced');
  const pool = scored.length > 0 ? scored : items;

  let weightedSum = 0;
  let weightTotal = 0;
  const winSeries = pool.map((it) => it.winBefore ?? 50);

  for (let i = 0; i < pool.length; i++) {
    const start = Math.max(0, i - 2);
    const end = Math.min(pool.length, i + 3);
    const slice = winSeries.slice(start, end);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length;
    const stdDev = Math.sqrt(variance);
    // Critical/volatile positions and blunders carry higher weight
    const weight = Math.max(
      0.5,
      Math.min(12, stdDev + (pool[i].winLoss || 0) * 0.45 + (pool[i].cpLoss || 0) * 0.008)
    );
    weightedSum += pool[i].accuracy * weight;
    weightTotal += weight;
  }
  const weightedMean = weightTotal > 0 ? weightedSum / weightTotal : 0;

  // Harmonic mean ensures real blunders & mistakes meaningfully pull down game accuracy
  let invSum = 0;
  for (const it of pool) {
    invSum += 1 / Math.max(4, it.accuracy);
  }
  const harmonicMean = pool.length / invSum;

  const combined = 0.4 * weightedMean + 0.6 * harmonicMean;
  return Math.max(0, Math.min(100, combined));
}

export function summarizeGame(moveAnalyses) {
  const emptyCounts = () => ({
    brilliant: 0,
    great: 0,
    tricky: 0,
    best: 0,
    excellent: 0,
    good: 0,
    forced: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  });

  const stats = {
    w: { items: [], counts: emptyCounts() },
    b: { items: [], counts: emptyCounts() },
  };

  for (const item of moveAnalyses) {
    if (!item || !item.color) continue;
    const bucket = stats[item.color];
    bucket.items.push(item);
    if (bucket.counts[item.classification] !== undefined) {
      bucket.counts[item.classification]++;
    }
  }

  return {
    whiteAccuracy: computeSideAccuracy(stats.w.items),
    blackAccuracy: computeSideAccuracy(stats.b.items),
    whiteCounts: stats.w.counts,
    blackCounts: stats.b.counts,
  };
}

/**
 * Inspect a single PV line from `fen` for the side to move (`moverColor`) to extract
 * human-understandable features: king exposure, checks suffered, material change, mate, promotion, counterplay.
 */
function inspectLineProfile(fen, pv, moverColor) {
  const oppColor = moverColor === 'w' ? 'b' : 'w';
  const prof = {
    firstSan: '',
    sanMoves: [],
    netMaterial: 0,
    kingMoves: 0,
    kingExposed: false,
    checksSuffered: 0,
    checksGiven: 0,
    givesMate: false,
    suffersMate: false,
    promotes: false,
    oppPromotes: false,
    sacrificesQueenOrRook: false,
  };
  if (!pv || pv.length === 0) return prof;

  try {
    const c = new Chess(fen);
    const startMat = materialForColor(fen, moverColor) - materialForColor(fen, oppColor);

    for (let i = 0; i < Math.min(pv.length, 7); i++) {
      const uci = pv[i];
      if (!uci || uci.length < 4) break;
      const mv = c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!mv) break;
      prof.sanMoves.push(mv.san);
      if (i === 0) {
        prof.firstSan = mv.san;
        if (
          (mv.piece === 'q' || mv.piece === 'r') &&
          (!mv.captured || PIECE_VALUES[mv.piece] - PIECE_VALUES[mv.captured] >= 2)
        ) {
          prof.sacrificesQueenOrRook = true;
        }
      }

      if (mv.color === moverColor) {
        if (mv.piece === 'k' && !mv.flags.includes('k') && !mv.flags.includes('q')) {
          prof.kingMoves++;
          const rank = parseInt(mv.to[1], 10);
          const fileIdx = 'abcdefgh'.indexOf(mv.to[0]);
          // Exposed if king walks into ranks 3..6 in central files b..g
          if (rank >= 3 && rank <= 6 && fileIdx >= 1 && fileIdx <= 6) {
            prof.kingExposed = true;
          }
        }
        if (mv.san.includes('+')) prof.checksGiven++;
        if (mv.san.endsWith('#')) prof.givesMate = true;
        if (mv.promotion) prof.promotes = true;
      } else {
        if (mv.san.includes('+')) prof.checksSuffered++;
        if (mv.san.endsWith('#')) prof.suffersMate = true;
        if (mv.promotion) prof.oppPromotes = true;
      }
    }

    const endFen = c.fen();
    const endMat = materialForColor(endFen, moverColor) - materialForColor(endFen, oppColor);
    prof.netMaterial = endMat - startMat;
  } catch {
    // ignore partial PV errors
  }

  return prof;
}

/**
 * Compare Stockfish 19's #1 and #2 recommended lines in clear, human Spanish.
 */
export function compareEngineLines(fen, line1, line2, formatEvalFn) {
  const turn = fen.split(' ')[1] || 'w';
  const sign = turn === 'w' ? 1 : -1;
  const sideEs = turn === 'w' ? 'Blancas' : 'Negras';

  const p1 = inspectLineProfile(fen, line1?.pv || [], turn);
  const p2 = inspectLineProfile(fen, line2?.pv || [], turn);

  const cp1 = (line1?.cpWhite ?? 0) * sign;
  const cp2 = (line2?.cpWhite ?? 0) * sign;
  const mate1 = line1?.mateWhite != null ? line1.mateWhite * sign : null;
  const mate2 = line2?.mateWhite != null ? line2.mateWhite * sign : null;
  const gapPawns = Math.abs(cp1 - cp2) / 100;

  const eval1Str = formatEvalFn ? formatEvalFn(line1) : `${(cp1 / 100).toFixed(1)}`;
  const eval2Str = formatEvalFn ? formatEvalFn(line2) : `${(cp2 / 100).toFixed(1)}`;

  const reasons = [];

  // Context: defending a bad position vs fighting for advantage
  const defendingBad = cp1 <= -200;

  if (mate1 !== null && mate1 > 0 && (mate2 === null || mate2 <= 0)) {
    reasons.push(
      `${p1.firstSan} fuerza un jaque mate en ${mate1} jugadas, mientras que ${p2.firstSan} deja escapar el remate.`
    );
  } else if (mate2 !== null && mate2 < 0 && (mate1 === null || mate1 >= 0)) {
    reasons.push(
      `${p2.firstSan} permite al rival un jaque mate forzado en ${Math.abs(mate2)}, mientras que ${p1.firstSan} evita el mate.`
    );
  } else if (p1.sacrificesQueenOrRook && p1.netMaterial <= -2 && defendingBad) {
    // Exact Qxf6 vs Ke7 scenario!
    if (p2.kingExposed || p2.kingMoves >= 2 || p2.checksSuffered > p1.checksSuffered) {
      reasons.push(
        `Aunque ${p1.firstSan} entrega material a primera vista, elimina una pieza atacante muy peligrosa y evita que tu rey quede expuesto en el centro tras ${p2.firstSan} (donde sufriría un ataque aún más demoledor).`
      );
    } else {
      reasons.push(
        `Ambas jugadas dejan una posición difícil, pero sacrificar con ${p1.firstSan} frena el ataque directo del rival y ofrece más contrajuego que ${p2.firstSan} (${gapPawns.toFixed(1)} puntos menos desfavorable).`
      );
    }
  } else if (p1.sacrificesQueenOrRook && cp1 >= 100) {
    reasons.push(
      `${p1.firstSan} es un sacrificio táctico muy fuerte: genera un ataque decisivo que ${p2.firstSan} no consigue.`
    );
  } else if (p2.kingExposed && !p1.kingExposed) {
    reasons.push(
      `Con ${p2.firstSan} tu rey queda muy expuesto en el centro del tablero; ${p1.firstSan} lo mantiene mucho más seguro.`
    );
  } else if (p1.netMaterial >= p2.netMaterial + 2) {
    const diffMat = p1.netMaterial - p2.netMaterial;
    reasons.push(
      `${p1.firstSan} consigue aproximadamente ${diffMat} puntos más de material en la variante principal que ${p2.firstSan}.`
    );
  } else if (p2.checksSuffered > p1.checksSuffered) {
    reasons.push(
      `${p2.firstSan} concede jaques y tiempos de ataque al rival; ${p1.firstSan} corta esa iniciativa.`
    );
  } else if (p1.promotes && !p2.promotes) {
    reasons.push(`${p1.firstSan} prepara la coronación del peón, algo que ${p2.firstSan} no logra.`);
  } else if (gapPawns < 0.35) {
    reasons.push(
      `${p1.firstSan} (${eval1Str}) y ${p2.firstSan} (${eval2Str}) son prácticamente igual de fuertes; Stockfish prefiere ligeramente ${p1.firstSan} por actividad de piezas.`
    );
  } else if (defendingBad) {
    reasons.push(
      `La posición es complicada para ${sideEs}, pero ${p1.firstSan} (${eval1Str}) ofrece mejor resistencia que ${p2.firstSan} (${eval2Str}), ahorrando ~${gapPawns.toFixed(1)} puntos de desventaja.`
    );
  } else {
    reasons.push(
      `${p1.firstSan} (${eval1Str}) mantiene ~${gapPawns.toFixed(1)} puntos más de ventaja que ${p2.firstSan} (${eval2Str}) gracias a una continuación más activa y precisa.`
    );
  }

  return {
    title: `⚖️ ¿Por qué ${p1.firstSan} mejor que ${p2.firstSan}?`,
    summary: reasons.join(' '),
    move1San: p1.firstSan,
    move2San: p2.firstSan,
    eval1Str,
    eval2Str,
    line1Moves: p1.sanMoves.slice(0, 5).join(' '),
    line2Moves: p2.sanMoves.slice(0, 5).join(' '),
  };
}

/**
 * Compute Chess.com-style Visual Game Review annotations (colored move squares,
 * coral-red tactical target highlights, amber threat/sacrifice arrows, green "better move"
 * arrows, and sky-blue opponent refutation arrows).
 */
export function computeVisualAnnotations({ fenBefore, fenAfter, moveObj, cls }) {
  const highlights = [];
  const arrows = [];
  const legend = [];
  if (!moveObj || !cls) return { highlights, arrows, legend };

  const id = cls.classification;
  const CORAL_RED = 'rgba(244, 107, 90, 0.68)';
  const AMBER_ARROW = '#f5a623';
  const GREEN_ARROW = '#81b64c';
  const BLUE_ARROW = '#38bdf8';

  const seenSq = new Set();
  const addHighlight = (square, color) => {
    if (!square || seenSq.has(square)) return;
    seenSq.add(square);
    highlights.push({ square, color });
  };

  // 1. Classification-colored origin & destination squares (exact Chess.com Visual Review palette)
  if (id === 'brilliant') {
    addHighlight(moveObj.from, 'rgba(38, 194, 163, 0.56)');
    addHighlight(moveObj.to, 'rgba(78, 224, 200, 0.72)');
  } else if (id === 'great') {
    addHighlight(moveObj.from, 'rgba(92, 139, 176, 0.45)');
    addHighlight(moveObj.to, 'rgba(92, 139, 176, 0.70)');
  } else if (id === 'tricky') {
    addHighlight(moveObj.from, 'rgba(168, 85, 247, 0.42)');
    addHighlight(moveObj.to, 'rgba(168, 85, 247, 0.72)');
  } else if (id === 'best' || id === 'excellent' || id === 'good') {
    addHighlight(moveObj.from, 'rgba(129, 182, 76, 0.34)');
    addHighlight(moveObj.to, 'rgba(129, 182, 76, 0.60)');
  } else if (id === 'book') {
    addHighlight(moveObj.from, 'rgba(168, 136, 101, 0.36)');
    addHighlight(moveObj.to, 'rgba(168, 136, 101, 0.56)');
  } else if (id === 'inaccuracy') {
    addHighlight(moveObj.from, 'rgba(247, 198, 49, 0.36)');
    addHighlight(moveObj.to, 'rgba(247, 198, 49, 0.60)');
  } else if (id === 'mistake') {
    addHighlight(moveObj.from, 'rgba(230, 145, 44, 0.40)');
    addHighlight(moveObj.to, 'rgba(230, 145, 44, 0.68)');
  } else if (id === 'blunder' || id === 'miss') {
    addHighlight(moveObj.from, 'rgba(244, 107, 90, 0.44)');
    addHighlight(moveObj.to, 'rgba(244, 107, 90, 0.76)');
  }

  // Helper: find enemy pieces attacked by `square` after the move (safe turn-flip check)
  const getTargetsAttackedBySquare = (fen, attackerSq, moverColor) => {
    try {
      const parts = fen.split(' ');
      parts[1] = moverColor;
      parts[3] = '-';
      const probe = new Chess(parts.join(' '));
      return probe
        .moves({ square: attackerSq, verbose: true })
        .filter((m) => m.captured)
        .sort((a, b) => (PIECE_VALUES[b.captured] || 1) - (PIECE_VALUES[a.captured] || 1));
    } catch {
      return [];
    }
  };

  // Helper: find opponent pieces that can capture `square` right now
  const getOpponentCapturers = (fen, targetSq) => {
    try {
      const c = new Chess(fen);
      return c
        .moves({ verbose: true })
        .filter((m) => m.to === targetSq && m.captured)
        .sort((a, b) => (PIECE_VALUES[a.piece] || 1) - (PIECE_VALUES[b.piece] || 1));
    } catch {
      return [];
    }
  };

  const isBadMove = id === 'blunder' || id === 'mistake' || id === 'miss' || id === 'inaccuracy';

  // 2A. BRILLIANT MOVE: amber arrow from opponent's capturer showing the sacrifice + coral target attacked
  if (id === 'brilliant') {
    const capturers = getOpponentCapturers(fenAfter, moveObj.to);
    if (capturers.length > 0) {
      const cap = capturers[0];
      arrows.push({
        from: cap.from,
        to: moveObj.to,
        color: AMBER_ARROW,
        opacity: 0.9,
        width: 17,
        animated: true,
      });
      legend.push({ color: AMBER_ARROW, label: 'Sacrificio táctico' });
    }
    const targets = getTargetsAttackedBySquare(fenAfter, moveObj.to, moveObj.color);
    if (targets.length > 0) {
      addHighlight(targets[0].to, CORAL_RED);
      if (capturers.length === 0) {
        arrows.push({
          from: moveObj.to,
          to: targets[0].to,
          color: AMBER_ARROW,
          opacity: 0.88,
          width: 16,
          animated: true,
        });
        legend.push({ color: AMBER_ARROW, label: `Amenaza en ${targets[0].to}` });
      }
    }
    return { highlights, arrows, legend };
  }

  // 2A-2. TRICKY MOVE (!?): purple arrow showing the trap/threat + sky-blue arrow showing the rival's narrow defense
  if (id === 'tricky') {
    const PURPLE_ARROW = '#a855f7';
    const targets = getTargetsAttackedBySquare(fenAfter, moveObj.to, moveObj.color);
    if (targets.length > 0) {
      addHighlight(targets[0].to, CORAL_RED);
      arrows.push({
        from: moveObj.to,
        to: targets[0].to,
        color: PURPLE_ARROW,
        opacity: 0.92,
        width: 17,
        animated: true,
      });
      legend.push({ color: PURPLE_ARROW, label: `Trampa en ${targets[0].to}` });
    }
    const refUci = cls.refutationPv?.[0];
    if (refUci && refUci.length >= 4) {
      const rFrom = refUci.slice(0, 2);
      const rTo = refUci.slice(2, 4);
      arrows.push({
        from: rFrom,
        to: rTo,
        color: BLUE_ARROW,
        opacity: 0.86,
        width: 16,
        animated: true,
      });
      try {
        const cAfter = new Chess(fenAfter);
        const refMv = cAfter.move({ from: rFrom, to: rTo, promotion: refUci[4] || undefined });
        if (refMv) {
          legend.push({ color: BLUE_ARROW, label: `Defensa rival: ${refMv.san}` });
        }
      } catch {
        // ignore
      }
    }
    return { highlights, arrows, legend };
  }

  // 2B. BLUNDER / MISTAKE / MISS / INACCURACY:
  //     - Green arrow: the BETTER move from fenBefore (e.g. Nf7 -> g5)
  //     - Sky-blue arrow: opponent's punishing refutation from fenAfter (e.g. Ra1 -> e1)
  //     - Coral red highlights on blundering piece + weakness/target square
  if (isBadMove) {
    const bestUci = cls.bestLinePv?.[0];
    if (bestUci && bestUci.length >= 4) {
      const bFrom = bestUci.slice(0, 2);
      const bTo = bestUci.slice(2, 4);
      if (bFrom !== moveObj.from || bTo !== moveObj.to) {
        arrows.push({
          from: bFrom,
          to: bTo,
          color: GREEN_ARROW,
          opacity: 0.92,
          width: 18,
          animated: true,
        });
        legend.push({ color: GREEN_ARROW, label: `Mejor: ${cls.bestSan || `${bFrom}→${bTo}`}` });
      }
    }

    const refUci = cls.refutationPv?.[0];
    if (refUci && refUci.length >= 4) {
      const rFrom = refUci.slice(0, 2);
      const rTo = refUci.slice(2, 4);
      arrows.push({
        from: rFrom,
        to: rTo,
        color: BLUE_ARROW,
        opacity: 0.88,
        width: 17,
        animated: true,
      });
      // Highlight the square the refutation attacks/lands on if it's a capture or check target
      try {
        const cAfter = new Chess(fenAfter);
        const refMv = cAfter.move({ from: rFrom, to: rTo, promotion: refUci[4] || undefined });
        if (refMv) {
          legend.push({ color: BLUE_ARROW, label: `Castigo rival: ${refMv.san}` });
          if (refMv.captured) {
            addHighlight(rTo, CORAL_RED);
          } else {
            // Highlight the most valuable piece of the blunderer that the refutation now attacks
            const attackedByRef = getTargetsAttackedBySquare(cAfter.fen(), rTo, refMv.color);
            if (attackedByRef.length > 0) {
              addHighlight(attackedByRef[0].to, CORAL_RED);
            }
          }
        }
      } catch {
        // ignore
      }
    }
    return { highlights, arrows, legend };
  }

  // 2C. BEST / GREAT / EXCELLENT:
  //     Highlight the strongest enemy target directly attacked by the moved piece in coral red
  //     + amber arrow from moveObj.to -> target (exact Chess.com f5 -> e6 style!)
  if (id === 'best' || id === 'great' || id === 'excellent') {
    const targets = getTargetsAttackedBySquare(fenAfter, moveObj.to, moveObj.color);
    if (targets.length > 0) {
      const primary = targets[0];
      addHighlight(primary.to, CORAL_RED);
      arrows.push({
        from: moveObj.to,
        to: primary.to,
        color: AMBER_ARROW,
        opacity: 0.9,
        width: 17,
        animated: true,
      });
      legend.push({ color: AMBER_ARROW, label: `Ataca ${primary.to}` });

      // If it's a fork (attacks 2+ pieces/pawns), highlight the second target in coral red too!
      if (targets.length > 1) {
        addHighlight(targets[1].to, CORAL_RED);
      }
    }
  }

  return { highlights, arrows, legend };
}
