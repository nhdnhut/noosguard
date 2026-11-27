import { CELL_ASPECT, hexDigit, hexString, type Painter, rng, type Tone } from './grid';

/* ============================================================================
   NOOSGUARD SCHEMATIC COMPOSITIONS

   Every drawing uses the same drafting alphabet (light box-drawing strokes,
   dotted pathways, ○ ● ◇ ◆ nodes) and the same label voice (upper-case mono,
   no letter-spacing). Labels only state product facts that appear elsewhere
   on the site: P-256, extractable=false, 10-field payload, ng-window-v1
   (5 features → 3 classes, T = 1.25), < 5 order lock, 15 m policy snapshots,
   the C4 five layers, and the status matrix.
   ========================================================================== */

export type SchematicKind =
  | 'aegis'
  | 'neural'
  | 'crypto'
  | 'signal'
  | 'radar'
  | 'system'
  | 'pipeline'
  | 'handshake'
  | 'hitl'
  | 'globe'
  | 'conduits'
  | 'terminus';

export interface Composition {
  cols: number;
  rows: number;
  draw: (p: Painter) => void;
  animate?: (p: Painter, t: number) => void;
  /** Row fraction (0–1) where a page trunk branch attaches. */
  port: number;
}

export interface ComposeOptions {
  /** Main accent tone (status-driven for inline emblems). */
  accent?: Tone;
  cols?: number;
  rows?: number;
  seed?: number;
  /** conduits: polylines in cell coordinates. */
  paths?: ReadonlyArray<ReadonlyArray<readonly [number, number]>>;
  /** terminus: the two rail columns. */
  rails?: [number, number];
}

type Pt = readonly [number, number];

const polar = (cx: number, cy: number, a: number, d: number): Pt => [
  cx + Math.cos(a) * d,
  cy + (Math.sin(a) * d) / CELL_ASPECT,
];

/* ----------------------------------------------------------------------------
   A. AEGIS — nested protection boundaries around a key, with layer leaders
   ------------------------------------------------------------------------- */

function aegis(opts: ComposeOptions): Composition {
  const accent = opts.accent ?? 'cyan';
  const cols = 54;
  const rows = 27;
  const cx = 21;
  const y0 = 3;
  const y1 = 25;
  const W = 15;
  const shoulder = y0 + 9;
  const cyc = 12;

  const base: Pt[] = (() => {
    const right: Pt[] = [
      [0, y0 + 1],
      [W, y0 + 1],
      [W, shoulder],
    ];
    for (let k = 1; k <= 12; k++) {
      const f = k / 12;
      const y = shoulder + f * (y1 - shoulder);
      right.push([W * Math.pow(Math.cos((f * Math.PI) / 2), 0.85), y]);
    }
    const left = right
      .slice(0, -1)
      .reverse()
      .map(([x, y]) => [-x, y] as Pt);
    return [...right, ...left];
  })();

  const shell = (scale: number): Pt[] =>
    base.map(([x, y]) => [cx + x * scale, cyc + (y - cyc) * scale] as Pt);

  const halfWidth = (scale: number, row: number): number | null => {
    const yu = cyc + (row - cyc) / scale;
    if (yu < y0 + 1 || yu > y1) return null;
    if (yu <= shoulder) return W * scale;
    const f = (yu - shoulder) / (y1 - shoulder);
    return W * Math.pow(Math.cos((f * Math.PI) / 2), 0.85) * scale;
  };

  const leaders = [
    { row: 10, scale: 0.44, label: 'L1 KEY' },
    { row: 7, scale: 0.72, label: 'L2 RISK' },
    { row: 5, scale: 1, label: 'L3 HITL' },
  ];

  return {
    cols,
    rows,
    port: 0.45,
    draw: (p) => {
      p.text(0, 0, 'AEGIS', 'ink');
      p.text(0, 6, '/ PROTECTION BOUNDARIES', 'label');

      // Construction axes first so every boundary sits on top of them.
      p.vline(cx, y0 - 1, y1 + 1, '╎', 'dust');
      p.hline(cyc, cx - W - 4, cx + W + 4, '╌', 'dust');

      leaders.forEach(({ row, scale, label }) => {
        const hw = halfWidth(scale, row) ?? 0;
        p.hline(row, cx + hw + 1, 40, '─', 'line');
        p.set(row, 41, '○', 'line');
        p.text(row, 43, label, 'label');
      });

      p.stroke(shell(1.17), 'dust', { glyph: '·', every: 2 });
      p.stroke(shell(1), 'line');
      p.stroke(shell(0.72), 'ink');
      p.stroke(shell(0.44), accent);

      // Key at the centre: ring, shaft, ward.
      p.set(cyc - 1, cx, '○', 'ink');
      p.set(cyc, cx, '│', 'ink');
      p.set(cyc + 1, cx, '┴', 'ink');

      // Height dimension on the left edge, drafting style.
      p.set(y0 + 1, 2, '┬', 'dust');
      p.vline(2, y0 + 2, y1 - 1, '│', 'dust');
      p.set(y1, 2, '┴', 'dust');
      p.text(rows - 1, 30, 'SECTION A-A · 3 LAYERS', 'dust');
    },
    animate: (p, t) => {
      const span = y1 - y0 - 1;
      const row = Math.round(y0 + 1 + ((t / 3.4) % 1) * span);
      const hw = halfWidth(1, row);
      if (hw !== null) {
        for (let c = Math.ceil(cx - hw + 1); c <= Math.floor(cx + hw - 1); c += 2) {
          p.set(row, c, '·', 'hot');
        }
        p.set(row, Math.round(cx - hw - 2), '▸', 'hot');
        p.set(row, Math.round(cx + hw + 2), '◂', 'hot');
      }
      p.set(cyc - 1, cx, t % 1.6 < 0.8 ? '●' : '○', 'hot', true);
      const lit = Math.floor(t / 1.5) % leaders.length;
      const l = leaders[lit];
      p.set(l.row, 41, '●', 'hot', true);
      p.text(l.row, 43, l.label, 'hot');
    },
  };
}

/* ----------------------------------------------------------------------------
   B. NEURAL — ng-window-v1: 5 window features → hidden → 3 classes
   ------------------------------------------------------------------------- */

const FEATURES = ['logReq', 'rejRt', 'gw5xx', 'devRep', 'logChk'];
const CLASSES: Array<{ label: string; tone: Tone }> = [
  { label: 'NORM', tone: 'teal' },
  { label: 'REVW', tone: 'amber' },
  { label: 'TECH', tone: 'rose' },
];

function neural(opts: ComposeOptions): Composition {
  const accent = opts.accent ?? 'violet';
  const cols = 54;
  const rows = 27;
  const layerX = [12, 23, 34, 45];
  const layerN = [5, 6, 6, 3];
  const top = 5;
  const bottom = 21;
  const nodeRow = (l: number, i: number) =>
    Math.round(top + ((bottom - top) * (i + 0.5)) / layerN[l]);

  const edges: Array<{ l: number; i: number; j: number }> = [];
  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < layerN[l]; i++) {
      for (let j = 0; j < layerN[l + 1]; j++) {
        const a = (i + 0.5) / layerN[l];
        const b = (j + 0.5) / layerN[l + 1];
        if (Math.abs(a - b) < 0.24) edges.push({ l, i, j });
      }
    }
  }
  const edgePts = (l: number, i: number, j: number): Pt[] => [
    [layerX[l] + 1, nodeRow(l, i)],
    [layerX[l + 1] - 1, nodeRow(l + 1, j)],
  ];

  return {
    cols,
    rows,
    port: 0.5,
    draw: (p) => {
      p.text(0, 0, 'NEURAL', 'ink');
      p.text(0, 7, '/ NG-WINDOW-V1', 'label');
      p.textRight(0, cols - 1, 'SOFTMAX T=1.25', 'label');
      p.box(2, 0, cols, 22, 'dust', 'dashed');

      edges.forEach(({ l, i, j }) => p.stroke(edgePts(l, i, j), 'dust', { glyph: '·' }));

      for (let i = 0; i < 5; i++) {
        const r = nodeRow(0, i);
        p.text(r, 2, FEATURES[i], 'label');
        p.hline(r, 9, 10, '─', 'dust');
        p.set(r, layerX[0], '●', 'ink');
      }
      for (const l of [1, 2]) {
        for (let i = 0; i < layerN[l]; i++) p.set(nodeRow(l, i), layerX[l], '○', 'line');
      }
      CLASSES.forEach(({ label, tone }, i) => {
        const r = nodeRow(3, i);
        p.set(r, layerX[3], '◇', accent);
        p.text(r, layerX[3] + 2, label, tone);
      });

      p.centerText(24, layerX[0], 'IN 5', 'dust');
      p.centerText(24, layerX[1], 'H 6', 'dust');
      p.centerText(24, layerX[2], 'H 6', 'dust');
      p.centerText(24, layerX[3], 'OUT 3', 'dust');
      p.text(rows - 1, 0, 'LOCKED BELOW 5 SIGNED ORDERS', 'dust');
    },
    animate: (p, t) => {
      const period = 2.8;
      const cycle = Math.floor(t / period);
      const rand = rng(cycle * 97 + 11);
      const i = Math.floor(rand() * 5);
      const j = Math.min(5, Math.floor(((i + 0.5) / 5) * 6 + (rand() - 0.5) * 2));
      const k = Math.min(5, Math.max(0, j + Math.round((rand() - 0.5) * 2)));
      const roll = rand();
      const o = roll < 0.62 ? 0 : roll < 0.86 ? 1 : 2;
      const seg = ((t % period) / period) * 4.2;
      const path: Array<[number, number, number]> = [
        [0, i, Math.max(0, j)],
        [1, Math.max(0, j), k],
        [2, k, o],
      ];
      p.set(nodeRow(0, i), layerX[0], '●', 'hot', true);
      path.forEach(([l, a, b], e) => {
        if (seg <= e) return;
        p.stroke(edgePts(l, a, b), 'hot', { until: Math.min(1, seg - e) });
        if (seg >= e + 1 && l < 2) p.set(nodeRow(l + 1, b), layerX[l + 1], '●', 'cyan', true);
      });
      if (seg >= 3) {
        const r = nodeRow(3, o);
        p.set(r, layerX[3], '◆', 'hot', true);
        p.text(r, layerX[3] + 2, CLASSES[o].label, CLASSES[o].tone);
      }
    },
  };
}

/* ----------------------------------------------------------------------------
   C. CRYPTO — 10-field payload signed with a non-extractable P-256 key,
      appended to a hash chain
   ------------------------------------------------------------------------- */

function crypto(opts: ComposeOptions): Composition {
  const accent = opts.accent ?? 'teal';
  const cols = 54;
  const rows = 27;
  const hexCells: Array<[number, number]> = [];
  const blocks = [1, 7, 13, 19];
  const chainX = 25;
  const chainW = 28;
  const chainMid = chainX + 13;

  return {
    cols,
    rows,
    port: 0.62,
    draw: (p) => {
      hexCells.length = 0;
      // Payload, ten canonical fields.
      p.box(1, 1, 19, 12, 'line');
      p.clear(1, 3, 9);
      p.text(1, 4, 'PAYLOAD', 'ink');
      for (let f = 0; f < 10; f++) {
        const r = 2 + f;
        if (r > 11) break;
        p.text(r, 3, `f${String(f + 1).padStart(2, '0')}`, 'label');
        const hx = hexString(f * 31 + 5, 8);
        p.text(r, 8, hx, 'dust');
        for (let k = 0; k < hx.length; k++) hexCells.push([r, 8 + k]);
      }
      p.text(13, 3, '10 FIELDS', 'dust');

      // Payload ↓ SIGN ↑ KEY
      p.vline(10, 14, 15, '│', 'line');
      p.set(15, 10, '▼', 'line');
      p.box(16, 3, 15, 3, 'ink');
      p.text(17, 5, 'ECDSA P-256', 'ink');
      p.set(19, 10, '▲', 'line');
      p.vline(10, 20, 20, '│', 'line');
      p.box(21, 1, 21, 4, accent, 'round');
      p.text(22, 3, 'KEY  P-256', 'label');
      p.text(23, 3, 'extractable=false', accent);

      // Hash chain.
      blocks.forEach((r, n) => {
        p.box(r, chainX, chainW, 4, n === 3 ? 'ink' : 'line');
        p.clear(r, chainX + 2, 4);
        p.text(r, chainX + 3, `H${n}`, 'ink');
        p.text(r + 1, chainX + 2, 'prev', 'label');
        p.text(r + 2, chainX + 2, n === 0 ? 'seed' : 'sig ', 'label');
        const a = hexString(n * 17 + 3, 16);
        const b = hexString(n * 23 + 9, 16);
        p.text(r + 1, chainX + 8, a, 'dust');
        p.text(r + 2, chainX + 8, b, 'dust');
        for (let k = 0; k < 16; k++) {
          hexCells.push([r + 1, chainX + 8 + k]);
          hexCells.push([r + 2, chainX + 8 + k]);
        }
        if (n < 3) {
          p.set(r + 3, chainMid, '┬', 'line');
          p.vline(chainMid, r + 4, r + 5, '│', 'line');
          p.set(r + 6, chainMid, '┴', 'line');
        }
      });
      p.text(5, chainMid + 2, 'sha-256', 'dust');
      // Signature enters between H2 and H3.
      p.hline(17, 18, chainMid - 1, '─', 'line');
      p.set(17, chainMid - 1, '▶', 'line');
      p.set(17, chainMid, '┤', 'line');
      p.textRight(rows - 2, cols - 1, 'APPEND-ONLY · SAMPLE HEX', 'dust');
    },
    animate: (p, t) => {
      if (hexCells.length) {
        const step = Math.floor(t * 7);
        for (let k = 0; k < 4; k++) {
          const idx = (step * 37 + k * 211) % hexCells.length;
          const [r, c] = hexCells[idx];
          p.set(r, c, hexDigit(step * 13 + k * 7 + r), 'cyan', true);
        }
      }
      const route: Pt[] = [
        [10, 13],
        [10, 17],
        [17, 17],
        [chainMid - 1, 17],
        [chainMid, 17],
        [chainMid, 19],
      ];
      const ph = (t % 3.2) / 3.2;
      // Walk the route by cell count.
      const lens = route.slice(1).map((pt, i) => Math.abs(pt[0] - route[i][0]) + Math.abs(pt[1] - route[i][1]));
      const total = lens.reduce((a, b) => a + b, 0);
      let d = ph * total;
      for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i]) {
          const f = lens[i] ? d / lens[i] : 0;
          const x = route[i][0] + (route[i + 1][0] - route[i][0]) * f;
          const y = route[i][1] + (route[i + 1][1] - route[i][1]) * f;
          // Hidden while inside the SIGN box (rows 16–18, cols 3–17).
          const inSign = y >= 15.5 && y <= 18.5 && x >= 3 && x <= 17;
          if (!inSign) p.set(y, x, '◆', 'hot', true);
          break;
        }
        d -= lens[i];
      }
    },
  };
}

/* ----------------------------------------------------------------------------
   D. SIGNAL — transmission band: stations, carrier wave, scale
   ------------------------------------------------------------------------- */

const STATIONS = ['APP', 'NOOSID', 'NOOSAI', 'HITL', 'PSP'];

function signal(opts: ComposeOptions): Composition {
  const cols = Math.max(40, opts.cols ?? 120);
  const rows = 7;
  const stationX = STATIONS.map((_, k) => Math.round(((k + 0.5) / STATIONS.length) * (cols - 1)));
  const env = (x: number) => Math.sin((x / (cols - 1)) * Math.PI);

  return {
    cols,
    rows,
    port: 0.2,
    draw: (p) => {
      p.hline(1, 1, cols - 2, '─', 'line');
      p.set(1, 0, '├', 'line');
      p.set(1, cols - 1, '┤', 'line');
      STATIONS.forEach((name, k) => {
        p.centerText(0, stationX[k], name, 'label');
        p.set(1, stationX[k], '○', 'ink');
      });
      for (let x = 2; x < cols - 2; x++) {
        p.set(6, x, x % 10 === 0 ? '┴' : x % 2 === 0 ? '·' : ' ', x % 10 === 0 ? 'line' : 'dust');
      }
    },
    animate: (p, t) => {
      const pts: Pt[] = [];
      for (let x = 1; x < cols - 1; x += 0.5) {
        pts.push([x, 3.6 + Math.sin(x * 0.21 - t * 2.6) * 1.35 * env(x)]);
      }
      p.stroke(pts, 'cyan', { every: 1 });
      for (let k = 0; k < 3; k++) {
        const x = ((t * 11 + (k * cols) / 3) % (cols - 2)) + 1;
        p.set(1, x - 1, '─', 'cyan');
        p.set(1, x - 2, '─', 'cyan');
        p.set(1, x, '◆', 'hot', true);
        stationX.forEach((sx) => {
          if (Math.abs(sx - x) < 1.2) p.set(1, sx, '●', 'hot', true);
        });
      }
    },
  };
}

/* ----------------------------------------------------------------------------
   E. RADAR — 5 m window scope with a watch sector and classed anomalies
   ------------------------------------------------------------------------- */

const MARKERS: Array<{ a: number; d: number; kind: 'norm' | 'revw' | 'tech' }> = [
  { a: 0.55, d: 9, kind: 'norm' },
  { a: 2.3, d: 16, kind: 'revw' },
  { a: -0.85, d: 21, kind: 'tech' },
  { a: 3.55, d: 11, kind: 'norm' },
  { a: -2.55, d: 15, kind: 'revw' },
  { a: 1.35, d: 22, kind: 'norm' },
  { a: -1.75, d: 7, kind: 'norm' },
];
const MARKER_GLYPH = { norm: '·', revw: '◇', tech: '×' } as const;
const MARKER_TONE: Record<'norm' | 'revw' | 'tech', Tone> = { norm: 'teal', revw: 'amber', tech: 'rose' };

function radar(opts: ComposeOptions): Composition {
  const accent = opts.accent ?? 'violet';
  const cols = 54;
  const rows = 27;
  const cx = 26;
  const cy = 13;
  const rings = [7, 13, 19, 25];
  const sector: [number, number] = [-2.25, -1.25];

  return {
    cols,
    rows,
    port: 0.5,
    draw: (p) => {
      p.hline(cy, cx - 25, cx + 25, '╌', 'dust');
      p.vline(cx, 0, rows - 1, '╎', 'dust');
      p.ellipse(cx, cy, rings[0], rings[0] / CELL_ASPECT, 'line');
      p.ellipse(cx, cy, rings[1], rings[1] / CELL_ASPECT, 'dust', { glyph: '·', every: 2 });
      p.ellipse(cx, cy, rings[2], rings[2] / CELL_ASPECT, 'line');
      p.ellipse(cx, cy, rings[3], rings[3] / CELL_ASPECT, 'line', { every: 2 });
      p.stroke([[cx, cy], polar(cx, cy, sector[0], 24)], accent, { glyph: '·', every: 2 });
      p.stroke([[cx, cy], polar(cx, cy, sector[1], 24)], accent, { glyph: '·', every: 2 });
      p.ellipse(cx, cy, 22, 22 / CELL_ASPECT, accent, { a0: sector[0], a1: sector[1] });
      const [lx, ly] = polar(cx, cy, (sector[0] + sector[1]) / 2, 17);
      p.centerText(ly, lx, 'WATCH', accent);
      ['1m', '2m', '3m', '5m'].forEach((label, i) => p.text(cy - 1, cx + rings[i] - 2, label, 'dust'));
      p.set(cy, cx, '+', 'ink');
      MARKERS.forEach(({ a, d, kind }) => {
        const [x, y] = polar(cx, cy, a, d);
        p.set(y, x, MARKER_GLYPH[kind], MARKER_TONE[kind]);
        if (kind !== 'norm') p.text(y, x + 2, kind.toUpperCase(), MARKER_TONE[kind]);
      });
      p.text(0, 0, 'RISK', 'ink');
      p.text(0, 5, '/ 5m WINDOW', 'label');
      p.textRight(rows - 1, cols - 1, '· norm  ◇ revw  × tech', 'dust');
    },
    animate: (p, t) => {
      const a = (t * 1.05) % (Math.PI * 2);
      const arm = (angle: number, tone: Tone, every: number) => {
        p.stroke([polar(cx, cy, angle, 1.5), polar(cx, cy, angle, 24.5)], tone, { every });
      };
      arm(a - 0.3, 'dust', 3);
      arm(a - 0.15, 'cyan', 2);
      arm(a, 'hot', 1);
      MARKERS.forEach(({ a: ma, d, kind }) => {
        let lag = a - (((ma % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
        if (lag < 0) lag += Math.PI * 2;
        if (lag < 0.9) {
          const [x, y] = polar(cx, cy, ma, d);
          p.set(y, x, kind === 'norm' ? '●' : MARKER_GLYPH[kind], kind === 'norm' ? 'teal' : 'hot', true);
        }
      });
    },
  };
}

/* ----------------------------------------------------------------------------
   F. SYSTEM — C4 five-layer stack; requests descend, decisions return
   ------------------------------------------------------------------------- */

const LAYERS = [
  { name: 'CLIENT', tag: 'SDK', nodes: 3 },
  { name: 'EDGE API', tag: 'API', nodes: 4 },
  { name: 'NG-V1', tag: 'AI', nodes: 2 },
  { name: 'FRAUDOPS', tag: 'OPS', nodes: 3 },
  { name: 'BANK CORE', tag: 'EXT', nodes: 2 },
];

function system(opts: ComposeOptions): Composition {
  const accent = opts.accent ?? 'cyan';
  const cols = 54;
  const rows = 27;
  const plateX = 7;
  const plateW = 40;
  const plateRow = (i: number) => 1 + i * 5;
  const downX = 15;
  const upX = 33;
  const nodeCol = (i: number, n: number) => 37 + n * 3 - LAYERS[i].nodes * 3;

  return {
    cols,
    rows,
    port: 0.4,
    draw: (p) => {
      p.vline(2, 0, 23, '╎', 'dust');
      LAYERS.forEach((layer, i) => {
        const r = plateRow(i);
        const external = i === LAYERS.length - 1;
        p.box(r, plateX, plateW, 3, external ? 'line' : i === 2 ? accent : 'ink', external ? 'dashed' : 'solid');
        p.text(r + 1, plateX + 2, `L${i + 1}`, 'dust');
        p.text(r + 1, plateX + 5, layer.name, 'label');
        for (let n = 0; n < layer.nodes; n++) p.set(r + 1, nodeCol(i, n), '○', 'line');
        p.set(r + 1, 2, '├', 'dust');
        p.hline(r + 1, 3, plateX - 1, '─', 'dust');
        p.text(r + 1, plateX + plateW + 2, layer.tag, 'dust');
        if (i < LAYERS.length - 1) {
          p.set(r + 2, downX, '┬', 'line');
          p.vline(downX, r + 3, r + 4, '│', 'line');
          p.set(r + 5, downX, '┴', 'line');
          p.set(r + 2, upX, '┬', 'line');
          p.vline(upX, r + 3, r + 4, '╎', 'line');
          p.set(r + 5, upX, '┴', 'line');
        }
      });
      p.text(4, downX + 2, 'req', 'dust');
      p.text(4, upX + 2, 'decision', 'dust');
      p.text(rows - 1, plateX, 'C4 · 5 LAYERS · CORE UNTOUCHED', 'dust');
    },
    animate: (p, t) => {
      const span = plateRow(4) - plateRow(0);
      const down = plateRow(0) + 2 + ((t * 5) % span);
      const up = plateRow(4) - ((t * 5 + span / 2) % span);
      p.set(down, downX, '◆', 'hot', true);
      p.set(up, upX, '◇', 'cyan', true);
      LAYERS.forEach((layer, i) => {
        const r = plateRow(i) + 1;
        if (Math.abs(down - r) < 1.6) {
          const n = Math.floor(t * 3) % layer.nodes;
          p.set(r, nodeCol(i, n), '●', 'hot', true);
        }
      });
    },
  };
}

/* ----------------------------------------------------------------------------
   G. PIPELINE — product modules as a status-tagged processing chain
   ------------------------------------------------------------------------- */

const MODULES: Array<{ name: string; r: number; c: number; tag: string; tone: Tone }> = [
  { name: 'NOOSID', r: 2, c: 1, tag: 'AVAIL', tone: 'teal' },
  { name: 'SHIELD', r: 2, c: 21, tag: 'AVAIL', tone: 'teal' },
  { name: 'PULSE', r: 2, c: 41, tag: 'AVAIL', tone: 'teal' },
  { name: 'NOOSAI', r: 11, c: 41, tag: 'AVAIL', tone: 'teal' },
  { name: 'HITL', r: 11, c: 21, tag: 'GATE', tone: 'ink' },
  { name: 'API', r: 11, c: 1, tag: 'AVAIL', tone: 'teal' },
];

function pipeline(): Composition {
  const cols = 54;
  const rows = 27;
  const center = (m: (typeof MODULES)[number]): Pt => [m.c + 6, m.r + 1];

  return {
    cols,
    rows,
    port: 0.3,
    draw: (p) => {
      p.text(0, 0, 'MODULES', 'ink');
      p.text(0, 8, '/ PROCESSING CHAIN', 'label');
      MODULES.forEach((m) => {
        p.box(m.r, m.c, 12, 3, 'line');
        p.centerText(m.r + 1, m.c + 6, m.name, 'ink');
        p.centerText(m.r + 3, m.c + 6, `[${m.tag}]`, m.tone);
      });
      p.hline(3, 13, 19, '─', 'line');
      p.set(3, 20, '▶', 'line');
      p.hline(3, 33, 39, '─', 'line');
      p.set(3, 40, '▶', 'line');
      p.vline(47, 6, 9, '│', 'line');
      p.set(10, 47, '▼', 'line');
      p.hline(12, 34, 40, '─', 'line');
      p.set(12, 33, '◀', 'line');
      p.hline(12, 14, 20, '─', 'line');
      p.set(12, 13, '◀', 'line');
      p.vline(7, 15, 17, '│', 'line');
      p.set(18, 7, '▼', 'line');
      p.box(19, 1, 52, 4, 'line', 'dashed');
      p.text(20, 3, 'PSP · BANK CORE', 'label');
      p.text(21, 3, 'external · never replaced', 'dust');
      p.text(rows - 2, 0, 'SANDBOX STATUS · PRODUCT MATRIX', 'label');
    },
    animate: (p, t) => {
      const route = [...MODULES.map(center), [7, 20] as Pt];
      const ph = (t % 6) / 6;
      const leg = ph * (route.length - 1);
      const i = Math.floor(leg);
      const f = leg - i;
      const a = route[i];
      const b = route[Math.min(route.length - 1, i + 1)];
      if (i < MODULES.length) {
        const m = MODULES[i];
        p.box(m.r, m.c, 12, 3, 'hot');
      }
      if (f > 0.3 && f < 0.85) {
        p.set(a[1] + (b[1] - a[1]) * f, a[0] + (b[0] - a[0]) * f, '◆', 'hot', true);
      }
    },
  };
}

/* ----------------------------------------------------------------------------
   H. HANDSHAKE — API sandbox contract as a sequence diagram
   ------------------------------------------------------------------------- */

function handshake(): Composition {
  const cols = 46;
  const rows = 20;
  const lanes = [6, 23, 40];
  const msgs = [
    { r: 7, from: 0, to: 1, label: 'create' },
    { r: 10, from: 0, to: 1, label: 'enroll' },
    { r: 13, from: 1, to: 2, label: 'decide' },
    { r: 16, from: 2, to: 1, label: 'merchantDecision' },
  ];

  const arrow = (p: Painter, m: (typeof msgs)[number], tone: Tone, until = 1) => {
    const a = lanes[m.from];
    const b = lanes[m.to];
    const dir = Math.sign(b - a);
    const end = a + (b - a) * until;
    p.hline(m.r, a + dir, end - dir, '─', tone);
    if (until >= 1) p.set(m.r, b - dir, dir > 0 ? '▶' : '◀', tone);
  };

  return {
    cols,
    rows,
    port: 0.5,
    draw: (p) => {
      ['CLIENT', 'NOOSGUARD', 'PSP'].forEach((name, i) => {
        const w = name.length + 4;
        p.box(1, lanes[i] - Math.floor(w / 2), w, 3, i === 1 ? 'ink' : 'line');
        p.centerText(2, lanes[i], name, i === 1 ? 'ink' : 'label');
        p.vline(lanes[i], 4, 18, '╎', 'dust');
      });
      msgs.forEach((m) => {
        arrow(p, m, 'line');
        p.centerText(m.r - 1, (lanes[m.from] + lanes[m.to]) / 2, m.label, 'label');
      });
      p.text(rows - 1, 0, 'SANDBOX CONTRACT · LIVE', 'label');
    },
    animate: (p, t) => {
      const ph = (t % 6) / 6;
      const idx = Math.floor(ph * msgs.length);
      const f = (ph * msgs.length) % 1;
      arrow(p, msgs[idx], 'hot', Math.min(1, f * 1.4));
      p.set(msgs[idx].r, lanes[msgs[idx].from], '●', 'hot', true);
    },
  };
}

/* ----------------------------------------------------------------------------
   I. HITL — AI margin and human authority balanced on a policy snapshot
   ------------------------------------------------------------------------- */

function hitl(): Composition {
  const cols = 46;
  const rows = 16;
  const cx = 23;
  const beamY = 3;
  const reach = 15;

  return {
    cols,
    rows,
    port: 0.5,
    draw: (p) => {
      p.text(0, 0, 'HUMAN-IN-THE-LOOP', 'ink');
      p.set(beamY + 1, cx, '▲', 'ink');
      p.vline(cx, beamY + 2, 11, '│', 'ink');
      p.hline(12, cx - 8, cx + 8, '─', 'ink');
      p.set(12, cx, '┴', 'ink');
      p.centerText(13, cx, 'POLICY SNAPSHOT', 'label');
      p.centerText(rows - 1, cx, '15m · HUMAN APPROVAL', 'dust');
    },
    animate: (p, t) => {
      const tilt = Math.sin(t * 0.8) * 0.8;
      const ly = beamY - tilt;
      const ry = beamY + tilt;
      p.stroke(
        [
          [cx - reach, ly],
          [cx + reach, ry],
        ],
        'line',
      );
      p.set(beamY, cx, '◆', 'hot', true);
      const pan = (x: number, y: number, label: string, tone: Tone) => {
        p.vline(x, y + 1, y + 2, '│', 'dust');
        p.box(Math.round(y + 3), x - 6, 13, 3, tone, 'round');
        p.centerText(Math.round(y + 4), x, label, tone);
      };
      pan(cx - reach, ly, 'AI MARGIN', 'violet');
      pan(cx + reach, ry, 'HUMAN AUTH', 'teal');
    },
  };
}

/* ----------------------------------------------------------------------------
   J. GLOBE — rotating wireframe with distributed settlement nodes
   ------------------------------------------------------------------------- */

const GLOBE_NODES: Array<[number, number]> = [
  [0.35, 0.2],
  [0.6, 1.4],
  [-0.2, 2.5],
  [0.1, 3.6],
  [-0.55, 4.6],
  [0.45, 5.5],
];

function globe(opts: ComposeOptions): Composition {
  const accent = opts.accent ?? 'cyan';
  const cols = 46;
  const rows = 22;
  const cx = 22.5;
  const cy = 10.5;
  const R = 20;
  const RY = R / CELL_ASPECT;

  return {
    cols,
    rows,
    port: 0.5,
    draw: (p) => {
      p.ellipse(cx, cy, R, RY, 'line');
      p.ellipse(cx, cy, R, 1.6, 'line', { every: 2 });
      for (const lat of [-0.62, 0.62]) {
        p.ellipse(cx, cy - Math.sin(lat) * RY, Math.cos(lat) * R, 1.6 * Math.cos(lat), 'dust', {
          glyph: '·',
          every: 2,
        });
      }
    },
    animate: (p, t) => {
      const rot = t * 0.32;
      for (let k = 0; k < 6; k++) {
        const lon = (k * Math.PI) / 6 + rot;
        const rx = Math.abs(Math.sin(lon)) * R;
        if (rx < 1) continue;
        p.ellipse(cx, cy, rx, RY, 'dust', { glyph: '·', every: 2 });
      }
      const pts = GLOBE_NODES.map(([lat, lon]) => {
        const l = lon + rot;
        return {
          x: cx + Math.cos(lat) * Math.sin(l) * R,
          y: cy - Math.sin(lat) * RY,
          front: Math.cos(l) > 0,
        };
      });
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        if (a.front && b.front) {
          p.stroke(
            [
              [a.x, a.y],
              [b.x, b.y],
            ],
            accent,
            { glyph: '·', every: 1 },
          );
        }
      });
      pts.forEach((a) => {
        if (a.front) p.set(a.y, a.x, '●', 'hot', true);
      });
    },
  };
}

/* ----------------------------------------------------------------------------
   K. CONDUITS — authored signal paths between placed schematics (hero, CTA)
   ------------------------------------------------------------------------- */

function conduits(opts: ComposeOptions): Composition {
  const cols = Math.max(4, opts.cols ?? 80);
  const rows = Math.max(4, opts.rows ?? 20);
  const paths = opts.paths ?? [];

  return {
    cols,
    rows,
    port: 0.5,
    draw: (p) => {
      paths.forEach((path) => {
        p.stroke(path, 'dust', { glyph: '·', every: 2 });
        const [sx, sy] = path[0];
        const [ex, ey] = path[path.length - 1];
        p.set(sy, sx, '○', 'line');
        p.set(ey, ex, '○', 'line');
      });
    },
    animate: (p, t) => {
      paths.forEach((path, i) => {
        const period = 3.6 + i * 0.7;
        const f = ((t + i * 1.1) % period) / period;
        p.stroke(path, 'hot', { glyph: '◆', from: Math.max(0, f - 0.01), until: f });
      });
    },
  };
}

/* ----------------------------------------------------------------------------
   L. TERMINUS — the footer: both rails turn in and land in a drafting title
      block (sheet, revision, status) — where the page trunk ends
   ------------------------------------------------------------------------- */

function terminus(opts: ComposeOptions): Composition {
  const cols = Math.max(40, opts.cols ?? 160);
  const rows = 9;
  const [railA, railB] = opts.rails ?? [2, cols - 3];
  const mid = Math.round((railA + railB) / 2);
  const blockW = 38;
  const bx = mid - Math.floor(blockW / 2);
  const busRow = 1;

  return {
    cols,
    rows,
    port: 0.1,
    draw: (p) => {
      p.vline(railA, 0, busRow - 1, '│', 'line');
      p.vline(railB, 0, busRow - 1, '│', 'line');
      p.set(busRow, railA, '└', 'line');
      p.set(busRow, railB, '┘', 'line');
      p.hline(busRow, railA + 1, railB - 1, '╌', 'dust');
      p.hline(busRow, bx, bx + blockW - 1, '─', 'line');
      p.set(busRow, mid, '┬', 'ink');
      p.set(busRow + 1, mid, '│', 'ink');
      // Title block
      const top = busRow + 2;
      p.box(top, bx, blockW, 5, 'ink');
      p.set(top, mid, '┴', 'ink');
      p.vline(bx + 16, top + 1, top + 3, '│', 'line');
      p.vline(bx + 28, top + 1, top + 3, '│', 'line');
      p.set(top, bx + 16, '┬', 'ink');
      p.set(top, bx + 28, '┬', 'ink');
      p.set(top + 4, bx + 16, '┴', 'ink');
      p.set(top + 4, bx + 28, '┴', 'ink');
      p.text(top + 1, bx + 2, 'NOOSGUARD', 'ink');
      p.text(top + 2, bx + 2, 'TRUST LAYER', 'label');
      p.text(top + 3, bx + 2, 'NOOSFORGE', 'dust');
      p.text(top + 1, bx + 18, 'SHEET', 'dust');
      p.text(top + 2, bx + 18, 'END', 'label');
      p.text(top + 3, bx + 18, 'SANDBOX', 'teal');
      p.text(top + 1, bx + 30, 'REV', 'dust');
      p.text(top + 2, bx + 30, 'M1', 'label');
    },
    animate: (p, t) => {
      const f = (t % 3) / 3;
      const left = railA + (mid - railA) * f;
      const right = railB - (railB - mid) * f;
      p.set(busRow, left, '◆', 'hot', true);
      p.set(busRow, right, '◆', 'hot', true);
      if (f > 0.9) p.set(busRow, mid, '●', 'hot', true);
    },
  };
}

/* ========================================================================== */

export function compose(kind: SchematicKind, opts: ComposeOptions = {}): Composition {
  switch (kind) {
    case 'aegis':
      return aegis(opts);
    case 'neural':
      return neural(opts);
    case 'crypto':
      return crypto(opts);
    case 'signal':
      return signal(opts);
    case 'radar':
      return radar(opts);
    case 'system':
      return system(opts);
    case 'pipeline':
      return pipeline();
    case 'handshake':
      return handshake();
    case 'hitl':
      return hitl();
    case 'globe':
      return globe(opts);
    case 'terminus':
      return terminus(opts);
    case 'conduits':
    default:
      return conduits(opts);
  }
}
