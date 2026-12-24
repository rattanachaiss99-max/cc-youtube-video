import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateTtsTokens,
  estimateVideoTokens,
  formatCompactTokens,
  formatDurationLabel,
  formatExactUsageLine,
  getDurationFailureMessage,
  normalizeUsageMetadata,
  parseManualDurationInput,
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

test("parseManualDurationInput handles minutes, mm:ss, h:mm:ss, seconds, and rejects invalid values", () => {
  assert.equal(parseManualDurationInput("4"), 240);
  assert.equal(parseManualDurationInput("4.5"), 270);
  assert.equal(parseManualDurationInput("5 นาที"), 300);
  assert.equal(parseManualDurationInput("3:30"), 210);
  assert.equal(parseManualDurationInput("1:02:15"), 3735);
  assert.equal(parseManualDurationInput("90s"), 90);
  assert.equal(parseManualDurationInput("45 วินาที"), 45);
  assert.equal(parseManualDurationInput(""), null);
  assert.equal(parseManualDurationInput("0"), null);
  assert.equal(parseManualDurationInput("abc"), null);
  assert.equal(parseManualDurationInput("1:99"), null);
});

test("getDurationFailureMessage returns clear Thai reason messages", () => {
  assert.ok(getDurationFailureMessage("embed_disabled").includes("ปิดการฝัง"));
  assert.ok(getDurationFailureMessage("unavailable").includes("ส่วนตัว"));
  assert.ok(getDurationFailureMessage("live_or_unknown").includes("ไลฟ์สด"));
  assert.ok(getDurationFailureMessage("timeout").includes("ไม่ทัน"));
});

test("estimateTtsTokens calculates input + audio tokens and high-usage threshold", () => {
  const empty = estimateTtsTokens("   ", "en");
  assert.equal(empty.totalEstimatedTokens, 0);
  assert.equal(empty.isHighTtsUsage, false);

  const shortEn = estimateTtsTokens("Hello world, this is a quick guide!", "en");
  assert.ok(shortEn.inputTokens > 0);
  assert.ok(shortEn.audioTokens > 0);
  assert.equal(shortEn.totalEstimatedTokens, shortEn.inputTokens + shortEn.audioTokens);
  assert.equal(shortEn.isHighTtsUsage, false);

  const longTh = estimateTtsTokens("ก".repeat(2500), "th");
  assert.equal(longTh.isHighTtsUsage, true);
  assert.ok(longTh.totalEstimatedTokens >= 4000);
});

