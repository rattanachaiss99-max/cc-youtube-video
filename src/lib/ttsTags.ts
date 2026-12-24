export type TtsTagCategoryKey = "vocal" | "backchannel" | "pacing";

export type GeminiTtsVoice = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export type GeminiTtsModel =
  | "gemini-3.8-flash-lite-tts"
  | "gemini-3.8-flash-tts";

export interface GeminiTtsVoiceOption {
  id: GeminiTtsVoice;
  label: string;
  hintTh: string;
}

export const GEMINI_TTS_VOICES: GeminiTtsVoiceOption[] = [
  { id: "Kore", label: "Kore", hintTh: "หญิง · คมชัด มั่นใจ" },
  { id: "Zephyr", label: "Zephyr", hintTh: "หญิง · สดใส เป็นกันเอง" },
  { id: "Puck", label: "Puck", hintTh: "ชาย · ร่าเริง สนุกสนาน" },
  { id: "Charon", label: "Charon", hintTh: "ชาย · สุขุม นุ่มลึก" },
  { id: "Fenrir", label: "Fenrir", hintTh: "ชาย · ทรงพลัง กระฉับกระเฉง" },
];

export interface GeminiTtsModelOption {
  id: GeminiTtsModel;
  label: string;
  shortLabel: string;
  hintTh: string;
}

export const GEMINI_TTS_MODELS: GeminiTtsModelOption[] = [
  {
    id: "gemini-3.8-flash-lite-tts",
    label: "Flash Lite TTS (ไว · ประหยัด)",
    shortLabel: "Lite (ไว)",
    hintTh: "เหมาะสำหรับอ่านสคริปต์ทั่วไป ไวและประหยัดโทเคน",
  },
  {
    id: "gemini-3.8-flash-tts",
    label: "Flash TTS (อารมณ์ & เสียงอาการ)",
    shortLabel: "Flash (อารมณ์)",
    hintTh: "รองรับเสียงอาการ <laugh>, <gasp>, <breath> และโต้ตอบ |yeah|",
  },
];

export interface TtsTagItem {
  tag: string;
  hintTh: string;
}

export interface TtsTagCategory {
  key: TtsTagCategoryKey;
  label: string;
  labelTh: string;
  tags: TtsTagItem[];
}

export const GEMINI_TTS_TAG_CATEGORIES: TtsTagCategory[] = [
  {
    key: "vocal",
    label: "Vocal Bursts",
    labelTh: "เสียงอาการ",
    tags: [
      { tag: "<breath>", hintTh: "สูดหายใจ / เว้นจังหวะก่อนพูด" },
      { tag: "<chuckle>", hintTh: "หัวเราะเบา ๆ ในลำคอ" },
      { tag: "<laugh>", hintTh: "หัวเราะสนุก" },
      { tag: "<gasp>", hintTh: "เฮือก ตกใจ (จังหวะหักมุม)" },
      { tag: "<sigh>", hintTh: "ถอนหายใจ (เวลาเล่าจุดพลาด)" },
      { tag: "<cough>", hintTh: "กระแอมก่อนเข้าประเด็น" },
      { tag: "<yawn>", hintTh: "หาว / ง่วง" },
    ],
  },
  {
    key: "backchannel",
    label: "Backchanneling",
    labelTh: "เสียงโต้ตอบ",
    tags: [
      { tag: "|oh|", hintTh: "โอ้ / อ๋อ (จังหวะสังเกต)" },
      { tag: "|mhm|", hintTh: "อือฮึ / รับคำเป็นธรรมชาติ" },
      { tag: "|yeah|", hintTh: "ใช่เลย / เสริมจังหวะเล่า" },
    ],
  },
  {
    key: "pacing",
    label: "Pacing",
    labelTh: "จังหวะพูด",
    tags: [
      { tag: "...", hintTh: "หยุดเว้นจังหวะสั้น ๆ" },
      { tag: "—", hintTh: "ตัดจังหวะเน้นคำสำคัญ" },
    ],
  },
];

/** Maps legacy square-bracket tags found in older scripts to native Gemini TTS cues. */
const LEGACY_TAG_MAP: Record<string, { vocal?: string; style?: string }> = {
  "[excited]": { style: "energetic, excited gamer guide" },
  "[playful]": { style: "playful, friendly tone" },
  "[menacing]": { style: "dark, suspenseful, commanding tone" },
  "[angry]": { style: "intense, firm tone" },
  "[bored]": { style: "flat, unimpressed tone" },
  "[tired]": { style: "tired, weary tone" },
  "[weak]": { style: "soft, faint tone" },
  "[whispering]": { style: "quiet, whispering mysterious tone" },
  "[slowly]": { style: "slow, deliberate pacing" },
  "[softly]": { style: "soft, gentle tone" },
  "[voice breaking]": { style: "emotional, trembling voice" },
  "[pause]": { vocal: "..." },
  "[sighing]": { vocal: "<sigh>" },
  "[chuckling]": { vocal: "<chuckle>" },
  "[laughing]": { vocal: "<laugh>" },
  "[gasping]": { vocal: "<gasp>" },
  "[sharp exhale]": { vocal: "<breath>" },
  "[scoffing]": { vocal: "<chuckle>" },
  "[clears throat]": { vocal: "<cough>" },
  "[coughing]": { vocal: "<cough>" },
  "[yawning]": { vocal: "<yawn>" },
  "[panting]": { vocal: "<breath>" },
};

const INLINE_TTS_TAG_REGEX =
  /<(?:breath|chuckle|laugh|gasp|sigh|cough|yawn|snort|groan|scream)>|\|(?:yeah|mhm|oh|uh-huh|right)\||\[[a-zA-Z0-9_\-\s]+\]/gi;

export function detectTtsTags(text: string): string[] {
  const matches = text.match(INLINE_TTS_TAG_REGEX) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of matches) {
    const normalized = m.toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      out.push(normalized);
    }
  }
  return out;
}

export function stripAllTtsTags(text: string): string {
  return text
    .replace(INLINE_TTS_TAG_REGEX, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .trim();
}

export function convertLegacyTagsToGeminiTts(text: string): {
  text: string;
  derivedStyleHints: string[];
} {
  const styleHints: string[] = [];
  const seenStyles = new Set<string>();

  const converted = text.replace(/\[[a-zA-Z0-9_\-\s]+\]\s*/g, (fullMatch) => {
    const key = fullMatch.trim().toLowerCase();
    const mapped = LEGACY_TAG_MAP[key];
    if (!mapped) {
      // Remove unknown legacy SFX / bracket cues so TTS won't read them aloud
      return "";
    }
    if (mapped.style && !seenStyles.has(mapped.style)) {
      seenStyles.add(mapped.style);
      styleHints.push(mapped.style);
    }
    return mapped.vocal ? `${mapped.vocal} ` : "";
  });

  return {
    text: converted.replace(/[ \t]{2,}/g, " ").trim(),
    derivedStyleHints: styleHints,
  };
}

export function getRecommendedTagsForTone(toneStyle?: string): string[] {
  const t = (toneStyle || "").toLowerCase();
  if (
    t.includes("นักสืบ") ||
    t.includes("ลึกลับ") ||
    t.includes("detective") ||
    t.includes("mystery") ||
    t.includes("lore")
  ) {
    return ["<breath>", "<gasp>", "<sigh>", "|oh|", "...", "—"];
  }
  if (
    t.includes("เล่าข่าว") ||
    t.includes("รีวิว") ||
    t.includes("สนุก") ||
    t.includes("เป็นกันเอง") ||
    t.includes("casual") ||
    t.includes("review")
  ) {
    return ["<chuckle>", "<laugh>", "|yeah|", "|oh|", "<sigh>", "..."];
  }
  if (
    !t ||
    t.includes("ไกด์") ||
    t.includes("กระชับ") ||
    t.includes("ฉับไว") ||
    t.includes("guide") ||
    t.includes("fast-paced")
  ) {
    return ["<breath>", "<chuckle>", "<gasp>", "|yeah|", "..."];
  }
  return ["<breath>", "<chuckle>", "<sigh>", "|oh|", "..."];
}

export function buildGeminiTtsTagPromptBlock(
  format: "short" | "long",
  toneStyle?: string
): string {
  const maxTags = format === "short" ? "2 to 4" : "5 to 9";
  const lines = GEMINI_TTS_TAG_CATEGORIES.map(
    (cat) => `- ${cat.label}: ${cat.tags.map((t) => t.tag).join(", ")}`
  ).join("\n");
  const recommended = getRecommendedTagsForTone(toneStyle);
  const toneMatchLine = toneStyle?.trim()
    ? `- Tone-matched priority picks for "${toneStyle.trim()}": ${recommended.join(", ")}.`
    : `- Prioritize these versatile picks: ${recommended.join(", ")}.`;

  return `GEMINI TTS EXPRESSIVE CUES (ENABLED):
- Sprinkle ${maxTags} expressive Gemini TTS cues strategically across the script (never spam cues on every sentence).
- ONLY use cues from this EXACT supported list (do NOT invent square-bracket tags like [excited] or SFX tags):
${lines}
- Placement rule: Put vocal bursts inline where natural (e.g. "เพิ่งเริ่มเล่น... <breath> หยุดก่อนครับ!" or "<chuckle> อันนี้หลายคนโดนหลอก").
${toneMatchLine}`;
}
