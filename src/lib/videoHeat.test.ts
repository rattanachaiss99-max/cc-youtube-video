import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateVideoHeatScore,
  formatCompactCount,
  formatRelativeAgeTh,
} from "./videoHeat";

const FIXED_NOW = Date.parse("2026-12-24T00:00:00.000Z");

test("calculateVideoHeatScore scores hot, good, and normal videos accurately", () => {
  assert.equal(calculateVideoHeatScore(null, FIXED_NOW), null);
  assert.equal(calculateVideoHeatScore({}, FIXED_NOW), null);

  const hot = calculateVideoHeatScore(
    {
      viewCount: 300_000,
      likeCount: 18_000, // 6%
      commentCount: 2_100, // 0.7%
      publishedAt: "2026-12-21T00:00:00.000Z", // 3 days old => 100K/day
    },
    FIXED_NOW
  );
  assert.ok(hot);
  assert.equal(hot.level, "hot");
  assert.ok(hot.score >= 75);
  assert.equal(hot.viewsPerDay, 100_000);
  assert.equal(hot.likeRatePct, 6);

  const normal = calculateVideoHeatScore(
    {
      viewCount: 400,
      likeCount: 4, // 1%
      commentCount: 0,
      publishedAt: "2026-06-24T00:00:00.000Z", // ~6 months old
    },
    FIXED_NOW
  );
  assert.ok(normal);
  assert.equal(normal.level, "normal");
  assert.ok(normal.score < 45);
});

test("formatCompactCount and formatRelativeAgeTh handle boundaries cleanly", () => {
  assert.equal(formatCompactCount(612), "612");
  assert.equal(formatCompactCount(14_200), "14.2K");
  assert.equal(formatCompactCount(142_000), "142K");
  assert.equal(formatCompactCount(1_250_000), "1.3M");

  assert.equal(formatRelativeAgeTh("2026-12-24T00:00:00.000Z", FIXED_NOW), "วันนี้");
  assert.equal(formatRelativeAgeTh("2026-12-21T00:00:00.000Z", FIXED_NOW), "3 วันก่อน");
  assert.equal(formatRelativeAgeTh("2026-12-10T00:00:00.000Z", FIXED_NOW), "2 สัปดาห์ก่อน");
  assert.equal(formatRelativeAgeTh("2026-09-24T00:00:00.000Z", FIXED_NOW), "3 เดือนก่อน");
  assert.equal(formatRelativeAgeTh("2025-12-20T00:00:00.000Z", FIXED_NOW), "1 ปีก่อน");
});
