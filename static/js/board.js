// Interactive SVG Chessboard with click-to-move, drag-and-drop, legal moves, arrows, and classification badges.

import { PIECE_SVG } from './pieces.js?v=4';
import { getClassificationIconSvg } from './icons.js?v=2';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export class ChessBoardUI {
  constructor(containerEl, { onUserMove, onSquareSelect } = {}) {
    this.container = containerEl;
    this.onUserMove = onUserMove;
    this.onSquareSelect = onSquareSelect;

    this.flipped = false;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.chess = null;
    this.lastMove = null;
    this.badge = null; // { square, symbol, color, label }
    this.arrows = []; // Engine arrows: [{ from, to, color, opacity, width }]
    this.autoHighlights = new Map(); // Visual analysis square highlights: sq -> rgba
    this.userArrows = []; // Right-click drawn arrows
    this.userHighlights = new Map(); // Right-click highlighted squares: sq -> color
    this.hintSquare = null; // 2-step hint: golden glow on piece to move
    this.flashInfo = null; // { square, type: 'ok' | 'err' }
    this.dragState = null;
    this.rightDrag = null;
    this._sqMap = new Map();
    this._arrowsKey = '';

    this._buildDOM();
    this._bindEvents();
  }

  _buildDOM() {
    this.container.innerHTML = '';
    this.container.classList.add('chessboard-wrap');

    this.gridEl = document.createElement('div');
    this.gridEl.className = 'chessboard-grid';
    this.container.appendChild(this.gridEl);

    this.arrowSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.arrowSvg.setAttribute('viewBox', '0 0 800 800');
    this.arrowSvg.classList.add('board-arrows-svg');
    this.container.appendChild(this.arrowSvg);

    this.vfxLayer = document.createElement('div');
    this.vfxLayer.className = 'board-vfx-layer';
    this.container.appendChild(this.vfxLayer);

    this.promoOverlay = document.createElement('div');
    this.promoOverlay.className = 'promo-overlay hidden';
    this.container.appendChild(this.promoOverlay);

    this.squares = {};
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = document.createElement('div');
        sq.className = 'square';
        sq.dataset.row = String(r);
        sq.dataset.col = String(f);
        this.gridEl.appendChild(sq);
      }
    }
  }

  _rcToSquare(row, col) {
    const r = this.flipped ? 7 - row : row;
    const f = this.flipped ? 7 - col : col;
    return FILES[f] + RANKS[r];
  }

  _squareToCenter(square) {
    const f = FILES.indexOf(square[0]);
    const r = RANKS.indexOf(square[1]);
    const col = this.flipped ? 7 - f : f;
    const row = this.flipped ? 7 - r : r;
    return { x: col * 100 + 50, y: row * 100 + 50 };
  }

  setFlipped(flipped) {
    this.flipped = !!flipped;
    this.render();
  }

  toggleFlip() {
    this.flipped = !this.flipped;
    this.render();
  }

  setArrows(arrows) {
    this.arrows = arrows || [];
    this._renderArrows();
  }

  setState(
    chessInstance,
    {
      lastMove = null,
      badge = null,
      arrows = null,
      highlights = null,
      animate = false,
      reverseMove = null,
      animateDuration = 180,
      hintSquare = null,
    } = {}
  ) {
    this.chess = chessInstance;
    this.lastMove = lastMove;
    this.badge = badge;
    this.hintSquare = hintSquare;
    if (arrows !== null) this.arrows = arrows;
    if (highlights !== null) {
      this.autoHighlights.clear();
      for (const h of highlights) {
        if (h?.square && h?.color) this.autoHighlights.set(h.square, h.color);
      }
    } else {
      this.autoHighlights.clear();
    }
    this.selectedSquare = null;
    this.legalTargets = [];
    this.userArrows = [];
    this.userHighlights.clear();
    this.rightDrag = null;
    this.render();
    if (animate && lastMove && lastMove.from && lastMove.to) {
      this._animateMove(lastMove, animateDuration);
    } else if (reverseMove && reverseMove.from && reverseMove.to) {
      this._animateReverseMove(reverseMove, animateDuration);
    }
  }

  setAutoHighlights(list) {
    this.autoHighlights.clear();
    for (const h of list || []) {
      if (h?.square && h?.color) this.autoHighlights.set(h.square, h.color);
    }
    this.render();
  }

  playMoveEffect(square, classification) {
    if (!square || !this.vfxLayer) return;
    const sqEl = this.gridEl.querySelector(`.square[data-square="${square}"]`);
    if (!sqEl) return;

    const c = this._squareToCenter(square);
    const leftPct = (c.x / 800) * 100;
    const topPct = (c.y / 800) * 100;

    if (classification === 'brilliant' || classification === 'great' || classification === 'tricky') {
      const isBril = classification === 'brilliant';
      const isTricky = classification === 'tricky';
      const tone = isBril ? 'brilliant' : isTricky ? 'tricky' : 'great';
      const wrap = document.createElement('div');
      wrap.className = `vfx-anchor vfx-${tone}`;
      wrap.style.left = `${leftPct}%`;
      wrap.style.top = `${topPct}%`;

      // Expanding shockwave rings
      const ring1 = document.createElement('span');
      ring1.className = `vfx-ring ring-1 ${tone}`;
      wrap.appendChild(ring1);

      if (isBril || isTricky) {
        const ring2 = document.createElement('span');
        ring2.className = `vfx-ring ring-2 ${tone}`;
        wrap.appendChild(ring2);
      }

      // Radial sparkles
      const count = isBril ? 10 : isTricky ? 7 : 6;
      for (let i = 0; i < count; i++) {
        const sp = document.createElement('span');
        sp.className = `vfx-sparkle ${tone}`;
        const ang = (Math.PI * 2 * i) / count + (isBril ? 0.2 : 0.1);
        const dist = isBril ? 42 + (i % 2) * 18 : isTricky ? 38 : 34;
        sp.style.setProperty('--tx', `${Math.cos(ang) * dist}px`);
        sp.style.setProperty('--ty', `${Math.sin(ang) * dist}px`);
        sp.style.animationDelay = `${(i % 3) * 35}ms`;
        wrap.appendChild(sp);
      }

      // Floating epic callout banner
      const banner = document.createElement('div');
      banner.className = `vfx-callout ${tone}`;
      banner.textContent = isBril ? '!! BRILLANTE' : isTricky ? '!? TRICKY' : '! GRAN JUGADA';
      wrap.appendChild(banner);

      this.vfxLayer.appendChild(wrap);
      setTimeout(() => wrap.remove(), 1250);
    } else if (classification === 'blunder' || classification === 'miss') {
      const wrap = document.createElement('div');
      wrap.className = 'vfx-anchor vfx-blunder';
      wrap.style.left = `${leftPct}%`;
      wrap.style.top = `${topPct}%`;

      const ring = document.createElement('span');
      ring.className = 'vfx-ring ring-1 blunder';
      wrap.appendChild(ring);
      this.vfxLayer.appendChild(wrap);
      setTimeout(() => wrap.remove(), 750);

      // Subtle dramatic micro-shake on the blundering piece
      const pieceEl = sqEl.querySelector('.piece');
      if (pieceEl && classification === 'blunder') {
        pieceEl.classList.remove('piece-blunder-shake');
        void pieceEl.offsetWidth;
        pieceEl.classList.add('piece-blunder-shake');
        setTimeout(() => pieceEl.classList.remove('piece-blunder-shake'), 420);
      }
    }
  }

  setHintSquare(square) {
    this.hintSquare = square || null;
    this.render();
  }

  flashSquare(square, type = 'ok') {
    if (!square) return;
    const sqEl = this.gridEl.querySelector(`.square[data-square="${square}"]`);
    if (!sqEl) return;
    const cls = type === 'err' ? 'sq-flash-err' : 'sq-flash-ok';
    sqEl.classList.remove('sq-flash-ok', 'sq-flash-err');
    void sqEl.offsetWidth;
    sqEl.classList.add(cls);
    setTimeout(() => sqEl.classList.remove(cls), 520);
  }

  _animateMove(move, durationMs = 180) {
    this._glidePiece(move.from, move.to, durationMs);
    // Also glide the rook on castling!
    if (move.flags && (move.flags.includes('k') || move.flags.includes('q'))) {
      const rank = move.color === 'w' ? '1' : '8';
      if (move.flags.includes('k')) this._glidePiece(`h${rank}`, `f${rank}`, durationMs);
      else this._glidePiece(`a${rank}`, `d${rank}`, durationMs);
    }
  }

  _animateReverseMove(move, durationMs = 180) {
    // Stepping backward: the moved piece is now back on move.from; glide it from move.to -> move.from
    this._glidePiece(move.to, move.from, durationMs);
    if (move.flags && (move.flags.includes('k') || move.flags.includes('q'))) {
      const rank = move.color === 'w' ? '1' : '8';
      if (move.flags.includes('k')) this._glidePiece(`f${rank}`, `h${rank}`, durationMs);
      else this._glidePiece(`d${rank}`, `a${rank}`, durationMs);
    }
  }

  _squareToGridRC(sq) {
    const f = FILES.indexOf(sq[0]);
    const r = RANKS.indexOf(sq[1]);
    if (f < 0 || r < 0) return null;
    return {
      row: this.flipped ? 7 - r : r,
      col: this.flipped ? 7 - f : f,
    };
  }

  _glidePiece(fromSq, toSq, durationMs = 200) {
    const toEl = this._sqMap.get(toSq) || this.gridEl.querySelector(`.square[data-square="${toSq}"]`);
    const pieceEl = toEl?.querySelector('.piece');
    if (!toEl || !pieceEl) return;

    const fromRC = this._squareToGridRC(fromSq);
    const toRC = this._squareToGridRC(toSq);
    if (!fromRC || !toRC) return;

    const sqSize = this.gridEl.clientWidth / 8;
    if (!sqSize || sqSize < 8) return;

    const dx = (fromRC.col - toRC.col) * sqSize;
    const dy = (fromRC.row - toRC.row) * sqSize;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

    const dur = Math.max(60, Math.min(340, durationMs));

    if (pieceEl._activeAnim) {
      try {
        pieceEl._activeAnim.cancel();
      } catch {
        // ignore
      }
      pieceEl._activeAnim = null;
    }

    // Lift both destination square and piece above neighboring squares during flight
    toEl.style.zIndex = '15';
    pieceEl.style.zIndex = '15';

    // Web Animations API: guaranteed to animate newly created DOM elements on frame 0
    // directly on the GPU compositor thread (zero 1-frame blink, zero CSS transition skip!)
    if (typeof pieceEl.animate === 'function') {
      const anim = pieceEl.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: dur,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      );
      pieceEl._activeAnim = anim;
      const done = () => {
        if (pieceEl._activeAnim === anim) {
          pieceEl._activeAnim = null;
          pieceEl.style.zIndex = '';
          toEl.style.zIndex = '';
        }
      };
      anim.onfinish = done;
      anim.oncancel = done;
    } else {
      pieceEl.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      requestAnimationFrame(() => {
        pieceEl.style.transition = `transform ${dur}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        pieceEl.style.transform = 'translate3d(0, 0, 0)';
        setTimeout(() => {
          pieceEl.style.transition = '';
          pieceEl.style.transform = '';
          pieceEl.style.zIndex = '';
          toEl.style.zIndex = '';
        }, dur + 30);
      });
    }
  }

  clearUserAnnotations() {
    if (this.userArrows.length === 0 && this.userHighlights.size === 0) return;
    this.userArrows = [];
    this.userHighlights.clear();
    this.render();
  }

  render() {
    if (!this.chess) return;
    const board = this.chess.board();
    const inCheck = this.chess.inCheck();
    const turn = this.chess.turn();
    const legalSet = this.legalTargets.length > 0 ? new Set(this.legalTargets.map((m) => m.to)) : null;

    this._sqMap.clear();
    const children = this.gridEl.children;
    let idx = 0;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sqEl = children[idx++];
        const boardR = this.flipped ? 7 - row : row;
        const boardF = this.flipped ? 7 - col : col;
        const sqName = FILES[boardF] + RANKS[boardR];
        const isLight = (boardR + boardF) % 2 === 0;
        const piece = board[boardR][boardF];

        this._sqMap.set(sqName, sqEl);
        if (sqEl.dataset.square !== sqName) {
          sqEl.dataset.square = sqName;
        }

        const userHighlightColor = this.userHighlights.get(sqName);
        const autoHighlightColor = this.autoHighlights.get(sqName);
        const nextShadow = userHighlightColor
          ? `inset 0 0 0 100px ${userHighlightColor}`
          : autoHighlightColor
          ? `inset 0 0 0 100px ${autoHighlightColor}`
          : '';
        if (sqEl._boxShadow !== nextShadow) {
          sqEl.style.boxShadow = nextShadow;
          sqEl._boxShadow = nextShadow;
        }

        let cls = isLight ? 'square light' : 'square dark';
        if (this.lastMove && (this.lastMove.from === sqName || this.lastMove.to === sqName) && !autoHighlightColor) {
          cls += ' last-move';
        }
        if (this.selectedSquare === sqName) cls += ' selected';
        if (this.hintSquare === sqName) cls += ' hint-glow';
        if (inCheck && piece && piece.type === 'k' && piece.color === turn) cls += ' in-check';
        if (legalSet && legalSet.has(sqName)) {
          cls += piece ? ' legal-capture' : ' legal-move';
        }
        if (sqEl._className !== cls) {
          sqEl.className = cls;
          sqEl._className = cls;
        }

        const rankCoord = col === 0 ? RANKS[boardR] : '';
        const fileCoord = row === 7 ? FILES[boardF] : '';
        const pieceKey = piece ? piece.color + piece.type.toUpperCase() : '';
        const badgeKey = this.badge && this.badge.square === sqName ? `${this.badge.id}:${this.badge.label}` : '';
        const renderKey = `${pieceKey}|${badgeKey}|${rankCoord}|${fileCoord}`;

        if (sqEl._renderKey !== renderKey) {
          sqEl._renderKey = renderKey;
          let html = '';
          if (rankCoord) {
            html += `<span class="coord coord-rank">${rankCoord}</span>`;
          }
          if (fileCoord) {
            html += `<span class="coord coord-file">${fileCoord}</span>`;
          }
          if (pieceKey) {
            html += `<div class="piece" data-piece="${pieceKey}">${PIECE_SVG[pieceKey] || ''}</div>`;
          }
          if (badgeKey) {
            const specialCls =
              this.badge.id === 'brilliant'
                ? ' badge-epic-brilliant'
                : this.badge.id === 'tricky'
                ? ' badge-epic-tricky'
                : this.badge.id === 'great'
                ? ' badge-epic-great'
                : this.badge.id === 'blunder'
                ? ' badge-epic-blunder'
                : '';
            html += `<div class="move-badge-svg${specialCls}" title="${this.badge.label}">${getClassificationIconSvg(this.badge.id, 24)}</div>`;
          }
          sqEl.innerHTML = html;
        }
      }
    }

    this._renderArrows();
  }

  _renderArrows() {
    const allArrows = [
      ...(this.arrows || []),
      ...this.userArrows,
    ];

    if (this.rightDrag && this.rightDrag.from && this.rightDrag.current && this.rightDrag.from !== this.rightDrag.current) {
      allArrows.push({
        from: this.rightDrag.from,
        to: this.rightDrag.current,
        color: this.rightDrag.color,
        opacity: 0.72,
        width: 17,
      });
    }

    const arrowsKey =
      (this.flipped ? 'F:' : 'N:') +
      allArrows
        .map((a) => `${a.from}${a.to}${a.color || ''}${a.opacity ?? ''}${a.width || ''}${a.animated ? '1' : '0'}`)
        .join('|');
    if (this._arrowsKey === arrowsKey) return;
    this._arrowsKey = arrowsKey;

    this.arrowSvg.innerHTML = '';

    if (allArrows.length === 0) return;

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    this.arrowSvg.appendChild(defs);

    allArrows.forEach((arrow, i) => {
      if (!arrow.from || !arrow.to || arrow.from === arrow.to) return;
      const p1 = this._squareToCenter(arrow.from);
      const p2 = this._squareToCenter(arrow.to);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;

      const color = arrow.color || '#81b64c';
      const opacity = arrow.opacity ?? 0.82;
      const strokeW = arrow.width || 16;

      const markerId = `arrowhead-${i}`;
      const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
      marker.setAttribute('id', markerId);
      marker.setAttribute('markerWidth', '3.6');
      marker.setAttribute('markerHeight', '3.6');
      marker.setAttribute('refX', '1.7');
      marker.setAttribute('refY', '1.8');
      marker.setAttribute('orient', 'auto');

      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', '0 0, 3.4 1.8, 0 3.6');
      poly.setAttribute('fill', color);
      marker.appendChild(poly);
      defs.appendChild(marker);

      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('opacity', String(opacity));
      if (arrow.animated) {
        g.classList.add('svg-arrow-anim');
        g.style.animationDelay = `${i * 75}ms`;
      }

      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      const isKnightJump =
        (Math.round(absDx) === 100 && Math.round(absDy) === 200) ||
        (Math.round(absDx) === 200 && Math.round(absDy) === 100);

      if (isKnightJump) {
        // Exact Chess.com L-shaped Knight arrow (2 squares along longer axis, crisp 90° bend, 1 square into target)
        let startX, startY, cornerX, cornerY, endX, endY;
        if (Math.round(absDy) === 200) {
          const sy = Math.sign(dy);
          const sx = Math.sign(dx);
          startX = p1.x;
          startY = p1.y + sy * 20;
          cornerX = p1.x;
          cornerY = p2.y;
          endX = p2.x - sx * 28;
          endY = p2.y;
        } else {
          const sx = Math.sign(dx);
          const sy = Math.sign(dy);
          startX = p1.x + sx * 20;
          startY = p1.y;
          cornerX = p2.x;
          cornerY = p1.y;
          endX = p2.x;
          endY = p2.y - sy * 28;
        }

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${startX} ${startY} L ${cornerX} ${cornerY} L ${endX} ${endY}`);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', String(strokeW));
        path.setAttribute('stroke-linecap', 'butt');
        path.setAttribute('stroke-linejoin', 'round');
        path.setAttribute('marker-end', `url(#${markerId})`);
        g.appendChild(path);
      } else {
        // Clean straight arrow
        const ux = dx / len;
        const uy = dy / len;
        const startX = p1.x + ux * 18;
        const startY = p1.y + uy * 18;
        const endX = p2.x - ux * 28;
        const endY = p2.y - uy * 28;

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', String(startX));
        line.setAttribute('y1', String(startY));
        line.setAttribute('x2', String(endX));
        line.setAttribute('y2', String(endY));
        line.setAttribute('stroke', color);
        line.setAttribute('stroke-width', String(strokeW));
        line.setAttribute('stroke-linecap', 'butt');
        line.setAttribute('marker-end', `url(#${markerId})`);
        g.appendChild(line);
      }

      this.arrowSvg.appendChild(g);
    });
  }

  _pickRightClickColors(e) {
    if (e.shiftKey) return { arrow: '#81b64c', highlight: 'rgba(129, 182, 76, 0.72)' };
    if (e.altKey) return { arrow: '#5c8bb0', highlight: 'rgba(92, 139, 176, 0.72)' };
    if (e.ctrlKey || e.metaKey) return { arrow: '#f7c631', highlight: 'rgba(247, 198, 49, 0.72)' };
    return { arrow: '#f59e0b', highlight: 'rgba(235, 97, 80, 0.78)' };
  }

  _bindEvents() {
    this.container.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    this.gridEl.addEventListener('pointerdown', (e) => {
      if (!this.chess) return;
      const sqEl = e.target.closest('.square');
      if (!sqEl) return;
      const sq = sqEl.dataset.square;
      if (!sq) return;

      // Right-click: start drawing arrow or highlighting square (Chess.com style)
      if (e.button === 2) {
        const colors = this._pickRightClickColors(e);
        this.rightDrag = {
          from: sq,
          current: sq,
          color: colors.arrow,
          highlight: colors.highlight,
        };
        return;
      }

      if (e.button !== 0) return;

      // Left-click clears user-drawn arrows & highlights (exact Chess.com behavior)
      if (this.userArrows.length > 0 || this.userHighlights.size > 0) {
        this.userArrows = [];
        this.userHighlights.clear();
        this.render();
      }

      // If clicking a legal destination for currently selected square, execute move
      if (this.selectedSquare && this.legalTargets.some((m) => m.to === sq)) {
        this._tryMove(this.selectedSquare, sq, false);
        return;
      }

      const piece = this.chess.get(sq);
      if (piece && piece.color === this.chess.turn()) {
        this.selectedSquare = sq;
        this.legalTargets = this.chess.moves({ square: sq, verbose: true });
        this.render();

        // Start GPU-composited drag
        const pieceKey = piece.color + piece.type.toUpperCase();
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.innerHTML = PIECE_SVG[pieceKey] || '';
        const rect = sqEl.getBoundingClientRect();
        const halfW = rect.width / 2;
        const halfH = rect.height / 2;
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.left = '0px';
        ghost.style.top = '0px';
        ghost.style.willChange = 'transform';
        ghost.style.transform = `translate3d(${e.clientX - halfW}px, ${e.clientY - halfH}px, 0)`;
        ghost.style.display = 'none';
        document.body.appendChild(ghost);

        const originPieceEl = sqEl.querySelector('.piece');

        this.dragState = {
          from: sq,
          ghost,
          originPieceEl,
          halfW,
          halfH,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        };
      } else {
        this.selectedSquare = null;
        this.legalTargets = [];
        this.render();
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.rightDrag) {
        const elUnder = document.elementFromPoint(e.clientX, e.clientY);
        const sq = elUnder?.closest?.('.square')?.dataset?.square;
        if (sq && sq !== this.rightDrag.current) {
          this.rightDrag.current = sq;
          this._renderArrows();
        }
        return;
      }
      if (!this.dragState) return;
      const dx = Math.abs(e.clientX - this.dragState.startX);
      const dy = Math.abs(e.clientY - this.dragState.startY);
      if (!this.dragState.moved && (dx > 4 || dy > 4)) {
        this.dragState.moved = true;
        this.dragState.ghost.style.display = 'flex';
        if (this.dragState.originPieceEl) {
          this.dragState.originPieceEl.style.opacity = '0.22';
        }
      }
      if (this.dragState.moved) {
        this.dragState.ghost.style.transform = `translate3d(${e.clientX - this.dragState.halfW}px, ${e.clientY - this.dragState.halfH}px, 0)`;
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 2 && this.rightDrag) {
        const { from, color, highlight } = this.rightDrag;
        this.rightDrag = null;
        const elUnder = document.elementFromPoint(e.clientX, e.clientY);
        const to = elUnder?.closest?.('.square')?.dataset?.square || from;

        if (to === from) {
          // Toggle square highlight
          if (this.userHighlights.get(from) === highlight) {
            this.userHighlights.delete(from);
          } else {
            this.userHighlights.set(from, highlight);
          }
          this.render();
        } else {
          // Toggle arrow (from -> to)
          const idx = this.userArrows.findIndex((a) => a.from === from && a.to === to);
          if (idx >= 0) {
            this.userArrows.splice(idx, 1);
          } else {
            this.userArrows.push({ from, to, color, opacity: 0.86, width: 17 });
          }
          this._renderArrows();
        }
        return;
      }

      if (!this.dragState) return;
      const { from, ghost, originPieceEl, moved } = this.dragState;
      ghost.remove();
      if (originPieceEl) originPieceEl.style.opacity = '';
      this.dragState = null;

      if (!moved) return; // keep selected for click-to-move

      const elUnder = document.elementFromPoint(e.clientX, e.clientY);
      const sqEl = elUnder?.closest?.('.square');
      const to = sqEl?.dataset?.square;
      if (to && to !== from && this.legalTargets.some((m) => m.to === to)) {
        this._tryMove(from, to, true);
      }
    });
  }

  _tryMove(from, to, viaDrag = false) {
    const matching = this.legalTargets.filter((m) => m.from === from && m.to === to);
    if (matching.length === 0) return;

    const needsPromotion = matching.some((m) => m.flags.includes('p'));
    if (needsPromotion) {
      this._showPromotionPicker(this.chess.turn(), (promo) => {
        this.selectedSquare = null;
        this.legalTargets = [];
        if (this.onUserMove) this.onUserMove({ from, to, promotion: promo, viaDrag });
      });
    } else {
      this.selectedSquare = null;
      this.legalTargets = [];
      if (this.onUserMove) this.onUserMove({ from, to, viaDrag });
    }
  }

  _showPromotionPicker(color, onPick) {
    const choices = ['q', 'r', 'b', 'n'];
    this.promoOverlay.innerHTML = `
      <div class="promo-box">
        <div class="promo-title">Coronar a:</div>
        <div class="promo-pieces">
          ${choices
            .map(
              (p) =>
                `<button class="promo-btn" data-promo="${p}">${PIECE_SVG[color + p.toUpperCase()]}</button>`
            )
            .join('')}
        </div>
      </div>
    `;
    this.promoOverlay.classList.remove('hidden');

    const cleanup = () => {
      this.promoOverlay.classList.add('hidden');
      this.promoOverlay.innerHTML = '';
    };

    this.promoOverlay.onclick = (e) => {
      const btn = e.target.closest('.promo-btn');
      if (btn) {
        const promo = btn.dataset.promo;
        cleanup();
        onPick(promo);
      } else if (e.target === this.promoOverlay) {
        cleanup();
      }
    };
  }
}
