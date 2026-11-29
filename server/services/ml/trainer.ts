/* Multinomial logistic regression (softmax) trained with mini-batch SGD,
   L2 regularisation and inverse-frequency class weights, followed by
   temperature scaling fitted on a held-out validation split. Dependency-free
   and deterministic (seeded), so a training run is reproducible and auditable.

   The split is time-ordered — the newest 25% of labelled examples are the
   validation set — so reported metrics estimate performance on future traffic
   rather than on shuffled history. */

export interface Example {
  x: number[];
  y: number; // class index
  at: number; // epoch ms, for the time-ordered split
}

export interface SoftmaxModel {
  classes: string[];
  featureKeys: string[];
  mean: number[];
  std: number[];
  /** weights[class][feature] on standardised features. */
  weights: number[][];
  bias: number[];
  temperature: number;
}

export interface TrainOptions {
  epochs?: number;
  learningRate?: number;
  l2?: number;
  batchSize?: number;
  seed?: number;
  validationShare?: number;
  /** Per-feature sign constraint on the fraud-vs-legit weight: +1, -1 or 0 (free). Binary tasks only. */
  monotone?: number[];
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function softmax(z: number[]) {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

function logits(model: Pick<SoftmaxModel, 'weights' | 'bias'>, xs: number[]) {
  return model.weights.map((w, k) => model.bias[k] + w.reduce((acc, wi, i) => acc + wi * xs[i], 0));
}

export function standardise(model: Pick<SoftmaxModel, 'mean' | 'std'>, x: number[]) {
  return x.map((v, i) => (v - model.mean[i]) / model.std[i]);
}

/** Calibrated class probabilities for one raw feature vector. */
export function predict(model: SoftmaxModel, x: number[]) {
  const z = logits(model, standardise(model, x)).map((v) => v / model.temperature);
  return softmax(z);
}

/** Per-feature contribution to the margin of class k over the others (explanations). */
export function contributions(model: SoftmaxModel, x: number[], k: number) {
  const xs = standardise(model, x);
  return model.featureKeys
    .map((key, i) => {
      const others = model.weights.filter((_, j) => j !== k);
      const avgOther = others.reduce((a, w) => a + w[i], 0) / Math.max(1, others.length);
      return { feature: key, value: x[i], contribution: ((model.weights[k][i] - avgOther) * xs[i]) / model.temperature };
    })
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
}

function nll(model: SoftmaxModel, data: Example[], temperature: number) {
  let loss = 0;
  for (const ex of data) {
    const p = softmax(logits(model, standardise(model, ex.x)).map((v) => v / temperature));
    loss -= Math.log(Math.max(1e-12, p[ex.y]));
  }
  return loss / Math.max(1, data.length);
}

/* ------------------------------------------------------------- metrics */

export interface BinaryMetrics {
  n: number;
  positives: number;
  auc: number | null;
  logLoss: number;
  brier: number;
  ece: number;
  atThreshold: Record<string, { threshold: number; precision: number | null; recall: number | null; f1: number | null; falsePositiveRate: number | null; tp: number; fp: number; tn: number; fn: number }>;
  reliability: Array<{ bin: string; predicted: number; observed: number; count: number }>;
}

/** Metrics for a binary task where `scores` is P(positive). */
export function binaryMetrics(scores: number[], labels: number[], thresholds = [0.5, 0.8]): BinaryMetrics {
  const n = scores.length;
  const positives = labels.filter((l) => l === 1).length;
  // AUC via rank statistic (ties averaged).
  let auc: number | null = null;
  if (positives > 0 && positives < n) {
    const order = scores.map((s, i) => ({ s, l: labels[i] })).sort((a, b) => a.s - b.s);
    let rankSum = 0;
    for (let i = 0; i < order.length; ) {
      let j = i;
      while (j + 1 < order.length && order[j + 1].s === order[i].s) j++;
      const avgRank = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) if (order[k].l === 1) rankSum += avgRank;
      i = j + 1;
    }
    auc = (rankSum - (positives * (positives + 1)) / 2) / (positives * (n - positives));
  }
  let logLoss = 0;
  let brier = 0;
  scores.forEach((s, i) => {
    const p = Math.min(1 - 1e-12, Math.max(1e-12, s));
    logLoss -= labels[i] === 1 ? Math.log(p) : Math.log(1 - p);
    brier += (s - labels[i]) ** 2;
  });
  const bins = Array.from({ length: 10 }, () => ({ sum: 0, pos: 0, count: 0 }));
  scores.forEach((s, i) => {
    const b = bins[Math.min(9, Math.floor(s * 10))];
    b.sum += s;
    b.pos += labels[i];
    b.count++;
  });
  const ece = bins.reduce((acc, b) => (b.count ? acc + (b.count / n) * Math.abs(b.sum / b.count - b.pos / b.count) : acc), 0);
  const atThreshold: BinaryMetrics['atThreshold'] = {};
  for (const t of thresholds) {
    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;
    scores.forEach((s, i) => {
      const hit = s >= t;
      if (hit && labels[i] === 1) tp++;
      else if (hit) fp++;
      else if (labels[i] === 1) fn++;
      else tn++;
    });
    const precision = tp + fp ? tp / (tp + fp) : null;
    const recall = tp + fn ? tp / (tp + fn) : null;
    atThreshold[t.toFixed(2)] = {
      threshold: t,
      precision,
      recall,
      f1: precision !== null && recall !== null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : null,
      falsePositiveRate: fp + tn ? fp / (fp + tn) : null,
      tp,
      fp,
      tn,
      fn,
    };
  }
  return {
    n,
    positives,
    auc,
    logLoss: logLoss / Math.max(1, n),
    brier: brier / Math.max(1, n),
    ece,
    atThreshold,
    reliability: bins.map((b, i) => ({
      bin: `${(i / 10).toFixed(1)}–${((i + 1) / 10).toFixed(1)}`,
      predicted: b.count ? b.sum / b.count : 0,
      observed: b.count ? b.pos / b.count : 0,
      count: b.count,
    })),
  };
}

/* ---------------------------------------------------------------- train */

export function train(classes: string[], featureKeys: string[], data: Example[], opts: TrainOptions = {}) {
  const epochs = opts.epochs ?? 250;
  const lr0 = opts.learningRate ?? 0.15;
  const l2 = opts.l2 ?? 0.03;
  const batch = opts.batchSize ?? 32;
  const rand = rng(opts.seed ?? 20261128);
  const K = classes.length;
  const D = featureKeys.length;

  const sorted = [...data].sort((a, b) => a.at - b.at);
  const cut = Math.max(1, Math.floor(sorted.length * (1 - (opts.validationShare ?? 0.25))));
  const trainSet = sorted.slice(0, cut);
  const validSet = sorted.slice(cut);

  const mean = Array.from({ length: D }, (_, i) => trainSet.reduce((a, e) => a + e.x[i], 0) / trainSet.length);
  const std = Array.from({ length: D }, (_, i) => {
    const v = trainSet.reduce((a, e) => a + (e.x[i] - mean[i]) ** 2, 0) / trainSet.length;
    return Math.sqrt(v) || 1;
  });
  const counts = Array.from({ length: K }, (_, k) => trainSet.filter((e) => e.y === k).length);
  const classWeight = counts.map((c) => (c ? trainSet.length / (K * c) : 0));

  const model: SoftmaxModel = {
    classes,
    featureKeys,
    mean,
    std,
    weights: Array.from({ length: K }, () => Array(D).fill(0)),
    bias: Array(K).fill(0),
    temperature: 1,
  };
  const xs = trainSet.map((e) => ({ x: standardise(model, e.x), y: e.y }));
  const idx = xs.map((_, i) => i);

  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const lr = lr0 / (1 + epoch * 0.02);
    for (let s = 0; s < idx.length; s += batch) {
      const chunk = idx.slice(s, s + batch);
      const gW = Array.from({ length: K }, () => Array(D).fill(0));
      const gB = Array(K).fill(0);
      for (const i of chunk) {
        const { x, y } = xs[i];
        const p = softmax(logits(model, x));
        const w = classWeight[y];
        for (let k = 0; k < K; k++) {
          const err = (p[k] - (k === y ? 1 : 0)) * w;
          gB[k] += err;
          for (let d = 0; d < D; d++) gW[k][d] += err * x[d];
        }
      }
      for (let k = 0; k < K; k++) {
        model.bias[k] -= (lr * gB[k]) / chunk.length;
        for (let d = 0; d < D; d++) model.weights[k][d] -= lr * (gW[k][d] / chunk.length + l2 * model.weights[k][d]);
      }
      // Projected gradient: keep the fraud-vs-legit weight on its allowed side.
      if (opts.monotone && K === 2) {
        for (let d = 0; d < D; d++) {
          const sign = opts.monotone[d] ?? 0;
          if (!sign) continue;
          const diff = model.weights[1][d] - model.weights[0][d];
          if (diff * sign < 0) {
            const mid = (model.weights[1][d] + model.weights[0][d]) / 2;
            model.weights[1][d] = mid;
            model.weights[0][d] = mid;
          }
        }
      }
    }
  }

  // Temperature scaling on the validation split (grid search on NLL).
  let bestT = 1;
  if (validSet.length >= 10) {
    let best = Infinity;
    for (let t = 0.5; t <= 4.0001; t += 0.05) {
      const loss = nll(model, validSet, t);
      if (loss < best) {
        best = loss;
        bestT = Math.round(t * 100) / 100;
      }
    }
  }
  model.temperature = bestT;

  return {
    model,
    split: { train: trainSet.length, validation: validSet.length, trainClassCounts: counts },
    validation: validSet,
    nllUncalibrated: validSet.length ? nll(model, validSet, 1) : null,
    nllCalibrated: validSet.length ? nll(model, validSet, bestT) : null,
  };
}
