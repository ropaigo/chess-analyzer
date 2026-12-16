// Ultra-clean Chess.com Neo-style SVG chess pieces
// Unified flat-bottomed pedestal, refined thin strokes, exact top-right bishop slit, two-tone flat shading

function makePieces(isWhite) {
  const fill = isWhite ? '#ffffff' : '#575553';
  const shade = isWhite ? '#e2e2df' : '#43413f';
  const baseFill = isWhite ? '#f2f2ef' : '#4a4846';
  const stroke = isWhite ? '#4e4c49' : '#2a2826';
  const sw = '2.4';

  // Shared Chess.com Neo flat-bottomed rounded-top pedestal
  const base = (x1 = 23, x2 = 77, yTop = 74, yBot = 87) => `
    <path d="M${x1} ${yBot} C${x1} ${yTop + 2} ${x1 + 5} ${yTop} ${x1 + 11} ${yTop} H${x2 - 11} C${x2 - 5} ${yTop} ${x2} ${yTop + 2} ${x2} ${yBot} Z" fill="${baseFill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
  `;

  return {
    P: `<svg viewBox="0 0 100 100">
      <path d="M27 87 C28 74 36 66 43 57 C39 54 38 50 41 46 C37 43 36 39 36 35 C36 27 42 21 50 21 C58 21 64 27 64 35 C64 39 63 43 59 46 C62 50 61 54 57 57 C64 66 72 74 73 87 Z" fill="${fill}"/>
      <path d="M51 22 C58 23 63 28 63 35 C63 39 61 43 58 46 C60 50 59 54 56 57 C63 66 70 74 71 86 H61 C60 74 55 65 49 57 C53 53 54 49 52 46 C55 43 56 38 55 33 C54 27 52 24 51 22 Z" fill="${shade}"/>
      <path d="M27 87 C28 74 36 66 43 57 C39 54 38 50 41 46 C37 43 36 39 36 35 C36 27 42 21 50 21 C58 21 64 27 64 35 C64 39 63 43 59 46 C62 50 61 54 57 57 C64 66 72 74 73 87 Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
    </svg>`,

    R: `<svg viewBox="0 0 100 100">
      <path d="M26 20 H37 V28 H44 V20 H56 V28 H63 V20 H74 V37 L67 43 V74 H33 V43 L26 37 Z" fill="${fill}"/>
      <path d="M63 21 H73 V37 L66 43 V74 H56 V43 L60 37 V28 H63 Z" fill="${shade}"/>
      <path d="M26 20 H37 V28 H44 V20 H56 V28 H63 V20 H74 V37 L67 43 V74 H33 V43 L26 37 Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <line x1="33" y1="43" x2="67" y2="43" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>
      ${base(22, 78, 74, 87)}
    </svg>`,

    N: `<svg viewBox="0 0 100 100">
      <path d="M31 74 C31 62 39 55 46 49 C40 50 32 54 26 52 C21 50 19 45 22 40 C26 34 33 28 39 23 L42 15 C46 15 50 18 52 22 C65 25 74 36 74 54 C74 62 72 69 70 74 Z" fill="${fill}"/>
      <path d="M53 23 C64 27 72 37 72 54 C72 62 70 69 68 74 H57 C60 65 61 54 58 43 C56 34 54 27 53 23 Z" fill="${shade}"/>
      <path d="M31 74 C31 62 39 55 46 49 C40 50 32 54 26 52 C21 50 19 45 22 40 C26 34 33 28 39 23 L42 15 C46 15 50 18 52 22 C65 25 74 36 74 54 C74 62 72 69 70 74 Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <circle cx="38" cy="34" r="2.2" fill="${stroke}"/>
      ${base(23, 77, 74, 87)}
    </svg>`,

    B: `<svg viewBox="0 0 100 100">
      <path d="M49 14 C41 18 32 32 30 48 C29 60 34 69 40 74 H60 C66 69 71 60 70 48 C69 40 66 33 63 27 L51 42 C49 44 46 43 46 40 C46 38 47 37 48 35 L58 22 C55 17 52 14 49 14 Z" fill="${fill}"/>
      <path d="M62 28 C66 35 68 42 69 49 C69 60 65 68 59 73 H50 C56 67 59 59 59 48 C59 41 58 36 57 32 Z" fill="${shade}"/>
      <path d="M49 14 C41 18 32 32 30 48 C29 60 34 69 40 74 H60 C66 69 71 60 70 48 C69 40 66 33 63 27 L51 42 C49 44 46 43 46 40 C46 38 47 37 48 35 L58 22 C55 17 52 14 49 14 Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      ${base(24, 76, 74, 87)}
    </svg>`,

    Q: `<svg viewBox="0 0 100 100">
      <path d="M30 74 L17 37 L35 53 L40 26 L50 49 L60 26 L65 53 L83 37 L70 74 Z" fill="${fill}"/>
      <path d="M60 28 L65 53 L81 39 L69 73 H56 L60 52 Z" fill="${shade}"/>
      <path d="M30 74 L17 37 L35 53 L40 26 L50 49 L60 26 L65 53 L83 37 L70 74 Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <circle cx="16" cy="35" r="4.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      <circle cx="40" cy="23" r="4.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      <circle cx="60" cy="23" r="4.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      <circle cx="84" cy="35" r="4.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      ${base(24, 76, 74, 87)}
    </svg>`,

    K: `<svg viewBox="0 0 100 100">
      <path d="M46 13 H54 V20 H61 V27 H54 V35 H46 V27 H39 V20 H46 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <path d="M30 74 C21 65 17 54 20 44 C23 35 33 32 42 36 C45 38 48 41 50 45 C52 41 55 38 58 36 C67 32 77 35 80 44 C83 54 79 65 70 74 Z" fill="${fill}"/>
      <path d="M58 37 C66 34 75 37 78 45 C81 54 77 64 69 73 H57 C63 65 66 55 64 46 C63 42 61 39 58 37 Z" fill="${shade}"/>
      <path d="M30 74 C21 65 17 54 20 44 C23 35 33 32 42 36 C45 38 48 41 50 45 C52 41 55 38 58 36 C67 32 77 35 80 44 C83 54 79 65 70 74 Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <path d="M50 45 C47 50 46 57 50 63 C54 57 53 50 50 45 Z" fill="${stroke}" opacity="0.22"/>
      ${base(24, 76, 74, 87)}
    </svg>`,
  };
}

const W = makePieces(true);
const B = makePieces(false);

export const PIECE_SVG = {
  wK: W.K,
  wQ: W.Q,
  wR: W.R,
  wB: W.B,
  wN: W.N,
  wP: W.P,
  bK: B.K,
  bQ: B.Q,
  bR: B.R,
  bB: B.B,
  bN: B.N,
  bP: B.P,
};
