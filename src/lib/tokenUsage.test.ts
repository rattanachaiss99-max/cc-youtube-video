import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateVideoTokens,
  formatCompactTokens,
  formatDurationLabel,
  formatExactUsageLine,
  normalizeUsageMetadata,
} from "./tokenUsage";

test("estimateVideoTokens calculates video tokens and long-video warning threshold", () => {
  const shortClip = estimateVideoTokens(45);
  assert.equal(shortClip.videoTokens, 13500);
  assert.equal(shortClip.totalEstimatedTokens, 15300);
  assert.equal(shortClip.isLongVideo, false);

  const longClip = estimateVideoTokens(1200);
  assert.equal(longClip.videoTokens, 360000);
  assert.equal(longClip.isLongVideo, true);

  const zeroClip = estimateVideoTokens(0);
  assert.equal(zeroClip.totalEstimatedTokens, 0);
  assert.equal(zeroClip.isLongVideo, false);
});

test("formatDurationLabel formats mm:ss and h:mm:ss cleanly", () => {
  assert.equal(formatDurationLabel(45), "0:45");
  assert.equal(formatDurationLabel(252), "4:12");
  assert.equal(formatDurationLabel(3735), "1:02:15");
});

test("formatCompactTokens formats small, K, and M values", () => {
  assert.equal(formatCompactTokens(850), "850");
  assert.equal(formatCompactTokens(15300), "15.3K");
  assert.equal(formatCompactTokens(181800), "182K");
  assert.equal(formatCompactTokens(1250000), "1.3M");
});

test("normalizeUsageMetadata and formatExactUsageLine format real Gemini usage cleanly", () => {
  assert.equal(normalizeUsageMetadata(undefined), undefined);
  const usage = normalizeUsageMetadata({
    promptTokenCount: 78200,
    candidatesTokenCount: 3210,
    thoughtsTokenCount: 1000,
    totalTokenCount: 82410,
  });
  assert.deepEqual(usage, {
    promptTokens: 78200,
    outputTokens: 3210,
    thinkingTokens: 1000,
    totalTokens: 82410,
  });
  assert.equal(
    formatExactUsageLine(usage!),
    "ใช้จริง 82,410 โทเคน (เข้า 78,200 · ออก 3,210 · คิด 1,000)"
  );
});
