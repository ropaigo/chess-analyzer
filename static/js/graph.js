// Interactive SVG Evaluation Graph (Chess.com-style clean white-on-dark advantage curve)

import { cpToWinProb } from './classifier.js';
import { formatEval } from './engine.js?v=3';

export class EvalGraph {
  constructor(containerEl, { onSelectPly } = {}) {
    this.container = containerEl;
    this.onSelectPly = onSelectPly;
    this.evals = [];
    this.classifications = [];
    this.moves = [];
    this.currentPly = 0;
    this._dataSig = '';
    this._cursorLine = null;
    this.render();
  }

  update({ evals, classifications, moves, currentPly }) {
    if (evals !== undefined) this.evals = evals;
    if (classifications !== undefined) this.classifications = classifications;
    if (moves !== undefined) this.moves = moves;
    if (currentPly !== undefined) this.currentPly = currentPly;

    // Fast-path: if only currentPly changed and SVG already exists, just slide the cursor line!
    let evCount = 0;
    let evSum = 0;
    for (let i = 0; i < this.evals.length; i++) {
      const ev = this.evals[i];
      if (ev) {
        evCount++;
        evSum += (ev.lines?.[0]?.cpWhite ?? 0) * (i + 1);
      }
    }
    let clsCount = 0;
    for (let i = 0; i < this.classifications.length; i++) {
      if (this.classifications[i]) clsCount++;
    }
    const sig = `${this.evals.length}|${evCount}|${Math.round(evSum)}|${clsCount}|${this.moves.length}`;
    if (sig === this._dataSig && this._cursorLine && this._cursorLine.isConnected) {
      const W = 420;
      const padX = 4;
      const plotW = W - padX * 2;
      const totalPoints = Math.max(2, this.evals.length);
      const curX = (padX + (this.currentPly / Math.max(1, totalPoints - 1)) * plotW).toFixed(1);
      this._cursorLine.setAttribute('x1', curX);
      this._cursorLine.setAttribute('x2', curX);
      return;
    }

    this._dataSig = sig;
    this.render();
  }

  render() {
    const W = 420;
    const H = 104;
    const padX = 4;
    const padY = 6;
    const plotW = W - padX * 2;
    const plotH = H - padY * 2;
    const midY = padY + plotH / 2;

    const totalPoints = Math.max(2, this.evals.length);
    const hasData = this.evals.some((e) => e !== null && e !== undefined);

    if (!hasData) {
      this._cursorLine = null;
      this.container.innerHTML = `
        <div class="graph-empty">
          Pulsa <strong>Analizar partida</strong> para ver la gráfica de evolución.
        </div>
      `;
      return;
    }

    const points = [];
    for (let i = 0; i < this.evals.length; i++) {
      const ev = this.evals[i];
      if (!ev) continue;
      const line = ev.lines?.[0];
      const cp = line?.cpWhite ?? 0;
      // Smooth win-probability curve: 100% = White winning (top), 0% = Black winning (bottom)
      const winPct = cpToWinProb(cp);
      const x = padX + (i / Math.max(1, totalPoints - 1)) * plotW;
      // Leave small 4% margin top/bottom so dots at +/-M don't clip
      const clampedPct = 4 + (winPct / 100) * 92;
      const y = padY + ((100 - clampedPct) / 100) * plotH;
      points.push({ i, x, y, cp, line });
    }

    if (points.length === 0) return;

    // Build smooth cubic Bezier path for clean Chess.com-style curve
    const linePath = buildSmoothPath(points);
    const bottomY = (H - padY).toFixed(1);
    const firstX = points[0].x.toFixed(1);
    const lastX = points[points.length - 1].x.toFixed(1);
    const whiteAreaPath = `${linePath} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;

    const curX = padX + (this.currentPly / Math.max(1, totalPoints - 1)) * plotW;

    // Highlight dots for key moves (brilliant, great, tricky, mistake, miss, blunder)
    const dots = points
      .filter((p) => {
        const c = this.classifications[p.i]?.classification;
        return (
          c === 'blunder' ||
          c === 'miss' ||
          c === 'mistake' ||
          c === 'brilliant' ||
          c === 'great' ||
          c === 'tricky'
        );
      })
      .map((p) => {
        const cls = this.classifications[p.i];
        const mv = this.moves[p.i - 1];
        const moveLabel = mv ? `${Math.ceil(p.i / 2)}${mv.color === 'w' ? '.' : '...'} ${mv.san}` : '';
        const evalStr = p.line ? formatEval(p.line) : '';
        return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" fill="${cls.meta.color}" stroke="#1c1c1a" stroke-width="1.1"><title>${moveLabel} (${cls.meta.label}) · ${evalStr}</title></circle>`;
      })
      .join('');

    this.container.innerHTML = `
      <svg class="eval-graph-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <rect x="0" y="0" width="${W}" height="${H}" rx="8" fill="#3a3937" />
        <path d="${whiteAreaPath}" fill="#f3f3f1" />
        <line x1="${padX}" y1="${midY.toFixed(1)}" x2="${W - padX}" y2="${midY.toFixed(1)}" stroke="rgba(120,120,118,0.65)" stroke-width="1.2" />
        ${dots}
        <line class="eval-cursor-line" x1="${curX.toFixed(1)}" y1="2" x2="${curX.toFixed(1)}" y2="${H - 2}" stroke="#22c55e" stroke-width="2" />
      </svg>
    `;

    const svg = this.container.querySelector('svg');
    this._cursorLine = svg ? svg.querySelector('.eval-cursor-line') : null;
    if (svg) {
      svg.onclick = (e) => {
        const rect = svg.getBoundingClientRect();
        const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const targetPly = Math.round(relX * (this.evals.length - 1));
        if (this.onSelectPly) this.onSelectPly(targetPly);
      };
    }
  }
}

function buildSmoothPath(pts) {
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}
