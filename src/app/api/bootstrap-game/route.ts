import { NextRequest, NextResponse } from "next/server";
import {
  callGeminiJson,
  normalizeYouTubeWatchUrl,
  resolveGeminiApiKey,
} from "@/lib/geminiServer";
import type { GlossaryTerm } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface BootstrappedGamePayload {
  name: string;
  slug: string;
  subtitle: string;
  factsMarkdown: string;
  glossary: GlossaryTerm[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      gameNameHint?: string;
      apiKey?: string;
    };

    if (!resolveGeminiApiKey(body.apiKey)) {
      return NextResponse.json(
        {
          error:
            "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กรุณาเพิ่มใน Vercel Environment Variables หรือตั้งค่าในหน้า 1. สร้างจาก URL ก่อนครับ)",
        },
        { status: 400 }
      );
    }

    const canonicalYt = normalizeYouTubeWatchUrl(body.url);
    if (!canonicalYt) {
      return NextResponse.json(
        {
          error:
            "กรุณาวางลิงก์ YouTube สาธารณะที่ถูกต้อง (รองรับ youtube.com/watch, youtu.be และ Shorts)",
        },
        { status: 400 }
      );
    }

    // Grab reliable video title & author via oEmbed for extra grounding
    let videoTitle = "";
    let videoAuthor = "";
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(
          canonicalYt
        )}&format=json`
      );
      if (oembedRes.ok) {
        const oembed = (await oembedRes.json()) as {
          title?: string;
          author_name?: string;
        };
        videoTitle = oembed.title ?? "";
        videoAuthor = oembed.author_name ?? "";
      }
    } catch {
      // optional metadata
    }

    const systemInstruction = `You are a gaming research specialist bootstrapping a brand-new Game Cartridge inside a bilingual (Thai + English) ElevenLabs voiceover studio.
You are directly WATCHING and LISTENING to a public YouTube video about a video game (e.g., official trailer, gameplay showcase, beginner guide, or lore breakdown).

Your mission:
1. Identify the exact official Game Name, URL-safe slug, and concise Genre/Setting subtitle.
2. Compile a clean, accurate, well-structured Thai Markdown reference document ("factsMarkdown") summarizing ONLY factual information observed/heard in the video (and clearly known official basics matching the video):
   - ## 1. ข้อมูลพื้นฐาน & ธีมเกม (Setting, Premise, Platforms if mentioned)
   - ## 2. ระบบการเล่น & การต่อสู้หลัก (Core Mechanics / Combat Loop / Key Systems)
   - ## 3. ตัวละคร / แฟกชัน / จุดเด่นสำคัญ (Characters, Factions, Notable Features)
   - ## 4. มุมคอนเทนต์ที่น่าทำคลิป (3–4 short content angles based on this video)
3. Extract a high-value Pronunciation Glossary ("glossary") of 15 to 28 key game-specific proper nouns and mechanics terms (game title, world/city names, character names, factions, currencies, combat terms) with:
   - "source": exact official English spelling (e.g., "Silvernia", "Parry", "Wuthering Waves")
   - "th_tts": natural Thai phonetic pronunciation so ElevenLabs Thai TTS pronounces it cleanly without stuttering (e.g., "ซิลเวอร์เนีย", "แพร์รี่", "วูเธอริง เวฟส์")
   - "en_tts": crisp English phonetic or clean reading (e.g., "Silver-nee-ah", "Parry")

CRITICAL RULES:
- Output STRICT valid JSON only. No markdown code fences or extra text outside JSON.
- Never fabricate mechanics or character names that aren't supported by the video.
- Exclude sponsor/ad mentions completely.`;

    const userPrompt = `YouTube Video URL: ${canonicalYt}
YouTube Title: ${videoTitle || "(unknown)"}
YouTube Channel: ${videoAuthor || "(unknown)"}
User Game Name Hint (optional): ${body.gameNameHint?.trim() || "(auto-detect from video)"}

Watch and listen to the attached YouTube video carefully, then return STRICT JSON with this exact schema:
{
  "name": "Exact Game Title (e.g. Arknights: Endfield)",
  "slug": "lowercase-hyphen-slug",
  "subtitle": "Concise genre & setting tagline (e.g. 3D Real-Time Strategy RPG • Sci-Fi Frontier)",
  "factsMarkdown": "# <Game Name> — Facts & Mechanics Reference\\n\\n## 1. ข้อมูลพื้นฐาน & ธีมเกม\\n- ...\\n\\n## 2. ระบบการเล่น & การต่อสู้หลัก\\n- ...\\n\\n## 3. ตัวละคร / แฟกชัน / จุดเด่นสำคัญ\\n- ...\\n\\n## 4. มุมคอนเทนต์ที่น่าทำคลิป\\n- ...",
  "glossary": [
    {
      "source": "ExactTerm",
      "th_tts": "คำอ่านภาษาไทยสำหรับ ElevenLabs",
      "en_tts": "Clean English reading"
    }
  ]
}`;

    const bootstrapped = await callGeminiJson<BootstrappedGamePayload>({
      apiKey: body.apiKey,
      systemInstruction,
      userPrompt,
      youtubeUrl: canonicalYt,
      temperature: 0.45,
    });

    const cleanName =
      body.gameNameHint?.trim() ||
      bootstrapped.name?.trim() ||
      videoTitle ||
      "New Game";

    const cleanSlug =
      (bootstrapped.slug || cleanName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `game-${Date.now()}`;

    const cleanGlossary: GlossaryTerm[] = Array.isArray(bootstrapped.glossary)
      ? bootstrapped.glossary
          .filter((g) => g?.source?.trim())
          .map((g) => ({
            source: g.source.trim(),
            th_tts: (g.th_tts || g.source).trim(),
            en_tts: (g.en_tts || g.source).trim(),
          }))
      : [];

    return NextResponse.json({
      ok: true,
      game: {
        name: cleanName,
        slug: cleanSlug,
        subtitle: bootstrapped.subtitle?.trim() || "AI Bootstrapped Game Project",
        factsMarkdown:
          bootstrapped.factsMarkdown?.trim() ||
          `# ${cleanName} — Facts & Notes\n\nอ้างอิงจาก: ${canonicalYt}`,
        glossary: cleanGlossary,
        sourceUrl: canonicalYt,
        videoTitle,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "วิเคราะห์ลิงก์เพื่อสร้างข้อมูลเกมไม่สำเร็จ",
      },
      { status: 500 }
    );
  }
}
