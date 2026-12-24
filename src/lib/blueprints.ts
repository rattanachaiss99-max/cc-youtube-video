import type {
  BlueprintId,
  ChannelConfig,
  GameScript,
  ScriptFormat,
  ScriptLang,
} from "./types";

export interface BlueprintMeta {
  id: BlueprintId;
  format: ScriptFormat;
  nameTh: string;
  nameEn: string;
  descTh: string;
  targetDuration: string;
  beatsCount: number;
}

export const SCRIPT_BLUEPRINTS: BlueprintMeta[] = [
  {
    id: "3-mistakes-short",
    format: "short",
    nameTh: "3 จุดพลาดมือใหม่ (คลิปสั้น 45 วิ)",
    nameEn: "3 Beginner Mistakes (Short)",
    descTh: "ท่อนเปิดหยุดนิ้ว → ข้อพลาด 1 → ข้อพลาด 2 → ทริคเด็ดข้อ 3 → ท่อนปิด",
    targetDuration: "40–50 วินาที",
    beatsCount: 5,
  },
  {
    id: "lore-teaser-short",
    format: "short",
    nameTh: "เบาะแสลับ / อัปเดตใหม่ (คลิปสั้น 45 วิ)",
    nameEn: "Hidden Detail / Update Teaser (Short)",
    descTh: "ท่อนเปิดปมลับ → เบาะแส 1 → เบาะแส 2 → สิ่งที่น่าจับตา → คำถามชวนเมนต์",
    targetDuration: "40–48 วินาที",
    beatsCount: 5,
  },
  {
    id: "character-spotlight-short",
    format: "short",
    nameTh: "เจาะลึก 1 จุดเด่น / วิธีเล่น (คลิปสั้น 50 วิ)",
    nameEn: "Spotlight / Key Feature (Short)",
    descTh: "ท่อนเปิดจุดเด่น → ความสามารถหลัก → วิธีใช้ให้คุ้ม → ข้อควรระวัง → ท่อนปิด",
    targetDuration: "45–55 วินาที",
    beatsCount: 5,
  },
  {
    id: "day1-guide-long",
    format: "long",
    nameTh: "คู่มือมือใหม่วันแรก (คลิปยาว 4–5 นาที)",
    nameEn: "Day-1 Beginner Guide (Long)",
    descTh: "เปิดคลิป → ระบบหลัก → แนวทางการเล่น/อัปเกรด → จุดพลาดอันดับ 1 → เช็กลิสต์วันแรก",
    targetDuration: "4–5 นาที",
    beatsCount: 5,
  },
];

export function formatVoicePreset(
  config: ChannelConfig,
  _format: ScriptFormat
): string {
  const vp = config.voiceProfile;
  const model = vp.ttsModel || "gemini-3.8-flash-lite-tts";
  const thVoice = vp.thVoice || "Kore";
  const enVoice = vp.enVoice || "Kore";
  return `${model} | TH:${thVoice} / EN:${enVoice}`;
}

export function createScriptFromBlueprint(params: {
  blueprintId: BlueprintId;
  gameSlug: string;
  gameName: string;
  lang: ScriptLang;
  topic?: string;
  referenceUrl?: string;
  channelConfig: ChannelConfig;
}): GameScript {
  const {
    blueprintId,
    gameSlug,
    gameName,
    lang,
    topic,
    referenceUrl,
    channelConfig,
  } = params;

  const meta =
    SCRIPT_BLUEPRINTS.find((b) => b.id === blueprintId) ?? SCRIPT_BLUEPRINTS[0];
  const isShort = meta.format === "short";
  const slugTag = blueprintId.replace(/-/g, "_");
  const id = `${meta.format}_${slugTag}_${Date.now().toString().slice(-4)}_${lang}`;
  const topicClean = topic?.trim() || "";
  const preset = formatVoicePreset(channelConfig, meta.format);

  if (blueprintId === "3-mistakes-short") {
    return {
      id,
      filename: `${id}.md`,
      title:
        lang === "th"
          ? topicClean || `3 จุดพลาดมือใหม่ใน ${gameName}`
          : topicClean || `3 Beginner Mistakes in ${gameName}`,
      gameSlug,
      lang,
      format: "short",
      blueprintId,
      referenceUrl,
      targetDuration: meta.targetDuration,
      tone: "Fast-paced Gamer Guide",
      voicePreset: preset,
      isCustom: true,
      beats:
        lang === "th"
          ? [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "ช็อตเกมเพลย์จังหวะพีกหรือจังหวะพลาดเต็มหน้า",
                onScreen: `3 จุดพลาดมือใหม่ ${gameName.toUpperCase()}!`,
                spoken: `<breath> เพิ่งเริ่มเล่น ${gameName} ใช่ไหม... หยุดก่อน! นี่คือสามเรื่องที่มือใหม่พลาดกันบ่อยที่สุดครับ`,
              },
              {
                id: "02_mistake1",
                heading: "[02] MISTAKE 1 (0:04–0:16)",
                visual: "ซูมจุดสำคัญข้อที่ 1 ในเกมเพลย์หรือหน้า UI",
                onScreen: "1. <สรุปข้อ 1 สั้น ๆ>",
                spoken:
                  "ข้อแรก... <อธิบายจุดพลาดที่ 1 แบบภาษาพูด กระชับ ใช้ ... เว้นจังหวะเน้น>",
              },
              {
                id: "03_mistake2",
                heading: "[03] MISTAKE 2 (0:16–0:29)",
                visual: "เทียบหน้าจอทำผิด ❌ กับทำถูก ✅",
                onScreen: "2. <สรุปข้อ 2 สั้น ๆ>",
                spoken:
                  "ข้อสอง... <อธิบายจุดพลาดที่ 2 และผลเสียถ้าเผลอทำผิด>",
              },
              {
                id: "04_tip3",
                heading: "[04] PRO TIP 3 (0:29–0:40)",
                visual: "โชว์ทริค/คอมโบที่ได้ผลลัพธ์คุ้มที่สุด",
                onScreen: "3. <ทริคเด็ดข้อ 3>",
                spoken:
                  "และข้อสาม... <ใส่ทริคที่ช่วยให้เล่นเก่งขึ้นทันที>",
              },
              {
                id: "05_cta",
                heading: "[05] OUTRO / CTA (0:40–0:45)",
                visual: "ช็อตปิดคอมโบเท่ ๆ",
                onScreen: "เซฟไว้ดู! อยากได้ไกด์อะไรเมนต์เลย",
                spoken: `เซฟคลิปนี้ไว้ก่อนลุย ${gameName}... แล้วคอมเมนต์บอกหน่อยว่าคุณติดด่านไหนกันอยู่ครับ!`,
              },
            ]
          : [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "High-impact gameplay cut or boss hit into clean counter",
                onScreen: `3 ${gameName.toUpperCase()} MISTAKES TO AVOID`,
                spoken: `<breath> Just started ${gameName}? Stop... and avoid these three Day One mistakes.`,
              },
              {
                id: "02_mistake1",
                heading: "[02] MISTAKE 1 (0:04–0:16)",
                visual: "Close-up gameplay clip demonstrating Mistake #1",
                onScreen: "1. <SHORT POINT 1>",
                spoken:
                  "First... <explain mistake #1 in two crisp sentences with natural pauses>.",
              },
              {
                id: "03_mistake2",
                heading: "[03] MISTAKE 2 (0:16–0:29)",
                visual: "Side-by-side wrong vs right setup in menu/combat",
                onScreen: "2. <SHORT POINT 2>",
                spoken:
                  "Second... <explain mistake #2 and why it costs damage or resources>.",
              },
              {
                id: "04_tip3",
                heading: "[04] PRO TIP 3 (0:29–0:40)",
                visual: "Crisp combo or mechanic showcase",
                onScreen: "3. <PRO TIP 3>",
                spoken:
                  "And third... <share the highest-value pro tip beginners overlook>.",
              },
              {
                id: "05_cta",
                heading: "[05] OUTRO / CTA (0:40–0:45)",
                visual: "Stylish finisher clip",
                onScreen: "SAVE THIS FOR DAY 1!",
                spoken: `Save this before your next ${gameName} session... and tell me your favorite tip in the comments!`,
              },
            ],
    };
  }

  if (blueprintId === "lore-teaser-short") {
    return {
      id,
      filename: `${id}.md`,
      title:
        lang === "th"
          ? topicClean || `เบาะแสลับใน ${gameName} ที่คนส่วนใหญ่พลาด!`
          : topicClean || `Hidden Clue in ${gameName} You Missed`,
      gameSlug,
      lang,
      format: "short",
      blueprintId,
      referenceUrl,
      targetDuration: meta.targetDuration,
      tone: "Fast-paced Gamer Guide / Lore Breakdown",
      voicePreset: preset,
      isCustom: true,
      beats:
        lang === "th"
          ? [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "ช็อตคัตซีนหรือจุดลับที่คนมองข้าม",
                onScreen: "เบาะแสลับที่หลายคนพลาด!",
                spoken: `<breath> เล่น ${gameName} อยู่ใช่ไหม... มีเบาะแสลับอย่างหนึ่งที่คนส่วนใหญ่กดข้ามไปแบบไม่รู้ตัวครับ!`,
              },
              {
                id: "02_clue1",
                heading: "[02] CLUE 1 (0:04–0:15)",
                visual: "ซูมรายละเอียด/บทสนทนาที่ซ่อนอยู่",
                onScreen: "1. เบาะแสแรก",
                spoken: "ลองสังเกตตรงนี้ครับ... <เล่าเบาะแสที่ 1 ให้เห็นภาพชัด>",
              },
              {
                id: "03_clue2",
                heading: "[03] CLUE 2 (0:15–0:28)",
                visual: "เชื่อมโยงกับตัวละคร/สถานที่หรือตำนาน",
                onScreen: "2. จุดเชื่อมโยงสุดพีก",
                spoken: "และเมื่อเอาไปเชื่อมกับ... <เฉลยจุดเชื่อมโยงหรือทฤษฎีที่น่าสนใจ>",
              },
              {
                id: "04_update",
                heading: "[04] WHAT'S NEXT (0:28–0:39)",
                visual: "ภาพทีเซอร์หรืออัปเดตที่กำลังจะมา",
                onScreen: "จับตาดูอัปเดตต่อไป!",
                spoken: "ถึงจะยังไม่ประกาศทางการ... แต่เตรียมจับตาดูอัปเดตต่อไปไว้ให้ดีครับ <ใส่กำหนดการ/สิ่งที่กำลังจะมา>",
              },
              {
                id: "05_cta",
                heading: "[05] OUTRO / CTA (0:39–0:45)",
                visual: "ช็อตปิดปริศนา",
                onScreen: "เดาถูกไหม? เมนต์คุยกัน!",
                spoken: "เพื่อน ๆ คิดว่าทฤษฎีนี้มีลุ้นแค่ไหน... คอมเมนต์เดากันไว้เลยครับ!",
              },
            ]
          : [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "Quick cut to hidden cutscene or environmental detail",
                onScreen: "DID YOU MISS THIS CLUE?",
                spoken: `<breath> Don't blink... ${gameName} just hid a massive clue that most players walked right past.`,
              },
              {
                id: "02_clue1",
                heading: "[02] CLUE 1 (0:04–0:15)",
                visual: "Zoom on detail/dialogue box",
                onScreen: "1. THE FIRST CLUE",
                spoken: "Look closely right here... <describe clue #1 clearly>.",
              },
              {
                id: "03_clue2",
                heading: "[03] CLUE 2 (0:15–0:28)",
                visual: "Visual link to character/myth/lore reference",
                onScreen: "2. THE HIDDEN CONNECTION",
                spoken: "Now connect that to... <reveal the connection or theory>.",
              },
              {
                id: "04_update",
                heading: "[04] WHAT'S NEXT (0:28–0:39)",
                visual: "Upcoming banner/patch preview",
                onScreen: "WHAT'S COMING NEXT",
                spoken: "It's not confirmed yet, so keep it on your radar — <add upcoming patch timing>.",
              },
              {
                id: "05_cta",
                heading: "[05] OUTRO / CTA (0:39–0:45)",
                visual: "Atmospheric closing shot",
                onScreen: "DROP YOUR THEORY!",
                spoken: "Think this theory is dead-on or totally wild? Drop your take in the comments!",
              },
            ],
    };
  }

  if (blueprintId === "character-spotlight-short") {
    return {
      id,
      filename: `${id}.md`,
      title:
        lang === "th"
          ? topicClean || `รีวิวสั้นใน 45 วิ: คุ้มใช้ไหม? (${gameName})`
          : topicClean || `45-Second Spotlight Breakdown (${gameName})`,
      gameSlug,
      lang,
      format: "short",
      blueprintId,
      referenceUrl,
      targetDuration: meta.targetDuration,
      tone: "Fast-paced Gamer Guide",
      voicePreset: preset,
      isCustom: true,
      beats:
        lang === "th"
          ? [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "ช็อตไฮไลต์จังหวะเด็ด",
                onScreen: "คุ้มไหม? สรุปใน 45 วิ!",
                spoken: `<breath> เรื่องนี้ใน ${gameName} เด็ดจริงหรือแค่กระแส... สรุปให้จบในสี่สิบห้าวินาทีครับ!`,
              },
              {
                id: "02_role",
                heading: "[02] CORE STRENGTH (0:04–0:17)",
                visual: "หน้าข้อมูล + จุดเด่นหลัก",
                onScreen: "จุดเด่น & หน้าที่หลัก",
                spoken: "จุดเด่นที่สุดคือ... <อธิบายจุดแข็งและบทบาทหลักในการเล่น>",
              },
              {
                id: "03_combo",
                heading: "[03] BEST WAY TO USE (0:17–0:31)",
                visual: "คลิปสาธิตวิธีเล่นจริง",
                onScreen: "วิธีใช้ให้คุ้มที่สุด",
                spoken: "วิธีใช้ให้ได้ผลที่สุด... <บอกลำดับหรือเทคนิคที่แนะนำ>",
              },
              {
                id: "04_caveat",
                heading: "[04] WATCH OUT (0:31–0:42)",
                visual: "ชี้ข้อจำกัดหรือเงื่อนไขที่ต้องรู้",
                onScreen: "ข้อควรระวัง!",
                spoken: "แต่มีจุดที่ต้องระวังอย่างหนึ่งครับ... <บอกข้อเสียหรือเงื่อนไขที่ควรรู้ก่อน>",
              },
              {
                id: "05_cta",
                heading: "[05] VERDICT & CTA (0:42–0:48)",
                visual: "ขึ้นสรุปคะแนน/คำตัดสินสั้น ๆ",
                onScreen: "เรื่องต่อไปอยากดูอะไร เมนต์เลย!",
                spoken: "สรุปคือ <แนะนำ/แล้วแต่สไตล์> ... คลิปหน้าอยากให้เจาะลึกเรื่องไหนคอมเมนต์ไว้เลยครับ!",
              },
            ]
          : [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "Peak highlight clip or signature moment",
                onScreen: "WORTH IT? 45s REVIEW!",
                spoken: `<breath> Is this ${gameName} option actually good or pure hype? Here's the full breakdown in 45 seconds.`,
              },
              {
                id: "02_role",
                heading: "[02] CORE STRENGTH (0:04–0:17)",
                visual: "Overview screen + key highlight",
                onScreen: "CORE STRENGTH",
                spoken: "Its biggest strength is... <explain the core role and why it stands out>.",
              },
              {
                id: "03_combo",
                heading: "[03] BEST WAY TO USE (0:17–0:31)",
                visual: "Live gameplay clip showing practical use",
                onScreen: "HOW TO USE IT BEST",
                spoken: "To get the most out of it... <share the best setup, tactic, or sequence>.",
              },
              {
                id: "04_caveat",
                heading: "[04] WATCH OUT (0:31–0:42)",
                visual: "Limitation or condition callout",
                onScreen: "ONE CATCH TO KNOW",
                spoken: "One catch before you commit... <highlight key limitation or requirement>.",
              },
              {
                id: "05_cta",
                heading: "[05] VERDICT & CTA (0:42–0:48)",
                visual: "Verdict graphic + finisher",
                onScreen: "WHAT SHOULD I COVER NEXT?",
                spoken: "Verdict: <worth it / situational / easy skip>. Drop what you want covered next in the comments!",
              },
            ],
    };
  }

  // day1-guide-long
  return {
    id,
    filename: `${id}.md`,
    title:
      lang === "th"
        ? topicClean || `คู่มือมือใหม่ ${gameName} ฉบับรวบรัดใน 4 นาที`
        : topicClean || `${gameName} Beginner Guide in 4 Minutes`,
    gameSlug,
    lang,
    format: isShort ? "short" : "long",
    blueprintId,
    referenceUrl,
    targetDuration: meta.targetDuration,
    tone: "Fast-paced Gamer Guide (ไม่มีน้ำ)",
    voicePreset: preset,
    isCustom: true,
    beats:
      lang === "th"
        ? [
            {
              id: "01_hook",
              heading: "[01] COLD OPEN HOOK (0:00–0:20)",
              visual: "ไฮไลต์เกมเพลย์เร็ว ๆ 3–4 ช็อต",
              onScreen: `คู่มือมือใหม่ ${gameName.toUpperCase()}`,
              spoken: `เพิ่งเริ่มเล่น ${gameName} แล้วงงกับระบบใช่ไหมครับ... ในสี่นาทีนี้ ผมจะสรุปครบทั้งระบบหลัก แนวทางการเล่น จุดพลาดที่ต้องเลี่ยง และเช็กลิสต์วันแรกแบบไม่มีน้ำ เริ่มกันเลยครับ!`,
            },
            {
              id: "02_combat",
              heading: "[02] CHAPTER 1: ระบบหลักของเกม (0:20–1:30)",
              visual: "ฟุตเทจสาธิตลูปการเล่นหลัก",
              onScreen: "CHAPTER 1: CORE GAMEPLAY",
              spoken: "เริ่มจากหัวใจของเกมนี้ก่อนครับ... <อธิบายลูปการเล่นหลักให้เห็นภาพชัด>",
            },
            {
              id: "03_team",
              heading: "[03] CHAPTER 2: แนวทางการเล่นและพัฒนา (1:30–2:30)",
              visual: "หน้าเมนูตั้งค่า/อัปเกรด",
              onScreen: "CHAPTER 2: PROGRESSION",
              spoken: "ต่อมาคือแนวทางเริ่มต้นสำหรับมือใหม่... <แบ่งสิ่งที่ควรโฟกัสช่วงแรก>",
            },
            {
              id: "04_mistake",
              heading: "[04] CHAPTER 3: จุดพลาดอันดับหนึ่งที่ต้องเลี่ยง (2:30–3:20)",
              visual: "หน้าเมนูหรือจังหวะเล่นจริง ขึ้นเครื่องหมาย ❌ vs ✅",
              onScreen: "CHAPTER 3: #1 BEGINNER MISTAKE",
              spoken: "จุดที่มือใหม่พลาดกันหนักที่สุดคือ... <อธิบายระบบที่คนสับสนบ่อยและวิธีทำที่ถูกต้อง>",
            },
            {
              id: "05_outro",
              heading: "[05] CHAPTER 4: เช็กลิสต์วันแรก & OUTRO (3:20–4:15)",
              visual: "ขึ้นเช็กลิสต์ 1-2-3 + End Screen",
              onScreen: "DAY 1 CHECKLIST",
              spoken: `ปิดท้ายด้วยสามอย่างที่ควรทำตั้งแต่วันแรก... หนึ่ง <ข้อ 1> สอง <ข้อ 2> และสาม <ข้อ 3> ถ้าคลิปนี้ช่วยประหยัดเวลาฝากกดไลก์กดติดตาม แล้วเจอกันคลิปหน้าครับ!`,
            },
          ]
        : [
            {
              id: "01_hook",
              heading: "[01] COLD OPEN HOOK (0:00–0:20)",
              visual: "Fast 4-shot montage of gameplay and highlights",
              onScreen: `${gameName.toUpperCase()}: 4-MIN BEGINNER GUIDE`,
              spoken: `Just started ${gameName} and feeling overwhelmed by all the systems? In the next four minutes, I'll cover the core gameplay, progression basics, the #1 beginner trap, and your Day One checklist. Let's jump straight in.`,
            },
            {
              id: "02_combat",
              heading: "[02] CHAPTER 1: Core Gameplay Loop (0:20–1:30)",
              visual: "Annotated gameplay demonstrating core flow",
              onScreen: "CHAPTER 1: CORE GAMEPLAY",
              spoken: "First, let's lock in the core gameplay loop... <explain the core loop clearly>.",
            },
            {
              id: "03_team",
              heading: "[03] CHAPTER 2: Progression Basics (1:30–2:30)",
              visual: "Upgrade or setup menu highlighting priorities",
              onScreen: "CHAPTER 2: PROGRESSION",
              spoken: "Next up — what to focus on first... <break down key early-game priorities>.",
            },
            {
              id: "04_mistake",
              heading: "[04] CHAPTER 3: The #1 Mistake to Avoid (2:30–3:20)",
              visual: "Menu zoom with clear wrong vs right visual",
              onScreen: "CHAPTER 3: #1 MISTAKE",
              spoken: "Now here's the biggest mistake catching new players off guard... <explain the trap and fix>.",
            },
            {
              id: "05_outro",
              heading: "[05] CHAPTER 4: Day One Checklist & Outro (3:20–4:15)",
              visual: "Checklist graphic 1-2-3 + End Screen",
              onScreen: "DAY 1 CHECKLIST",
              spoken: `Finally, here's your quick Day One checklist: one, <step 1>; two, <step 2>; and three, <step 3>. Drop a like if this saved you time, and let me know what ${gameName} guide you want next!`,
            },
          ],
  };
}
