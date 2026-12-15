// Infinite Procedural Endgame, Opposition & Stalemate-Avoidance Generators
// Every generated position is validated with chess.js (legal, not already checkmate/stalemate/in-check-wrong-turn)
// and played live against Stockfish 19!

import { Chess } from '../vendor/chess.mjs';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sq(fileIdx, rankNum) {
  return FILES[fileIdx] + String(rankNum);
}

function kingDist(f1, r1, f2, r2) {
  return Math.max(Math.abs(f1 - f2), Math.abs(r1 - r2));
}

function buildFenFromPieces(pieces, turn = 'w') {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const p of pieces) {
    const f = FILES.indexOf(p.square[0]);
    const r = 8 - parseInt(p.square[1], 10);
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    if (board[r][f]) return null; // collision
    board[r][f] = p.code; // e.g. 'K', 'k', 'P', 'Q', 'R', 'B', 'N'
  }
  const rows = board.map((row) => {
    let str = '';
    let empty = 0;
    for (const cell of row) {
      if (!cell) empty++;
      else {
        if (empty) {
          str += empty;
          empty = 0;
        }
        str += cell;
      }
    }
    if (empty) str += empty;
    return str;
  });
  return `${rows.join('/')} ${turn} - - 0 1`;
}

function validatePlayableFen(fen) {
  if (!fen) return false;
  try {
    const c = new Chess(fen);
    if (c.isGameOver()) return false;
    // Also ensure opponent is NOT currently in check (illegal FEN for side to move)
    const parts = fen.split(' ');
    const oppTurn = parts[1] === 'w' ? 'b' : 'w';
    parts[1] = oppTurn;
    const opp = new Chess(parts.join(' '));
    if (opp.inCheck()) return false;
    return c.moves().length > 0;
  } catch {
    return false;
  }
}

// ===================================================================
// 1. GENERATOR: GANAR LA OPOSICIÓN (Rey + Peón vs Rey)
// ===================================================================
function generateOpposition() {
  const variant = pick(['direct', 'distant', 'key-squares', 'flanking']);

  for (let attempt = 0; attempt < 40; attempt++) {
    // Use non-rook files (b..g => 1..6) so the endgame is genuinely winnable via opposition
    const pf = randInt(1, 6);

    if (variant === 'direct') {
      // Classic direct opposition: White King ahead of pawn on rank 5 or 6, Black King 2 ranks ahead
      const pr = pick([4, 5]);
      const wkR = pr + 1;
      const bkR = Math.min(8, wkR + 2);
      const bkF = pick([pf, Math.max(0, pf - 1), Math.min(7, pf + 1)]);
      const fen = buildFenFromPieces([
        { square: sq(pf, pr), code: 'P' },
        { square: sq(pf, wkR), code: 'K' },
        { square: sq(bkF, bkR), code: 'k' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Oposición directa y flanqueo',
          goal: 'Gana la oposición o flanquea al rey negro para coronar tu peón sin ahogar.',
          tip: 'Si tu rey está en la 6ª fila delante del peón, ganas siempre. En la 5ª, busca tomar la oposición frente al rey rival.',
        };
      }
    } else if (variant === 'distant') {
      // Distant opposition: Pawn on rank 2 or 3, White King on rank 3/4, Black King on rank 6/7
      const pr = pick([2, 3]);
      const wkR = pr + 1;
      const wkF = pick([pf, Math.max(1, pf - 1), Math.min(6, pf + 1)]);
      const bkR = pick([6, 7]);
      const bkF = pick([pf, Math.max(0, pf - 1), Math.min(7, pf + 1)]);
      if (kingDist(wkF, wkR, bkF, bkR) < 2) continue;
      const fen = buildFenFromPieces([
        { square: sq(pf, pr), code: 'P' },
        { square: sq(wkF, wkR), code: 'K' },
        { square: sq(bkF, bkR), code: 'k' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Oposición a distancia y casillas clave',
          goal: 'Lleva tu rey por delante del peón para conquistar las casillas críticas y coronar.',
          tip: 'No empujes el peón antes de tiempo: primero avanza el rey para ganar la oposición.',
        };
      }
    } else if (variant === 'flanking') {
      // White king slightly beside the pawn, Black king blocking
      const pr = pick([4, 5]);
      const sideOffset = pick([-1, 1]);
      const wkF = pf + sideOffset;
      const wkR = pr;
      const bkR = Math.min(8, pr + 2);
      const bkF = pf;
      if (wkF < 0 || wkF > 7 || kingDist(wkF, wkR, bkF, bkR) < 2) continue;
      const fen = buildFenFromPieces([
        { square: sq(pf, pr), code: 'P' },
        { square: sq(wkF, wkR), code: 'K' },
        { square: sq(bkF, bkR), code: 'k' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Flanqueo para coronar',
          goal: 'Rodea al rey negro por el flanco para expulsarlo de delante de tu peón y coronar.',
          tip: 'Usa la diagonal delante de tu peón para forzar al rey negro a ceder terreno.',
        };
      }
    } else {
      // Key squares: Pawn on 4th, White King on 5th offset by 1, Black King on 7th
      const pr = 4;
      const wkF = Math.max(0, Math.min(7, pf + pick([-1, 0, 1])));
      const bkF = Math.max(0, Math.min(7, pf + pick([-1, 0, 1])));
      const fen = buildFenFromPieces([
        { square: sq(pf, pr), code: 'P' },
        { square: sq(wkF, 5), code: 'K' },
        { square: sq(bkF, 7), code: 'k' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Dominio de las 3 casillas clave',
          goal: 'Controla las casillas clave delante del peón y corona contra Stockfish 19.',
          tip: 'Las 3 casillas clave de un peón en 4ª fila están dos filas por delante (6ª fila). ¡Conquístalas con tu rey!',
        };
      }
    }
  }
  return {
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    side: 'w',
    subtitle: 'Oposición clásica',
    goal: 'Gana la oposición y corona el peón.',
    tip: 'Coloca tu rey en d6 o f6 para abrir paso al peón.',
  };
}

// ===================================================================
// 2. GENERATOR: EVITAR EL AHOGADO (STALEMATE) CON PIEZAS COMPLEJAS
// ===================================================================
function generateAvoidStalemate() {
  const patterns = ['queen-bishop-pawn', 'rook-knight-pawns', 'queen-knight', 'rook-bishop-pawn', 'two-rooks-trap'];
  const chosen = pick(patterns);

  for (let attempt = 0; attempt < 60; attempt++) {
    const mirror = Math.random() < 0.5;
    const f = (idx) => (mirror ? 7 - idx : idx);

    let pieces = [];
    let subtitle = '';
    let tip = '';

    if (chosen === 'queen-bishop-pawn') {
      // Cornered Black king on h8/a8, White has Q + B + Pawn (high stalemate risk!)
      const qF = randInt(2, 5);
      const qR = randInt(4, 6);
      const bF = randInt(1, 5);
      const bR = randInt(2, 5);
      const pF = f(6);
      const pR = pick([5, 6]);
      pieces = [
        { square: sq(f(7), 8), code: 'k' },
        { square: sq(f(5), 6), code: 'K' },
        { square: sq(f(qF), qR), code: 'Q' },
        { square: sq(f(bF), bR), code: 'B' },
        { square: sq(pF, pR), code: 'P' },
      ];
      subtitle = 'Dama + Alfil + Peón sin ahogar';
      tip = '¡Cuidado con las diagonales del alfil y la dama! Antes de mover, comprueba que das jaque o dejas una casilla libre al rey negro.';
    } else if (chosen === 'rook-knight-pawns') {
      // Cornered Black king + blocked pawn, White has R + N + P
      const rF = randInt(1, 5);
      const rR = randInt(3, 6);
      const nF = randInt(3, 6);
      const nR = randInt(4, 6);
      pieces = [
        { square: sq(f(7), 8), code: 'k' },
        { square: sq(f(5), 6), code: 'K' },
        { square: sq(f(rF), rR), code: 'R' },
        { square: sq(f(nF), nR), code: 'N' },
        { square: sq(f(7), 6), code: 'P' },
        { square: sq(f(7), 7), code: 'p' },
      ];
      subtitle = 'Torre + Caballo + Peón bloqueado';
      tip = 'El peón negro está bloqueado: si quitas todas las casillas al rey sin dar jaque, será ahogado. Coordina Torre y Caballo con jaques.';
    } else if (chosen === 'queen-knight') {
      // Queen + Knight vs cornered King
      const qF = randInt(2, 5);
      const qR = randInt(3, 6);
      const nF = randInt(3, 5);
      const nR = randInt(4, 6);
      pieces = [
        { square: sq(f(7), 8), code: 'k' },
        { square: sq(f(5), 5), code: 'K' },
        { square: sq(f(qF), qR), code: 'Q' },
        { square: sq(f(nF), nR), code: 'N' },
      ];
      subtitle = 'Dama + Caballo contra Rey en esquina';
      tip = 'Con Dama y Caballo es facilísimo ahogar sin querer. Prioriza jugadas con jaque o acerca tu rey con calma.';
    } else if (chosen === 'rook-bishop-pawn') {
      // Rook + Bishop + Pawn vs King near edge
      const rF = randInt(0, 4);
      const rR = randInt(4, 7);
      const bF = randInt(2, 5);
      const bR = randInt(2, 5);
      pieces = [
        { square: sq(f(7), 8), code: 'k' },
        { square: sq(f(5), 6), code: 'K' },
        { square: sq(f(rF), rR), code: 'R' },
        { square: sq(f(bF), bR), code: 'B' },
        { square: sq(f(6), 5), code: 'P' },
      ];
      subtitle = 'Torre + Alfil + Peón (cuidado con el ahogado)';
      tip = 'Vigila la diagonal del alfil: un avance descuidado del peón o de la torre puede ahogar al rey negro.';
    } else {
      // Queen + Rook vs King on back rank with blocked pawn
      const qF = randInt(1, 5);
      const qR = randInt(3, 5);
      const rF = randInt(0, 4);
      const rR = randInt(2, 6);
      pieces = [
        { square: sq(f(7), 8), code: 'k' },
        { square: sq(f(5), 5), code: 'K' },
        { square: sq(f(qF), qR), code: 'Q' },
        { square: sq(f(rF), rR), code: 'R' },
        { square: sq(f(6), 6), code: 'P' },
      ];
      subtitle = 'Dama + Torre + Peón (remate limpio)';
      tip = 'Tienes material de sobra: da jaques precisos hacia el mate y no encierres al rey sin darle jaque.';
    }

    const fen = buildFenFromPieces(pieces, 'w');
    if (validatePlayableFen(fen)) {
      return {
        fen,
        side: 'w',
        subtitle,
        goal: 'Da jaque mate a Stockfish 19 evitando cualquier trampa de ahogado (Stalemate).',
        tip,
      };
    }
  }

  return {
    fen: '7k/7p/5K1P/8/4Q3/3B4/8/8 w - - 0 1',
    side: 'w',
    subtitle: 'Dama + Alfil + Peón sin ahogar',
    goal: 'Remata con jaque mate evitando el ahogado.',
    tip: 'Cada jugada debe dar jaque o dejarle al rey negro una casilla de escape.',
  };
}

// ===================================================================
// 3. GENERATOR: FINALES DE TORRE (Lucena / Corte de Rey / Mate de Torre)
// ===================================================================
function generateRookEndgame() {
  const mode = pick(['lucena', 'rook-cutoff', 'rook-mate']);

  for (let attempt = 0; attempt < 50; attempt++) {
    if (mode === 'lucena') {
      // Classic Lucena position on random central file (c..f)
      const pf = randInt(2, 5);
      const wrF = pf + (pf <= 3 ? 2 : -2);
      const brF = pf + (pf <= 3 ? -1 : 1);
      const bkF = pf + (pf <= 3 ? -2 : 2);
      if (bkF < 0 || bkF > 7 || wrF < 0 || wrF > 7 || brF < 0 || brF > 7) continue;
      const fen = buildFenFromPieces([
        { square: sq(pf, 7), code: 'P' },
        { square: sq(pf, 8), code: 'K' },
        { square: sq(wrF, 1), code: 'R' },
        { square: sq(bkF, 7), code: 'k' },
        { square: sq(brF, 2), code: 'r' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Posición de Lucena (Construir el puente)',
          goal: 'Saca tu rey de delante del peón usando la técnica del puente en la 4ª fila y corona.',
          tip: 'Empieza expulsando al rey enemigo con jaque de torre y luego lleva tu torre a la 4ª fila para cubrir los jaques.',
        };
      }
    } else if (mode === 'rook-cutoff') {
      const pf = randInt(1, 6);
      const wkR = 5;
      const bkF = pf <= 3 ? pf + 3 : pf - 3;
      const wrF = pf <= 3 ? pf + 1 : pf - 1;
      if (bkF < 0 || bkF > 7) continue;
      const fen = buildFenFromPieces([
        { square: sq(pf, 4), code: 'P' },
        { square: sq(pf, wkR), code: 'K' },
        { square: sq(wrF, 2), code: 'R' },
        { square: sq(bkF, 7), code: 'k' },
        { square: sq(pf, 8), code: 'r' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Rey cortado en final de Torres',
          goal: 'Mantén al rey negro cortado con tu torre y acompaña tu peón hasta coronar.',
          tip: 'Tu torre debe impedir que el rey negro cruce hacia tu peón mientras tu rey avanza.',
        };
      }
    } else {
      // King + Rook vs King from random center coordinates
      const bkF = randInt(2, 5);
      const bkR = randInt(4, 6);
      const wkF = randInt(1, 6);
      const wkR = randInt(2, 4);
      const rF = randInt(0, 7);
      const rR = randInt(1, 3);
      if (kingDist(wkF, wkR, bkF, bkR) < 2) continue;
      const fen = buildFenFromPieces([
        { square: sq(bkF, bkR), code: 'k' },
        { square: sq(wkF, wkR), code: 'K' },
        { square: sq(rF, rR), code: 'R' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Mate de Rey y Torre vs Rey',
          goal: 'Reduce la caja del rey enemigo con tu torre y acércale tu rey para dar mate en el borde.',
          tip: 'Corta al rey con la torre, toma la oposición con tu rey y da jaque para empujarlo hacia atrás.',
        };
      }
    }
  }

  return {
    fen: '4K3/2k1P3/8/8/8/8/3r4/6R1 w - - 0 1',
    side: 'w',
    subtitle: 'Posición de Lucena',
    goal: 'Construye el puente y corona tu peón.',
    tip: 'Da jaque lateral con la torre para alejar al rey negro y sube la torre a la 4ª fila.',
  };
}

// ===================================================================
// 4. GENERATOR: MATES CLÁSICOS Y COMPLEJOS (Dama vs Peón 7ª, 2 Alfiles, Alfil+Caballo)
// ===================================================================
function generateComplexMates() {
  const sub = pick(['two-bishops', 'queen-vs-pawn7', 'bishop-knight']);

  for (let attempt = 0; attempt < 50; attempt++) {
    if (sub === 'two-bishops') {
      const bkF = randInt(2, 5);
      const bkR = randInt(5, 7);
      const wkF = randInt(2, 5);
      const wkR = randInt(2, 4);
      if (kingDist(wkF, wkR, bkF, bkR) < 2) continue;
      // Ensure opposite-colored bishops
      const b1F = randInt(0, 7);
      const b1R = randInt(1, 3);
      const b2F = randInt(0, 7);
      const b2R = randInt(1, 3);
      if ((b1F + b1R) % 2 === (b2F + b2R) % 2) continue;
      const fen = buildFenFromPieces([
        { square: sq(bkF, bkR), code: 'k' },
        { square: sq(wkF, wkR), code: 'K' },
        { square: sq(b1F, b1R), code: 'B' },
        { square: sq(b2F, b2R), code: 'B' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Mate con Dos Alfiles',
          goal: 'Empuja al rey negro hacia una esquina coordinando tus dos alfiles en diagonales adyacentes.',
          tip: 'Coloca tus dos alfiles lado a lado creando una barrera diagonal impenetrable y acerca tu rey.',
        };
      }
    } else if (sub === 'queen-vs-pawn7') {
      // Queen + King vs Pawn on 2nd rank (7th for Black!) on non-rook/non-bishop file (e.g. d or e) so White wins!
      const pf = pick([3, 4]);
      const bkF = pf + pick([-1, 1]);
      const wkF = randInt(0, 7);
      const wkR = randInt(4, 6);
      const qF = randInt(0, 7);
      const qR = randInt(5, 8);
      if (kingDist(wkF, wkR, bkF, 2) < 2) continue;
      const fen = buildFenFromPieces([
        { square: sq(pf, 2), code: 'p' },
        { square: sq(bkF, 2), code: 'k' },
        { square: sq(wkF, wkR), code: 'K' },
        { square: sq(qF, qR), code: 'Q' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Dama vs Peón en 7ª fila',
          goal: 'Frena la coronación obligando al rey negro a colocarse delante de su peón y acerca tu rey.',
          tip: 'Da jaques hasta forzar al rey negro a ocupar la casilla de coronación; en ese turno gratis, acerca tu rey.',
        };
      }
    } else {
      // Famous Bishop + Knight checkmate! (White light-squared bishop -> corner a8 or h1)
      const bkF = randInt(2, 5);
      const bkR = randInt(5, 7);
      const wkF = randInt(2, 5);
      const wkR = randInt(3, 4);
      if (kingDist(wkF, wkR, bkF, bkR) < 2) continue;
      const fen = buildFenFromPieces([
        { square: sq(bkF, bkR), code: 'k' },
        { square: sq(wkF, wkR), code: 'K' },
        { square: sq(randInt(1, 6), 2), code: 'B' },
        { square: sq(randInt(1, 6), 3), code: 'N' },
      ]);
      if (validatePlayableFen(fen)) {
        return {
          fen,
          side: 'w',
          subtitle: 'Mate de Alfil y Caballo (Desafío Maestro)',
          goal: 'Conduce al rey negro a una esquina del MISMO COLOR que tu alfil y da jaque mate.',
          tip: 'Usa la maniobra en W del caballo para llevar al rey desde la esquina equivocada hasta la esquina del color de tu alfil.',
        };
      }
    }
  }

  return {
    fen: '8/8/4k3/8/8/4K3/2B2B2/8 w - - 0 1',
    side: 'w',
    subtitle: 'Mate con Dos Alfiles',
    goal: 'Da jaque mate con los dos alfiles.',
    tip: 'Coloca los alfiles en diagonales adyacentes y acerca tu rey.',
  };
}

export const GENERATIVE_MODULES = [
  {
    id: 'gen-opposition',
    title: 'Ganar la Oposición (Rey + Peón)',
    icon: '👑',
    level: 'Esencial · Infinito',
    description: 'Posiciones siempre nuevas de oposición directa, a distancia y flanqueo. Corona contra Stockfish 19.',
    generate: generateOpposition,
  },
  {
    id: 'gen-stalemate',
    title: 'Evitar el Ahogado (Piezas complejas)',
    icon: '⚠️',
    level: 'Intermedio · Infinito',
    description: 'Remata posiciones ganadoras con Dama, Torre, Alfil, Caballo y Peones sin caer en ahogado.',
    generate: generateAvoidStalemate,
  },
  {
    id: 'gen-rook',
    title: 'Finales de Torres (Lucena y Corte)',
    icon: '♜',
    level: 'Intermedio · Infinito',
    description: 'Domina el puente de Lucena, cortar al rey enemigo y el mate de Torre contra Stockfish 19.',
    generate: generateRookEndgame,
  },
  {
    id: 'gen-complex-mates',
    title: 'Mates Técnicos (2 Alfiles, Dama vs 7ª, A+C)',
    icon: '🎯',
    level: 'Avanzado · Infinito',
    description: 'Generador infinito de los mates técnicos más exigentes frente al motor.',
    generate: generateComplexMates,
  },
];
