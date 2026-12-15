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
  const gapToSecond = cpSecondMover !== null ? cpBeforeMover - cpSecondMover : 0;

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

  // 2. TRUE SACRIFICE DETECTION (for Brilliant !!)
  // A move is ONLY a genuine sacrifice if:
  // - We risk MORE material than we just captured (pieceVal >= 3 and pieceVal - capturedVal >= 2)
  // - It is NOT an equal/winning trade (e.g. Qxc2 taking a Queen is a Queen trade, NEVER a sacrifice!)
  // - Opponent can actually capture our moved piece on `moveObj.to`
  // - Either the square is undefended by us, OR opponent can capture with a cheaper piece
  // - We weren't already completely crushing (cpBeforeMover < 550) and aren't losing after (cpAfterMover >= 20)
  // - The move actually matters (gapToSecond >= 75 cp or turns the game)
  const isMateSacrifice =
    mateAfterMover !== null && mateAfterMover > 0 && mateAfterMover <= 2 && pieceVal >= 5;

  let isTrueSacrifice = false;
  if (
    pieceVal >= 3 &&
    pieceVal - capturedVal >= 2 &&
    !isEqualOrWinningTrade &&
    !wasInCheck &&
    (cpBeforeMover < 550 || isMateSacrifice) &&
    cpAfterMover >= 20
  ) {
    try {
      const boardAfter = new Chess(fenAfter);
      const oppCaptures = boardAfter
        .moves({ verbose: true })
        .filter((m) => m.to === moveObj.to && m.captured);
      if (oppCaptures.length > 0) {
        const minAttacker = Math.min(...oppCaptures.map((m) => PIECE_VALUES[m.piece] || 1));
        const defended = isSquareDefendedBy(fenAfter, moveObj.to, moveObj.color);
        if (!defended || minAttacker <= pieceVal - 2) {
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

  // 3. CONTEXT-AWARE CLASSIFICATION
  let cls = 'good';

  if (ply <= bookPlies && winLoss < 3.0) {
    cls = 'book';
  } else if (moveObj.san.endsWith('#')) {
    cls = 'best';
  } else if (
    isTopMove &&
    isTrueSacrifice &&
    gapToSecond >= 75 &&
    ply > 6
  ) {
    cls = 'brilliant';
  } else if (
    isTopMove &&
    !isRecaptureOnSameSq &&
    !isEqualOrWinningTrade &&
    gapToSecond >= 160 &&
    cpBeforeMover < 500 &&
    cpAfterMover >= -80 &&
    ply > 5
  ) {
    cls = 'great';
  } else if (isTopMove || (winLoss <= 0.35 && cpLoss <= 12)) {
    // Also: if escaping check with an obvious forced recapture (e.g. Qxc2 taking a checking Queen), mark as Best (or Forced if only 1 safe move)
    cls = 'best';
  } else if (winLoss < 3.5) {
    cls = 'excellent';
  } else if (winLoss < 7.5 || (cpAfterMover >= 550 && cpBeforeMover >= 600)) {
    // If you are still completely winning (+5.5 or more), don't label a solid move as an error!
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
