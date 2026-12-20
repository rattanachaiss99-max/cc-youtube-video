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
    nameTh: "3 จุดพลาดมือใหม่ (Short 45 วิ)",
    nameEn: "3 Beginner Mistakes (Short)",
    descTh: "Hook หยุดนิ้ว → ข้อพลาด 1 → ข้อพลาด 2 → ทริคเด็ดข้อ 3 → CTA",
    targetDuration: "40–50 seconds",
    beatsCount: 5,
  },
  {
    id: "lore-teaser-short",
    format: "short",
    nameTh: "เบาะแสลับ / Teaser แพตช์หน้า (Short 45 วิ)",
    nameEn: "Lore Clue / Update Teaser (Short)",
    descTh: "Hook ปมลับ → เบาะแส 1 → เบาะแส 2 → ตารางอัปเดต → คำถามชวนเมนต์",
    targetDuration: "40–48 seconds",
    beatsCount: 5,
  },
  {
    id: "character-spotlight-short",
    format: "short",
    nameTh: "เจาะลึก 1 ตัวละคร / คอมโบ (Short 50 วิ)",
    nameEn: "Character / Build Spotlight (Short)",
    descTh: "Hook จุดเด่น → โรลและจุดแข็ง → คอมโบ/วิธีเล่น → ข้อควรระวัง → CTA",
    targetDuration: "45–55 seconds",
    beatsCount: 5,
  },
  {
    id: "day1-guide-long",
    format: "long",
    nameTh: "คู่มือมือใหม่วันแรก (YouTube 4–5 นาที)",
    nameEn: "Day-1 Beginner Guide (Long)",
    descTh: "Cold Open → ระบบต่อสู้หลัก → การจัดทีม/ปั้นตัว → จุดพลาดอันดับ 1 → เช็กลิสต์วันแรก",
    targetDuration: "4–5 minutes",
    beatsCount: 5,
  },
];

export function formatVoicePreset(
  config: ChannelConfig,
  format: ScriptFormat
): string {
  const vp = config.voiceProfile;
  const speed = format === "short" ? vp.shortSpeed : vp.longSpeed;
  const stability = format === "short" ? vp.shortStability : vp.longStability;
  return `${vp.defaultModel} | Speed ${speed} | Stability ${stability} | Similarity ${
    format === "short" ? vp.shortSimilarity : vp.longSimilarity
  }`;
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
          ? `[SHORT] ${topicClean || `3 จุดพลาดมือใหม่ใน ${gameName}`}`
          : `[SHORT] ${topicClean || `3 Beginner Mistakes in ${gameName}`}`,
      gameSlug,
      lang,
      format: "short",
      status: "scripting",
      blueprintId,
      referenceUrl,
      targetDuration: meta.targetDuration,
      tone: "Fast-paced Gamer Guide",
      elevenLabsPreset: preset,
      isCustom: true,
      beats:
        lang === "th"
          ? [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "ช็อตเกมเพลย์จังหวะพีกหรือจังหวะพลาดเต็มหน้า",
                onScreen: `3 จุดพลาดมือใหม่ ${gameName.toUpperCase()}!`,
                spoken: `[excited] เพิ่งเริ่มเล่น ${gameName} ใช่ไหม... หยุดก่อน! นี่คือสามเรื่องที่มือใหม่พลาดกันบ่อยที่สุดครับ`,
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
                spoken: `[excited] Just started ${gameName}? Stop... and avoid these three Day One mistakes.`,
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
          ? `[SHORT] ${topicClean || `เบาะแสลับใน ${gameName} ที่คนส่วนใหญ่พลาด!`}`
          : `[SHORT] ${topicClean || `Hidden Clue in ${gameName} You Missed`}`,
      gameSlug,
      lang,
      format: "short",
      status: "scripting",
      blueprintId,
      referenceUrl,
      targetDuration: meta.targetDuration,
      tone: "Fast-paced Gamer Guide / Lore Breakdown",
      elevenLabsPreset: preset,
      isCustom: true,
      beats:
        lang === "th"
          ? [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "ช็อตคัตซีนหรือจุดลับที่คนมองข้าม",
                onScreen: "เบาะแสลับที่หลายคนพลาด!",
                spoken: `[excited] เล่น ${gameName} อยู่ใช่ไหม... มีเบาะแสลับอย่างหนึ่งที่คนส่วนใหญ่กดข้ามไปแบบไม่รู้ตัวครับ!`,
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
                visual: "ภาพทีเซอร์แพตช์หน้าหรือแบนเนอร์ใหม่",
                onScreen: "เตรียมตัวก่อนแพตช์หน้า!",
                spoken: "ถึงเกมจะยังไม่ประกาศทางการ... แต่เตรียมจับตาดูแพตช์หน้าไว้ให้ดีครับ <ใส่กำหนดการ/สิ่งที่กำลังจะมา>",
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
                spoken: `[excited] Don't blink... ${gameName} just hid a massive clue that most players walked right past.`,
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
          ? `[SHORT] ${topicClean || `รีวิวสั้นใน 45 วิ: คุ้มปั้นไหม? (${gameName})`}`
          : `[SHORT] ${topicClean || `45-Second Character Breakdown (${gameName})`}`,
      gameSlug,
      lang,
      format: "short",
      status: "scripting",
      blueprintId,
      referenceUrl,
      targetDuration: meta.targetDuration,
      tone: "Fast-paced Gamer Guide",
      elevenLabsPreset: preset,
      isCustom: true,
      beats:
        lang === "th"
          ? [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "ช็อตอัลติ/ท่าไม้ตายของตัวละคร",
                onScreen: "คุ้มเปิดไหม? สรุปใน 45 วิ!",
                spoken: `[excited] ตัวนี้ใน ${gameName} เก่งจริงหรือแค่สวย... สรุปให้จบในสี่สิบห้าวินาทีครับ!`,
              },
              {
                id: "02_role",
                heading: "[02] ROLE & STRENGTH (0:04–0:17)",
                visual: "หน้าโปรไฟล์ตัวละคร + จุดเด่นสกิล",
                onScreen: "โรล & จุดแข็งหลัก",
                spoken: "จุดเด่นที่สุดของตัวนี้คือ... <ระบุโรล ธาตุ และหน้าที่ในทีม>",
              },
              {
                id: "03_combo",
                heading: "[03] BEST COMBO / TEAM (0:17–0:31)",
                visual: "คลิปคอมโบจริง + ไอคอนเพื่อนร่วมทีม",
                onScreen: "คอมโบ & ทีมที่เข้าขา",
                spoken: "วิธีเล่นให้แรงที่สุด... <บอกลำดับกดสกิลและตัวละครที่ควรจับคู่ด้วย>",
              },
              {
                id: "04_caveat",
                heading: "[04] WATCH OUT (0:31–0:42)",
                visual: "ชี้ข้อจำกัด/อาวุธหรือเงื่อนไขที่ต้องระวัง",
                onScreen: "ข้อควรระวังก่อนปั้น!",
                spoken: "แต่มีจุดที่ต้องระวังอย่างหนึ่งครับ... <บอกข้อเสียหรือเงื่อนไขอาวุธ/ทีม>",
              },
              {
                id: "05_cta",
                heading: "[05] VERDICT & CTA (0:42–0:48)",
                visual: "ขึ้นสรุปคะแนน/คำตัดสินสั้น ๆ",
                onScreen: "ตัวต่อไปอยากดูใคร เมนต์เลย!",
                spoken: "สรุปคือ <คุ้มเปิด/ข้ามได้> ... คลิปหน้าอยากให้รีวิวตัวไหนคอมเมนต์ไว้เลยครับ!",
              },
            ]
          : [
              {
                id: "01_hook",
                heading: "[01] HOOK (0:00–0:04)",
                visual: "Ultimate animation or big burst showcase",
                onScreen: "WORTH PULLING? 45s REVIEW!",
                spoken: `[excited] Is this ${gameName} unit actually meta or pure hype? Here's the full breakdown in 45 seconds.`,
              },
              {
                id: "02_role",
                heading: "[02] ROLE & STRENGTH (0:04–0:17)",
                visual: "Character sheet + core passive highlight",
                onScreen: "ROLE & CORE STRENGTH",
                spoken: "Their biggest strength is... <state combat role, element, and why they shine>.",
              },
              {
                id: "03_combo",
                heading: "[03] BEST COMBO / TEAM (0:17–0:31)",
                visual: "Live rotation clip + squad icons",
                onScreen: "OPTIMAL ROTATION & TEAM",
                spoken: "To maximize damage... <explain simple rotation and best teammates>.",
              },
              {
                id: "04_caveat",
                heading: "[04] WATCH OUT (0:31–0:42)",
                visual: "Weapon/investment requirement callout",
                onScreen: "ONE CATCH TO KNOW",
                spoken: "One catch before you pull... <highlight weapon/team requirement or weakness>.",
              },
              {
                id: "05_cta",
                heading: "[05] VERDICT & CTA (0:42–0:48)",
                visual: "Verdict graphic + finisher",
                onScreen: "WHO SHOULD I REVIEW NEXT?",
                spoken: "Verdict: <must-pull / solid / easy skip>. Drop who you want broken down next in the comments!",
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
        ? `[LONG] ${topicClean || `คู่มือมือใหม่ ${gameName} ฉบับรวบรัดใน 4 นาที`}`
        : `[LONG] ${topicClean || `${gameName} Beginner Guide in 4 Minutes`}`,
    gameSlug,
    lang,
    format: isShort ? "short" : "long",
    status: "scripting",
    blueprintId,
    referenceUrl,
    targetDuration: meta.targetDuration,
    tone: "Fast-paced Gamer Guide (ไม่มีน้ำ)",
    elevenLabsPreset: preset,
    isCustom: true,
    beats:
      lang === "th"
        ? [
            {
              id: "01_hook",
              heading: "[01] COLD OPEN HOOK (0:00–0:20)",
              visual: "ไฮไลต์เกมเพลย์เร็ว ๆ 3–4 ช็อต",
              onScreen: `คู่มือมือใหม่ ${gameName.toUpperCase()}`,
              spoken: `เพิ่งเริ่มเล่น ${gameName} แล้วงงกับระบบใช่ไหมครับ... ในสี่นาทีนี้ ผมจะสรุปครบทั้งระบบสู้ วิธีจัดทีม จุดพลาดที่ต้องเลี่ยง และเช็กลิสต์วันแรกแบบไม่มีน้ำ เริ่มกันเลยครับ!`,
            },
            {
              id: "02_combat",
              heading: "[02] CHAPTER 1: ระบบต่อสู้หลัก (0:20–1:30)",
              visual: "ฟุตเทจสาธิตลูปต่อสู้หลัก + สโลว์โมชัน",
              onScreen: "CHAPTER 1: CORE COMBAT LOOP",
              spoken: "เริ่มจากหัวใจของเกมนี้ก่อนครับ... <อธิบายลูปการต่อสู้หลักให้เห็นภาพชัด>",
            },
            {
              id: "03_team",
              heading: "[03] CHAPTER 2: การจัดทีมและปั้นตัวละคร (1:30–2:30)",
              visual: "หน้าจัดทีม + ตารางโรลตัวละคร",
              onScreen: "CHAPTER 2: TEAM BUILDING",
              spoken: "ต่อมาคือสูตรจัดทีมสำหรับมือใหม่... <แบ่งโรลหลักที่ควรมีในทีม>",
            },
            {
              id: "04_mistake",
              heading: "[04] CHAPTER 3: จุดพลาดอันดับหนึ่งที่ต้องเลี่ยง (2:30–3:20)",
              visual: "หน้าเมนูอัปเกรด/อาวุธ ขึ้นเครื่องหมาย ❌ vs ✅",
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
              visual: "Fast 4-shot montage of combat and world highlights",
              onScreen: `${gameName.toUpperCase()}: 4-MIN BEGINNER GUIDE`,
              spoken: `Just started ${gameName} and feeling overwhelmed by all the systems? In the next four minutes, I'll cover the core combat loop, team building, the #1 beginner trap, and your Day One checklist. Let's jump straight in.`,
            },
            {
              id: "02_combat",
              heading: "[02] CHAPTER 1: Core Combat Loop (0:20–1:30)",
              visual: "Annotated gameplay demonstrating core combat flow",
              onScreen: "CHAPTER 1: CORE COMBAT LOOP",
              spoken: "First, let's lock in the combat loop... <explain the core loop clearly>.",
            },
            {
              id: "03_team",
              heading: "[03] CHAPTER 2: Team Building Basics (1:30–2:30)",
              visual: "Squad menu highlighting core roles",
              onScreen: "CHAPTER 2: TEAM BUILDING",
              spoken: "Next up — building a balanced team... <break down essential roles>.",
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
