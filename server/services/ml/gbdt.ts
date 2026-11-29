import type { Example } from './trainer';

/* Gradient-boosted decision trees for binary fraud risk — small, deterministic
   and explainable. Depth-2 regression trees fitted to the logistic-loss
   gradient (Newton leaf values, L2 on leaves). Explanations use the
   path-attribution method (Saabas): every split along the path a payment
   takes credits its feature with the change in node value, so contributions
   plus the base sum exactly to the model's log-odds. */

export interface GbdtNode {
  /** Split feature index (absent on leaves). */
  f?: number;
  /** Threshold: x[f] <= t goes left. */
  t?: number;
  l?: GbdtNode;
  r?: GbdtNode;
  /** Newton value of this node (leaf output; internal nodes for attributions). */
  v: number;
  n: number;
}

export interface GbdtModel {
  algorithm: 'gbdt';
  classes: string[];
  featureKeys: string[];
  base: number;
  lr: number;
  depth: number;
  trees: GbdtNode[];
}

export interface GbdtOptions {
  rounds?: number;
  lr?: number;
  depth?: number;
  lambda?: number;
  minLeaf?: number;
  /** Minimum loss reduction to split (complexity cost per split). */
  gamma?: number;
  validationShare?: number;
  /** Per-feature direction: +1 risk may only rise with the feature, -1 only fall, 0 free. */
  monotone?: number[];
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

function candidates(values: number[]) {
  const u = [...new Set(values)].sort((a, b) => a - b);
  if (u.length <= 1) return [];
  if (u.length <= 17) return u.slice(0, -1).map((v, i) => (v + u[i + 1]) / 2);
  return Array.from({ length: 16 }, (_, k) => u[Math.floor(((k + 1) * u.length) / 17)]);
}

function build(
  rows: number[],
  X: number[][],
  g: number[],
  h: number[],
  depth: number,
  o: Required<GbdtOptions>,
  cuts: number[][],
  lo = -Infinity,
  hi = Infinity,
): GbdtNode {
  let G = 0;
  let H = 0;
  for (const i of rows) {
    G += g[i];
    H += h[i];
  }
  const clamp = (v: number) => Math.max(lo, Math.min(hi, v));
  const node: GbdtNode = { v: clamp(G / (H + o.lambda)), n: rows.length };
  if (depth === 0 || rows.length < 2 * o.minLeaf) return node;
  const parent = (G * G) / (H + o.lambda);
  let best = { gain: o.gamma, f: -1, t: 0 };
  for (let f = 0; f < cuts.length; f++) {
    for (const t of cuts[f]) {
      let GL = 0;
      let HL = 0;
      let nL = 0;
      for (const i of rows) {
        if (X[i][f] <= t) {
          GL += g[i];
          HL += h[i];
          nL++;
        }
      }
      const nR = rows.length - nL;
      if (nL < o.minLeaf || nR < o.minLeaf) continue;
      const GR = G - GL;
      const HR = H - HL;
      const dir = o.monotone[f] ?? 0;
      if (dir) {
        // Monotone constraint: the side with the larger value must not have lower risk (dir +1), or vice versa.
        const vL = clamp(GL / (HL + o.lambda));
        const vR = clamp(GR / (HR + o.lambda));
        if ((vR - vL) * dir < 0) continue;
      }
      const gain = (GL * GL) / (HL + o.lambda) + (GR * GR) / (HR + o.lambda) - parent;
      if (gain > best.gain) best = { gain, f, t };
    }
  }
  if (best.f < 0) return node;
  const left = rows.filter((i) => X[i][best.f] <= best.t);
  const right = rows.filter((i) => X[i][best.f] > best.t);
  // Children of a monotone split are bounded at the midpoint so deeper splits keep the order.
  const dir = o.monotone[best.f] ?? 0;
  let lHi = hi;
  let rLo = lo;
  let lLo = lo;
  let rHi = hi;
  if (dir) {
    const sum = (rs: number[]) => rs.reduce((a, i) => [a[0] + g[i], a[1] + h[i]], [0, 0]);
    const [gl, hl] = sum(left);
    const [gr, hr] = sum(right);
    const mid = (clamp(gl / (hl + o.lambda)) + clamp(gr / (hr + o.lambda))) / 2;
    if (dir > 0) {
      lHi = Math.min(hi, mid);
      rLo = Math.max(lo, mid);
    } else {
      lLo = Math.max(lo, mid);
      rHi = Math.min(hi, mid);
    }
  }
  return {
    ...node,
    f: best.f,
    t: best.t,
    l: build(left, X, g, h, depth - 1, o, cuts, lLo, lHi),
    r: build(right, X, g, h, depth - 1, o, cuts, rLo, rHi),
  };
}

function leafValue(node: GbdtNode, x: number[]): number {
  let n = node;
  while (n.f !== undefined && n.l && n.r) n = x[n.f] <= n.t! ? n.l : n.r;
  return n.v;
}

export function predictGbdt(m: GbdtModel, x: number[]) {
  let z = m.base;
  for (const tree of m.trees) z += m.lr * leafValue(tree, x);
  return sigmoid(z);
}

/** Per-feature contributions to the log-odds of fraud (sum + base = log-odds). */
export function contributionsGbdt(m: GbdtModel, x: number[]) {
  const c = new Array(m.featureKeys.length).fill(0);
  for (const tree of m.trees) {
    let n = tree;
    while (n.f !== undefined && n.l && n.r) {
      const next = x[n.f] <= n.t! ? n.l : n.r;
      c[n.f] += m.lr * (next.v - n.v);
      n = next;
    }
  }
  return m.featureKeys
    .map((feature, i) => ({ feature, value: x[i], contribution: c[i] }))
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
}

export function trainGbdt(classes: string[], featureKeys: string[], data: Example[], opts: GbdtOptions = {}) {
  const minLeaf = Math.max(5, Math.floor(data.length * 0.02));
  const o: Required<GbdtOptions> = { rounds: 60, lr: 0.15, depth: 2, lambda: 1, minLeaf, gamma: 1, validationShare: 0.25, monotone: [], ...opts };
  const sorted = [...data].sort((a, b) => a.at - b.at);
  const cut = Math.max(1, Math.floor(sorted.length * (1 - o.validationShare)));
  const trainSet = sorted.slice(0, cut);
  const validSet = sorted.slice(cut);
  const X = trainSet.map((e) => e.x);
  const y = trainSet.map((e) => e.y);
  const rate = Math.min(0.99, Math.max(0.01, y.reduce((a, b) => a + b, 0) / Math.max(1, y.length)));
  const base = Math.log(rate / (1 - rate));
  const cuts = featureKeys.map((_, f) => candidates(X.map((x) => x[f])));
  const F = new Array(X.length).fill(base);
  const trees: GbdtNode[] = [];
  const rows = X.map((_, i) => i);
  for (let r = 0; r < o.rounds; r++) {
    const p = F.map(sigmoid);
    const g = p.map((pi, i) => y[i] - pi);
    const h = p.map((pi) => Math.max(1e-6, pi * (1 - pi)));
    const tree = build(rows, X, g, h, o.depth, o, cuts);
    if (tree.f === undefined) break; // nothing left to learn
    trees.push(tree);
    for (const i of rows) F[i] += o.lr * leafValue(tree, X[i]);
  }
  const model: GbdtModel = { algorithm: 'gbdt', classes, featureKeys, base, lr: o.lr, depth: o.depth, trees };
  return { model, validation: validSet, split: { train: trainSet.length, validation: validSet.length } };
}
