export interface ShadingBucket {
  bucketIndex: number; // -1 for baseline (0 or missing), 0..4 for non-zero buckets
  alpha: number; // 0 for baseline, 0.18 .. 0.65 for buckets
  fill: string; // rgba(255, 122, 26, alpha) or transparent
}

export const SHADING_ALPHAS = [0.18, 0.3, 0.42, 0.54, 0.65] as const;

export function computeQuantileThresholds(nonZeroCounts: number[]): number[] {
  if (nonZeroCounts.length === 0) return [];
  const sorted = [...nonZeroCounts].sort((a, b) => a - b);
  const n = sorted.length;

  // 5 quantile breaks: 20th, 40th, 60th, 80th, 100th percentiles
  const p = [0.2, 0.4, 0.6, 0.8, 1.0];
  return p.map((pct) => {
    const idx = Math.min(n - 1, Math.floor(pct * n));
    return sorted[idx];
  });
}

export function getShadingBucket(
  count: number | null | undefined,
  thresholds: number[]
): ShadingBucket {
  if (
    count === null ||
    count === undefined ||
    count <= 0 ||
    thresholds.length === 0
  ) {
    return {
      bucketIndex: -1,
      alpha: 0,
      fill: "transparent",
    };
  }

  let bucketIndex = 0;
  for (let i = 0; i < thresholds.length; i++) {
    if (count <= thresholds[i]) {
      bucketIndex = i;
      break;
    }
    if (i === thresholds.length - 1) {
      bucketIndex = thresholds.length - 1;
    }
  }

  const alpha = SHADING_ALPHAS[bucketIndex] ?? 0.18;
  return {
    bucketIndex,
    alpha,
    fill: `rgba(255, 122, 26, ${alpha})`,
  };
}

export function computeShadingBuckets(counts?: Record<string, number> | null) {
  if (!counts) {
    return {
      getBucket: () => ({
        bucketIndex: -1,
        alpha: 0,
        fill: "transparent",
      }),
      thresholds: [],
      hasNonZero: false,
    };
  }

  const nonZero = Object.values(counts).filter(
    (c): c is number => typeof c === "number" && c > 0
  );

  if (nonZero.length === 0) {
    return {
      getBucket: () => ({
        bucketIndex: -1,
        alpha: 0,
        fill: "transparent",
      }),
      thresholds: [],
      hasNonZero: false,
    };
  }

  const thresholds = computeQuantileThresholds(nonZero);

  return {
    getBucket: (count?: number | null) => getShadingBucket(count, thresholds),
    thresholds,
    hasNonZero: true,
  };
}

