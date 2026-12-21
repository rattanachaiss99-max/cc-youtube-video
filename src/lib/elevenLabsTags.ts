export type TagCategoryKey =
  | "emotion"
  | "vocalizations"
  | "delivery"
  | "character"
  | "sfx";

export interface ElevenLabsTagItem {
  tag: string;
  hintTh: string;
}

export interface ElevenLabsTagCategory {
  key: TagCategoryKey;
  label: string;
  labelTh: string;
  badgeClass: string;
  tags: ElevenLabsTagItem[];
}

export const ELEVENLABS_V3_TAG_CATEGORIES: ElevenLabsTagCategory[] = [
  {
    key: "emotion",
    label: "Emotion",
    labelTh: "อารมณ์",
    badgeClass: "border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/25",
    tags: [
      { tag: "[excited]", hintTh: "ตื่นเต้น เร้าใจ (เหมาะเปิด Hook)" },
      { tag: "[playful]", hintTh: "ขี้เล่น แซวสนุก" },
      { tag: "[menacing]", hintTh: "ข่มขู่ น่าเกรงขาม (Lore ดาร์ก)" },
      { tag: "[angry]", hintTh: "โกรธ จริงจังเข้มข้น" },
      { tag: "[bored]", hintTh: "เบื่อหน่าย เฉยชา" },
      { tag: "[tired]", hintTh: "เหนื่อยล้า อ่อนแรง" },
      { tag: "[weak]", hintTh: "เสียงแผ่ว อ่อนแอ" },
    ],
  },
  {
    key: "vocalizations",
    label: "Vocalizations",
    labelTh: "เสียงอาการ",
    badgeClass: "border-sky-500/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/25",
    tags: [
      { tag: "[sighing]", hintTh: "ถอนหายใจ (เวลาเล่าจุดพลาด)" },
      { tag: "[chuckling]", hintTh: "หัวเราะเบา ๆ ในลำคอ" },
      { tag: "[laughing]", hintTh: "หัวเราะ" },
      { tag: "[gasping]", hintTh: "เฮือก ตกใจ (จังหวะหักมุม)" },
      { tag: "[sharp exhale]", hintTh: "พ่นลมหายใจแรง" },
      { tag: "[scoffing]", hintTh: "หัวเราะเยาะ เหยียดเบา ๆ" },
      { tag: "[clears throat]", hintTh: "กระแอมก่อนเข้าประเด็น" },
      { tag: "[coughing]", hintTh: "ไอ" },
      { tag: "[sniffling]", hintTh: "สูดจมูก เศร้า" },
      { tag: "[yawning]", hintTh: "หาว" },
      { tag: "[humming]", hintTh: "ฮัมเพลงในลำคอ" },
      { tag: "[panting]", hintTh: "หอบเหนื่อย (ฉากสู้/หนี)" },
    ],
  },
  {
    key: "delivery",
    label: "Delivery",
    labelTh: "จังหวะการพูด",
    badgeClass: "border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/25",
    tags: [
      { tag: "[pause]", hintTh: "หยุดเว้นจังหวะก่อนเฉลย" },
      { tag: "[whispering]", hintTh: "กระซิบ (ความลับ / เบาะแส)" },
      { tag: "[slowly]", hintTh: "พูดช้าลงเน้นคำสำคัญ" },
      { tag: "[softly]", hintTh: "พูดนุ่มนวล เบาลง" },
      { tag: "[voice breaking]", hintTh: "เสียงสั่นเครือ (ฉากเศร้า)" },
      { tag: "[singing]", hintTh: "ร้องเป็นทำนอง" },
    ],
  },
  {
    key: "character",
    label: "Character",
    labelTh: "เสียงตัวละคร",
    badgeClass: "border-violet-500/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/25",
    tags: [
      { tag: "[sleepy drowsy voice]", hintTh: "เสียงง่วงสะลึมสะลือ" },
      { tag: "[witch voice]", hintTh: "เสียงแม่มดลึกลับ" },
      { tag: "[drunken voice]", hintTh: "เสียงคนเมา" },
    ],
  },
  {
    key: "sfx",
    label: "Sound effects",
    labelTh: "เอฟเฟกต์เสียง",
    badgeClass: "border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/25",
    tags: [
      { tag: "[drum roll]", hintTh: "รัวกลองก่อนเฉลย/จัดอันดับ" },
      { tag: "[heartbeat]", hintTh: "เสียงหัวใจเต้น (ลุ้น/หักมุม)" },
      { tag: "[rain falling]", hintTh: "เสียงฝนตก (บรรยากาศ Silvernia)" },
      { tag: "[echoing]", hintTh: "เสียงก้อง (Mind Palace / ความทรงจำ)" },
      { tag: "[knocking on door]", hintTh: "เสียงเคาะประตู" },
      { tag: "[bell ringing]", hintTh: "เสียงระฆัง/กระดิ่ง" },
      { tag: "[keyboard typing]", hintTh: "เสียงพิมพ์คีย์บอร์ด" },
      { tag: "[phone ringing]", hintTh: "เสียงโทรศัพท์ดัง" },
      { tag: "[crowd cheering]", hintTh: "เสียงคนเฮเชียร์" },
      { tag: "[applause]", hintTh: "เสียงปรบมือ" },
      { tag: "[engine starting]", hintTh: "เสียงสตาร์ตเครื่องยนต์" },
      { tag: "[dog barking]", hintTh: "เสียงหมาเห่า" },
    ],
  },
];

export function getRecommendedTagsForTone(toneStyle?: string): string[] {
  const t = (toneStyle || "").toLowerCase();
  if (
    t.includes("นักสืบ") ||
    t.includes("ลึกลับ") ||
    t.includes("detective") ||
    t.includes("mystery") ||
    t.includes("lore")
  ) {
    return [
      "[whispering]",
      "[slowly]",
      "[menacing]",
      "[gasping]",
      "[pause]",
      "[heartbeat]",
      "[rain falling]",
      "[echoing]",
    ];
  }
  if (
    t.includes("เล่าข่าว") ||
    t.includes("รีวิว") ||
    t.includes("สนุก") ||
    t.includes("เป็นกันเอง") ||
    t.includes("casual") ||
    t.includes("review")
  ) {
    return [
      "[playful]",
      "[chuckling]",
      "[sighing]",
      "[excited]",
      "[drum roll]",
      "[pause]",
    ];
  }
  if (
    !t ||
    t.includes("ไกด์") ||
    t.includes("กระชับ") ||
    t.includes("ฉับไว") ||
    t.includes("guide") ||
    t.includes("fast-paced")
  ) {
    return [
      "[excited]",
      "[pause]",
      "[chuckling]",
      "[playful]",
      "[sighing]",
    ];
  }
  // Custom tone: balanced general picks
  return ["[excited]", "[pause]", "[whispering]", "[chuckling]", "[slowly]"];
}

export function buildGeminiV3TagPromptBlock(
  format: "short" | "long",
  toneStyle?: string
): string {
  const maxTags = format === "short" ? "3 to 5" : "8 to 12";
  const lines = ELEVENLABS_V3_TAG_CATEGORIES.map(
    (cat) => `- ${cat.label}: ${cat.tags.map((t) => t.tag).join(", ")}`
  ).join("\n");
  const recommended = getRecommendedTagsForTone(toneStyle);
  const toneMatchLine = toneStyle?.trim()
    ? `- Tone-matched priority picks for "${toneStyle.trim()}": ${recommended.join(", ")} (favor tags that reinforce this exact tone, or pick closer matches from the official list above).`
    : `- Prioritize these versatile picks: ${recommended.join(", ")}.`;

  return `ELEVENLABS V3 AUDIO TAGS (ENABLED):
- Sprinkle ${maxTags} expressive audio tags strategically across the script (never spam tags on every sentence).
- You MUST ONLY use tags from this EXACT official list (do NOT invent any other bracketed tags):
${lines}
- Placement rule: Put emotion/delivery tags right before the sentence with a space after (e.g. "[excited] เพิ่งเริ่มเล่น..."). Put sound effect tags like [heartbeat] or [rain falling] cleanly separated by a space or newline so Thai speech stays crisp.
${toneMatchLine}`;
}
