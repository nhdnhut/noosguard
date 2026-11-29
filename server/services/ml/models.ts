import { TXN_FEATURES } from './features';
import { contributionsGbdt, predictGbdt, type GbdtModel } from './gbdt';
import { contributions, predict, type SoftmaxModel } from './trainer';

/* One interface over both model families. Every model scores on its own
   feature list, so models trained before new features were added keep
   working unchanged. */

export type ModelParams = SoftmaxModel | GbdtModel;
export const isGbdt = (p: ModelParams): p is GbdtModel => (p as GbdtModel).algorithm === 'gbdt';
export const algorithmOf = (p: ModelParams) => (isGbdt(p) ? 'gbdt' : 'logistic');

export function vectorFor(keys: readonly string[], features: Record<string, number | undefined>) {
  return keys.map((k) => Number(features[k] ?? 0));
}

/** Converts a vector over the current TXN_FEATURES into a feature object. */
export const fromVector = (x: number[]) => Object.fromEntries(TXN_FEATURES.map((k, i) => [k, x[i]]));

/** Probability of fraud. */
export function riskOf(p: ModelParams, features: Record<string, number | undefined>) {
  const x = vectorFor(p.featureKeys, features);
  return isGbdt(p) ? predictGbdt(p, x) : predict(p, x)[1];
}

/** Feature contributions towards fraud, largest first. */
export function explainModel(p: ModelParams, features: Record<string, number | undefined>) {
  const x = vectorFor(p.featureKeys, features);
  return isGbdt(p) ? contributionsGbdt(p, x) : contributions(p, x, 1);
}
