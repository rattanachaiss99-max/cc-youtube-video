import test from "node:test";
import assert from "node:assert/strict";
import {
  convertLegacyTagsToGeminiTts,
  detectTtsTags,
  stripAllTtsTags,
} from "./ttsTags";
import { calculateTtsStats } from "./ttsEngine";

test("detectTtsTags finds native Gemini TTS vocal/backchannel cues and legacy tags", () => {
  const sample =
    "[excited] เริ่มเลย! <breath> อันนี้เด็ดมาก <chuckle> ใช่ไหม |yeah|";
  const tags = detectTtsTags(sample);
  assert.deepEqual(tags, ["[excited]", "<breath>", "<chuckle>", "|yeah|"]);
});

test("convertLegacyTagsToGeminiTts maps legacy vocal cues and extracts style hints", () => {
  const res = convertLegacyTagsToGeminiTts(
    "[excited] หยุดก่อน! [pause] [chuckling] หลายคนพลาด [rain falling] ตรงนี้"
  );
  assert.equal(res.text, "หยุดก่อน! ... <chuckle> หลายคนพลาด ตรงนี้");
  assert.deepEqual(res.derivedStyleHints, ["energetic, excited gamer guide"]);
});

test("stripAllTtsTags removes native Gemini and legacy tags cleanly", () => {
  assert.equal(
    stripAllTtsTags("<breath> สวัสดีครับ <chuckle> [excited] พร้อมลุย |yeah|"),
    "สวัสดีครับ พร้อมลุย"
  );
});

test("calculateTtsStats excludes Gemini TTS tags from spoken duration estimation", () => {
  const withTags = calculateTtsStats("<breath> <chuckle> สวัสดีครับเพื่อน ๆ |yeah|", "th");
  const plain = calculateTtsStats("สวัสดีครับเพื่อน ๆ", "th");
  assert.equal(withTags.estMinSec, plain.estMinSec);
  assert.equal(withTags.estMaxSec, plain.estMaxSec);
});
