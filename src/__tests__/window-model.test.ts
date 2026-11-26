import { describe, expect, it } from 'vitest';
import {
  evaluateWindow,
  NG_WINDOW_TEMPERATURE,
  WINDOW_SCENARIO_PRESETS,
} from '../modules/ai/windowModel';

describe('ng-window-v1 deterministic window model', () => {
  it('withholds prediction on an empty 0-request window', () => {
    const result = evaluateWindow({
      requests: 0,
      rejected: 0,
      gatewayErrors: 0,
      distinctDevices: 0,
      checkoutEndpoints: 0,
      signedOrders: 0,
    });

    expect(result.isEmpty).toBe(true);
    expect(result.predictedClass).toBeNull();
    expect(result.canProposePolicy).toBe(false);
    expect(result.topContributors).toHaveLength(0);
  });

  it('locks policy proposal when signedOrders < 5 (small-sample guard)', () => {
    const result = evaluateWindow(WINDOW_SCENARIO_PRESETS.small_sample_guard);
    expect(result.isEmpty).toBe(false);
    expect(result.isSmallSample).toBe(true);
    expect(result.canProposePolicy).toBe(false);
  });

  it('classifies legitimate flash sale spike as normal with calibrated probabilities summing to 1', () => {
    const result = evaluateWindow(WINDOW_SCENARIO_PRESETS.flash_sale_normal);
    const sum =
      result.probabilities.normal +
      result.probabilities.review +
      result.probabilities.technical;

    expect(result.temperature).toBe(NG_WINDOW_TEMPERATURE);
    expect(sum).toBeCloseTo(1.0, 5);
    expect(result.predictedClass).toBe('normal');
    expect(result.canProposePolicy).toBe(false);
  });

  it('classifies cross-checkout decline cluster (32 req / 12 declined / 3 devices / 3 checkouts) as review and unlocks policy proposal', () => {
    const result = evaluateWindow(WINDOW_SCENARIO_PRESETS.decline_cluster_review);

    expect(result.predictedClass).toBe('review');
    expect(result.isSmallSample).toBe(false);
    expect(result.canProposePolicy).toBe(true);
    expect(result.topContributors.length).toBeGreaterThan(0);
    expect(result.topContributors[0].marginContribution).toBeGreaterThan(0);
  });

  it('classifies gateway error spike as technical with gatewayErrorRatio as top positive contributor', () => {
    const result = evaluateWindow(WINDOW_SCENARIO_PRESETS.gateway_outage_technical);

    expect(result.predictedClass).toBe('technical');
    expect(result.topContributors[0]?.feature).toBe('gatewayErrorRatio');
    expect(result.canProposePolicy).toBe(false);
  });
});
