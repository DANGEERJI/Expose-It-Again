import { describe, it, expect } from "vitest";
import {
  computeShadingBuckets,
  computeQuantileThresholds,
  getShadingBucket,
  SHADING_ALPHAS,
} from "./shading";

describe("shading bucketing", () => {
  describe("no counts", () => {
    it("handles undefined counts", () => {
      const result = computeShadingBuckets(undefined);
      expect(result.hasNonZero).toBe(false);
      expect(result.thresholds).toEqual([]);
      expect(result.getBucket(5).bucketIndex).toBe(-1);
      expect(result.getBucket(5).fill).toBe("transparent");
    });

    it("handles null counts", () => {
      const result = computeShadingBuckets(null);
      expect(result.hasNonZero).toBe(false);
      expect(result.thresholds).toEqual([]);
      expect(result.getBucket(10).bucketIndex).toBe(-1);
    });

    it("handles empty object", () => {
      const result = computeShadingBuckets({});
      expect(result.hasNonZero).toBe(false);
      expect(result.thresholds).toEqual([]);
    });
  });

  describe("all zero counts", () => {
    it("returns baseline transparent for all states when counts are 0", () => {
      const counts = { "IN-DL": 0, "IN-MH": 0, "IN-KA": 0 };
      const result = computeShadingBuckets(counts);
      expect(result.hasNonZero).toBe(false);
      expect(result.thresholds).toEqual([]);

      const bucket = result.getBucket(0);
      expect(bucket.bucketIndex).toBe(-1);
      expect(bucket.alpha).toBe(0);
      expect(bucket.fill).toBe("transparent");
    });
  });

  describe("one non-zero count", () => {
    it("places single non-zero value into bucket 0 and 0 into baseline", () => {
      const counts = { "IN-DL": 15, "IN-MH": 0 };
      const result = computeShadingBuckets(counts);
      expect(result.hasNonZero).toBe(true);
      expect(result.thresholds).toEqual([15, 15, 15, 15, 15]);

      const zeroBucket = result.getBucket(0);
      expect(zeroBucket.bucketIndex).toBe(-1);
      expect(zeroBucket.alpha).toBe(0);

      const nonZeroBucket = result.getBucket(15);
      expect(nonZeroBucket.bucketIndex).toBe(0);
      expect(nonZeroBucket.alpha).toBe(SHADING_ALPHAS[0]);
      expect(nonZeroBucket.fill).toBe(`rgba(255, 122, 26, ${SHADING_ALPHAS[0]})`);
    });
  });

  describe("all equal non-zero counts", () => {
    it("handles multiple identical non-zero values without error", () => {
      const counts = { "IN-DL": 10, "IN-MH": 10, "IN-KA": 10, "IN-PB": 10 };
      const result = computeShadingBuckets(counts);
      expect(result.hasNonZero).toBe(true);
      expect(result.thresholds).toEqual([10, 10, 10, 10, 10]);

      const bucket = result.getBucket(10);
      expect(bucket.bucketIndex).toBe(0);
      expect(bucket.alpha).toBe(SHADING_ALPHAS[0]);
    });
  });

  describe("fewer than 5 distinct values", () => {
    it("assigns buckets for 2 distinct values", () => {
      const counts = { "IN-DL": 5, "IN-MH": 50 };
      const result = computeShadingBuckets(counts);
      expect(result.hasNonZero).toBe(true);

      const bSmall = result.getBucket(5);
      const bLarge = result.getBucket(50);
      expect(bSmall.bucketIndex).toBeLessThan(bLarge.bucketIndex);
      expect(bSmall.alpha).toBeLessThan(bLarge.alpha);
    });

    it("assigns buckets for 3 distinct values", () => {
      const counts = { "IN-DL": 2, "IN-MH": 10, "IN-KA": 40 };
      const result = computeShadingBuckets(counts);
      expect(result.hasNonZero).toBe(true);

      const b1 = result.getBucket(2);
      const b2 = result.getBucket(10);
      const b3 = result.getBucket(40);
      expect(b1.alpha).toBeLessThanOrEqual(b2.alpha);
      expect(b2.alpha).toBeLessThanOrEqual(b3.alpha);
    });
  });

  describe("many values", () => {
    it("distributes across 5 buckets by quantiles", () => {
      const counts: Record<string, number> = {};
      for (let i = 1; i <= 36; i++) {
        counts[`IN-${i}`] = i * 3; // 3 to 108
      }

      const result = computeShadingBuckets(counts);
      expect(result.hasNonZero).toBe(true);
      expect(result.thresholds).toHaveLength(5);

      const bMin = result.getBucket(3);
      const bMax = result.getBucket(108);

      expect(bMin.bucketIndex).toBe(0);
      expect(bMin.alpha).toBe(SHADING_ALPHAS[0]);

      expect(bMax.bucketIndex).toBe(4);
      expect(bMax.alpha).toBe(SHADING_ALPHAS[4]);
    });
  });

  describe("direct helper functions", () => {
    it("returns empty array for empty inputs in computeQuantileThresholds", () => {
      expect(computeQuantileThresholds([])).toEqual([]);
    });

    it("returns baseline for negative or zero counts", () => {
      const thresholds = [10, 20, 30, 40, 50];
      expect(getShadingBucket(-5, thresholds).bucketIndex).toBe(-1);
      expect(getShadingBucket(0, thresholds).bucketIndex).toBe(-1);
      expect(getShadingBucket(null, thresholds).bucketIndex).toBe(-1);
    });
  });
});

