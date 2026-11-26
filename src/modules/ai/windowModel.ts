export type WindowClass = 'normal' | 'review' | 'technical';

export type FeatureKey =
  | 'logRequests'
  | 'rejectionRatio'
  | 'gatewayErrorRatio'
  | 'deviceRepeatRatio'
  | 'logCheckouts';

export interface WindowCounts {
  requests: number;
  rejected: number;
  gatewayErrors: number;
  distinctDevices: number;
  checkoutEndpoints: number;
  signedOrders: number;
}

export interface NormalizedFeatures {
  logRequests: number;
  rejectionRatio: number;
  gatewayErrorRatio: number;
  deviceRepeatRatio: number;
  logCheckouts: number;
}

export interface FeatureContribution {
  feature: FeatureKey;
  featureValue: number;
  marginContribution: number;
}

export interface WindowPrediction {
  modelVersion: 'ng-window-v1';
  temperature: number;
  isEmpty: boolean;
  isSmallSample: boolean;
  canProposePolicy: boolean;
  features: NormalizedFeatures;
  probabilities: Record<WindowClass, number>;
  predictedClass: WindowClass | null;
  runnerUpClass: WindowClass | null;
  topContributors: FeatureContribution[];
}

export type ScenarioPresetId =
  | 'flash_sale_normal'
  | 'decline_cluster_review'
  | 'gateway_outage_technical'
  | 'small_sample_guard';

export const NG_WINDOW_TEMPERATURE = 1.25;
export const SMALL_SAMPLE_MIN_SIGNED_ORDERS = 5;

const FEATURE_KEYS: FeatureKey[] = [
  'logRequests',
  'rejectionRatio',
  'gatewayErrorRatio',
  'deviceRepeatRatio',
  'logCheckouts',
];

const CLASS_BIAS: Record<WindowClass, number> = {
  normal: 1.4,
  review: -1.2,
  technical: -1.9,
};

const CLASS_WEIGHTS: Record<WindowClass, Record<FeatureKey, number>> = {
  normal: {
    logRequests: 0.3,
    rejectionRatio: -2.8,
    gatewayErrorRatio: -5.2,
    deviceRepeatRatio: -1.4,
    logCheckouts: -0.35,
  },
  review: {
    logRequests: 0.2,
    rejectionRatio: 2.2,
    gatewayErrorRatio: -3.0,
    deviceRepeatRatio: 2.2,
    logCheckouts: 1.05,
  },
  technical: {
    logRequests: 0.15,
    rejectionRatio: 1.4,
    gatewayErrorRatio: 7.4,
    deviceRepeatRatio: -0.9,
    logCheckouts: -0.25,
  },
};

export const WINDOW_SCENARIO_PRESETS: Record<ScenarioPresetId, WindowCounts> = {
  flash_sale_normal: {
    requests: 48,
    rejected: 2,
    gatewayErrors: 0,
    distinctDevices: 44,
    checkoutEndpoints: 1,
    signedOrders: 24,
  },
  decline_cluster_review: {
    requests: 32,
    rejected: 12,
    gatewayErrors: 1,
    distinctDevices: 3,
    checkoutEndpoints: 3,
    signedOrders: 14,
  },
  gateway_outage_technical: {
    requests: 38,
    rejected: 22,
    gatewayErrors: 19,
    distinctDevices: 34,
    checkoutEndpoints: 1,
    signedOrders: 8,
  },
  small_sample_guard: {
    requests: 4,
    rejected: 2,
    gatewayErrors: 0,
    distinctDevices: 1,
    checkoutEndpoints: 1,
    signedOrders: 3,
  },
};

export function sanitizeCounts(raw: WindowCounts): WindowCounts {
  const requests = Math.max(0, Math.round(raw.requests));
  const rejected = Math.min(requests, Math.max(0, Math.round(raw.rejected)));
  const gatewayErrors = Math.min(requests, Math.max(0, Math.round(raw.gatewayErrors)));
  const distinctDevices =
    requests === 0 ? 0 : Math.min(requests, Math.max(1, Math.round(raw.distinctDevices)));
  const checkoutEndpoints = requests === 0 ? 0 : Math.max(1, Math.round(raw.checkoutEndpoints));
  const signedOrders = Math.min(requests, Math.max(0, Math.round(raw.signedOrders)));

  return {
    requests,
    rejected,
    gatewayErrors,
    distinctDevices,
    checkoutEndpoints,
    signedOrders,
  };
}

export function extractWindowFeatures(counts: WindowCounts): NormalizedFeatures {
  const safe = sanitizeCounts(counts);
  if (safe.requests === 0) {
    return {
      logRequests: 0,
      rejectionRatio: 0,
      gatewayErrorRatio: 0,
      deviceRepeatRatio: 0,
      logCheckouts: 0,
    };
  }

  return {
    logRequests: Math.log1p(safe.requests),
    rejectionRatio: safe.rejected / safe.requests,
    gatewayErrorRatio: safe.gatewayErrors / safe.requests,
    deviceRepeatRatio: Math.max(0, 1 - safe.distinctDevices / safe.requests),
    logCheckouts: Math.log1p(safe.checkoutEndpoints),
  };
}

/**
 * Deterministic Softmax 3-class reference classifier (ng-window-v1, T = 1.25).
 * Enforces empty-window guard and < 5 signed orders policy lock.
 */
export function evaluateWindow(rawCounts: WindowCounts): WindowPrediction {
  const counts = sanitizeCounts(rawCounts);
  const features = extractWindowFeatures(counts);
  const isSmallSample = counts.signedOrders < SMALL_SAMPLE_MIN_SIGNED_ORDERS;

  if (counts.requests === 0) {
    return {
      modelVersion: 'ng-window-v1',
      temperature: NG_WINDOW_TEMPERATURE,
      isEmpty: true,
      isSmallSample: true,
      canProposePolicy: false,
      features,
      probabilities: { normal: 0, review: 0, technical: 0 },
      predictedClass: null,
      runnerUpClass: null,
      topContributors: [],
    };
  }

  const classes: WindowClass[] = ['normal', 'review', 'technical'];
  const scaledLogits: Record<WindowClass, number> = {
    normal: 0,
    review: 0,
    technical: 0,
  };

  for (const cls of classes) {
    let z = CLASS_BIAS[cls];
    for (const key of FEATURE_KEYS) {
      z += CLASS_WEIGHTS[cls][key] * features[key];
    }
    scaledLogits[cls] = z / NG_WINDOW_TEMPERATURE;
  }

  const maxLogit = Math.max(scaledLogits.normal, scaledLogits.review, scaledLogits.technical);
  const expValues: Record<WindowClass, number> = {
    normal: Math.exp(scaledLogits.normal - maxLogit),
    review: Math.exp(scaledLogits.review - maxLogit),
    technical: Math.exp(scaledLogits.technical - maxLogit),
  };
  const expSum = expValues.normal + expValues.review + expValues.technical;

  const probabilities: Record<WindowClass, number> = {
    normal: expValues.normal / expSum,
    review: expValues.review / expSum,
    technical: expValues.technical / expSum,
  };

  const ranked = [...classes].sort((a, b) => probabilities[b] - probabilities[a]);
  const predictedClass = ranked[0];
  const runnerUpClass = ranked[1];

  const topContributors: FeatureContribution[] = FEATURE_KEYS.map((feature) => {
    const deltaWeight =
      (CLASS_WEIGHTS[predictedClass][feature] - CLASS_WEIGHTS[runnerUpClass][feature]) /
      NG_WINDOW_TEMPERATURE;
    return {
      feature,
      featureValue: features[feature],
      marginContribution: deltaWeight * features[feature],
    };
  })
    .filter((entry) => entry.marginContribution > 0.01)
    .sort((a, b) => b.marginContribution - a.marginContribution);

  return {
    modelVersion: 'ng-window-v1',
    temperature: NG_WINDOW_TEMPERATURE,
    isEmpty: false,
    isSmallSample,
    canProposePolicy: !isSmallSample && predictedClass === 'review',
    features,
    probabilities,
    predictedClass,
    runnerUpClass,
    topContributors,
  };
}
