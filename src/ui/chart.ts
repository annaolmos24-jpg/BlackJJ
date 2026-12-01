// Small hand-rolled SVG charts for the Lab. Owner: Juno.
// No dependencies. Every chart is decorative-plus: the results table is the
// accessible alternative, and each <figure> points at it.

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Okabe-Ito colour-blind-safe palette, chosen for contrast on a light panel. */
export const SERIES_COLOURS = ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9'] as const;
/** Second, non-colour cue per series. */
const DASHES = ['', '6 4', '2 3', '10 3 2 3', '4 2', '1 2'] as const;
const MARKERS = ['circle', 'square', 'triangle', 'diamond', 'circle', 'square'] as const;

export function seriesColour(i: number): string {
  return SERIES_COLOURS[i % SERIES_COLOURS.length]!;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

/** ~5 "nice" ticks covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!(max > min)) { max = min + 1; }
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + step * 1e-9; t += step) ticks.push(Math.abs(t) < step * 1e-9 ? 0 : t);
  return ticks;
}

function marker(kind: (typeof MARKERS)[number], x: number, y: number, colour: string): SVGElement {
  const r = 5;
  switch (kind) {
    case 'square': return svg('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, fill: colour });
    case 'triangle': return svg('polygon', { points: `${x},${y - r - 1} ${x + r + 1},${y + r} ${x - r - 1},${y + r}`, fill: colour });
    case 'diamond': return svg('polygon', { points: `${x},${y - r - 1} ${x + r + 1},${y} ${x},${y + r + 1} ${x - r - 1},${y}`, fill: colour });
    default: return svg('circle', { cx: x, cy: y, r, fill: colour });
  }
}

function figure(svgEl: SVGSVGElement, caption: string, tableId: string): HTMLElement {
  const fig = document.createElement('figure');
  fig.className = 'chart';
  const cap = document.createElement('figcaption');
  cap.textContent = caption;
  const note = document.createElement('a');
  note.href = `#${tableId}`;
  note.className = 'chart__alt';
  note.textContent = 'Data table';
  cap.append(' ', note);
  fig.append(svgEl, cap);
  return fig;
}

// ---------------------------------------------------------------- edge dot chart

export interface EdgePoint {
  readonly label: string;
  readonly edge: number;   // fraction
  readonly ci: number;     // half-width, fraction
}

/** Horizontal dot plot: edge per initial bet with 95% CI whiskers and a zero line. */
export function edgeChart(points: readonly EdgePoint[], tableId: string): HTMLElement {
  const W = 640, rowH = 40, left = 170, right = 24, top = 16, bottom = 40;
  const H = top + bottom + rowH * points.length;
  let lo = Math.min(0, ...points.map((p) => p.edge - p.ci));
  let hi = Math.max(0, ...points.map((p) => p.edge + p.ci));
  const pad = (hi - lo) * 0.08 || 0.001;
  lo -= pad; hi += pad;
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (W - left - right);

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Edge per initial bet with 95% confidence intervals', class: 'chart__svg' });
  const ticks = niceTicks(lo * 100, hi * 100).map((t) => t / 100);
  for (const t of ticks) {
    root.append(svg('line', { x1: x(t), x2: x(t), y1: top, y2: H - bottom, class: 'chart__grid' }));
    root.append(svg('text', { x: x(t), y: H - bottom + 18, 'text-anchor': 'middle', class: 'chart__tick' }, `${(t * 100).toFixed(1)}%`));
  }
  root.append(svg('line', { x1: x(0), x2: x(0), y1: top - 4, y2: H - bottom, class: 'chart__zero' }));
  root.append(svg('text', { x: x(0), y: top - 6 < 10 ? 10 : top - 6, 'text-anchor': 'middle', class: 'chart__tick' }, 'break-even'));
  root.append(svg('text', { x: (left + W - right) / 2, y: H - 6, 'text-anchor': 'middle', class: 'chart__axis' }, 'Edge per initial bet (player view); bars = 95% CI'));

  points.forEach((p, i) => {
    const y = top + rowH * i + rowH / 2;
    const c = seriesColour(i);
    root.append(svg('text', { x: left - 10, y: y + 4, 'text-anchor': 'end', class: 'chart__label' }, p.label));
    root.append(svg('line', { x1: x(p.edge - p.ci), x2: x(p.edge + p.ci), y1: y, y2: y, stroke: c, 'stroke-width': 3 }));
    for (const end of [p.edge - p.ci, p.edge + p.ci]) {
      root.append(svg('line', { x1: x(end), x2: x(end), y1: y - 7, y2: y + 7, stroke: c, 'stroke-width': 2 }));
    }
    root.append(marker(MARKERS[i % MARKERS.length]!, x(p.edge), y, c));
  });
  return figure(root, 'Edge per initial bet. Right of the line means the player wins money.', tableId);
}

// ---------------------------------------------------------------- bankroll line chart

export interface BankrollSeries {
  readonly label: string;
  /** Cumulative net units; point j is after (j + 1) * step rounds played. Origin (0, 0) is implied. */
  readonly points: readonly number[];
  readonly step: number;
}

/** One line per strategy, directly labelled at the right end. */
export function bankrollChart(series: readonly BankrollSeries[], tableId: string): HTMLElement {
  const W = 640, H = 320, left = 56, right = 150, top = 16, bottom = 40;
  const all = series.flatMap((s) => s.points);
  let lo = Math.min(0, ...all), hi = Math.max(0, ...all);
  const pad = (hi - lo) * 0.05 || 1;
  lo -= pad; hi += pad;
  const lastX = (s: BankrollSeries) => s.points.length * s.step;
  const maxRounds = Math.max(1, ...series.map(lastX));
  const x = (r: number) => left + (r / maxRounds) * (W - left - right);
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo)) * (H - top - bottom);

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Cumulative net units over rounds, one line per strategy', class: 'chart__svg' });
  for (const t of niceTicks(lo, hi)) {
    root.append(svg('line', { x1: left, x2: W - right, y1: y(t), y2: y(t), class: 'chart__grid' }));
    root.append(svg('text', { x: left - 6, y: y(t) + 4, 'text-anchor': 'end', class: 'chart__tick' }, compact(t)));
  }
  for (const t of niceTicks(0, maxRounds, 4)) {
    root.append(svg('text', { x: x(t), y: H - bottom + 18, 'text-anchor': 'middle', class: 'chart__tick' }, compact(t)));
  }
  root.append(svg('line', { x1: left, x2: W - right, y1: y(0), y2: y(0), class: 'chart__zero' }));
  root.append(svg('text', { x: (left + W - right) / 2, y: H - 6, 'text-anchor': 'middle', class: 'chart__axis' }, 'Rounds played (same seed for every strategy)'));

  // Direct labels: sort by final value and keep at least 14px apart.
  const ends = series.map((s, i) => ({ i, y: y(s.points[s.points.length - 1] ?? 0) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) ends[k]!.y = Math.max(ends[k]!.y, ends[k - 1]!.y + 14);

  series.forEach((s, i) => {
    const n = s.points.length;
    if (n === 0) return;
    const d = `M${x(0).toFixed(1)},${y(0).toFixed(1)}` + s.points.map((v, j) => `L${x((j + 1) * s.step).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const c = seriesColour(i);
    const path = svg('path', { d, fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round' });
    const dash = DASHES[i % DASHES.length]!;
    if (dash) path.setAttribute('stroke-dasharray', dash);
    root.append(path);
    const endY = ends.find((e) => e.i === i)!.y;
    // Label text stays dark for contrast; a short swatch carries the colour and dash.
    const swatch = svg('line', { x1: x(lastX(s)) + 4, x2: x(lastX(s)) + 20, y1: endY, y2: endY, stroke: c, 'stroke-width': 3 });
    if (dash) swatch.setAttribute('stroke-dasharray', dash);
    root.append(swatch, svg('text', { x: x(lastX(s)) + 24, y: endY + 4, class: 'chart__label' }, s.label));
  });
  return figure(root, 'Cumulative net units per strategy.', tableId);
}

function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${+(n / 1e3).toFixed(1)}k`;
  return String(+n.toFixed(2));
}
