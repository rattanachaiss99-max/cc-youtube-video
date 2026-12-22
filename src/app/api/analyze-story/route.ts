import { NextRequest, NextResponse } from "next/server";
import {
  callGeminiJsonWithUsage,
  resolveGeminiApiKey,
} from "@/lib/geminiServer";
import {
  fetchYouTubeOembed,
  normalizeYouTubeWatchUrl,
} from "@/lib/youtube";
import type { BlueprintId, GlossaryTerm, ScriptFormat } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export type AnalysisMode = "fast" | "multimodal";

export interface VisualAudioHighlight {
  time: string;
  visual: string;
  audioCue: string;
  whyUseIt: string;
}

export interface StoryAnalysisResponse {
  modeUsed?: AnalysisMode;
  storyTitle: string;
  storySummary: string;
  timeline: Array<{
    time: string;
    phase: string;
    summary: string;
  }>;
  visualAndAudioHighlights?: VisualAudioHighlight[];
  retentionSecrets: string[];
  suggestedGlossary: GlossaryTerm[];
  episodeIdeas: Array<{
    id: string;
    titleTh: string;
    titleEn: string;
    format: ScriptFormat;
    blueprintId: BlueprintId;
    hookIdeaTh: string;
    angleSummary: string;
    whyItWorks: string;
  }>;
}

export async function GET() {
  return NextResponse.json({
    serverKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      gameName?: string;
      videoTitle?: string;
      videoUrl?: string;
      transcript?: string;
      factsMarkdown?: string;
      existingGlossaryTerms?: string[];
      analysisMode?: AnalysisMode;
      toneStyle?: string;
      apiKey?: string;
    };

    if (!resolveGeminiApiKey(body.apiKey)) {
      return NextResponse.json(
        {
          error:
            "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (เพิ่มค่านี้ที่ฝั่งเซิร์ฟเวอร์ หรือใส่ Key ชั่วคราวในช่องด้านบนได้เลยครับ)",
        },
        { status: 400 }
      );
    }

    const requestedMode: AnalysisMode =
      body.analysisMode === "multimodal" ? "multimodal" : "fast";
    const canonicalYt = normalizeYouTubeWatchUrl(body.videoUrl);
    const transcript = (body.transcript ?? "").trim();

    if (requestedMode === "multimodal") {
      if (!canonicalYt) {
        return NextResponse.json(
          {
            error:
              "โหมด Deep Multimodal (ดูภาพ + ฟังเสียง) ต้องวางลิงก์ YouTube สาธารณะก่อนครับ",
          },
          { status: 400 }
        );
      }
    } else if (transcript.length < 40) {
      return NextResponse.json(
        {
          error:
            "โหมด Fast ต้องมีซับไตเติล/Transcript อย่างน้อย 1 ย่อหน้า — หากคลิปนี้ไม่มีซับ ให้สลับเป็นโหมด Deep Multimodal (ดูภาพ + ฟังเสียง) ได้เลยครับ!",
        },
        { status: 400 }
      );
    }

    const gameName = body.gameName?.trim() || "Game";
    const truncatedTranscript = transcript.slice(0, 32000);
    const truncatedFacts = (body.factsMarkdown ?? "").slice(0, 6000);
    const existingTerms = (body.existingGlossaryTerms ?? []).slice(0, 120);
    const toneStyle =
      body.toneStyle?.trim() ||
      "เกมเมอร์สายไกด์ กระชับ ฉับไว เข้าประเด็นเร็ว (Fast-paced Gamer Guide)";

    // Fetch clean video title & channel via lightweight oEmbed (no caption scraping)
    let resolvedTitle = body.videoTitle?.trim() || "";
    let resolvedAuthor = "";
    if (canonicalYt && !resolvedTitle) {
      const oembed = await fetchYouTubeOembed(canonicalYt);
      if (oembed?.title) resolvedTitle = oembed.title;
      if (oembed?.author_name) resolvedAuthor = oembed.author_name;
    }

    const multimodalExtraInstructions =
      requestedMode === "multimodal"
        ? `
MULTIMODAL VIDEO + AUDIO INSTRUCTIONS (CRITICAL):
- You are directly WATCHING the video frames AND LISTENING to the real audio track of this YouTube video (in addition to any subtitle text provided below).
- Pay close attention to:
  1. Actual spoken words, tone, in-game cutscene voice lines, and distinct SFX/music shifts.
  2. Visual details on screen: exact game UI text, character names, attack flash colors (e.g., yellow parry vs red dodge), boss transitions, subtitles burned into the video.
  3. If auto-generated transcript text contains typos (e.g., misheard proper nouns), ALWAYS trust what you actually HEAR in the audio and SEE spelled on screen!
- Populate "visualAndAudioHighlights" with 4 to 6 standout timestamped moments you actually saw and heard, describing both the visual action and the audio/voice/SFX cue so the creator can use them for editing.`
        : `
- Populate "visualAndAudioHighlights" with 3 to 5 inferred key moments from the transcript (note audio/quote cues if marked).`;

    const systemInstruction = `You are a senior gaming content producer and narrative strategist helping a bilingual (Thai + English) gaming creator turn a reference video into:
1. A clean, accurate, well-structured Story / Content Compilation (เรียบเรียงเนื้อเรื่อง/สาระสำคัญ) in natural Thai.
2. Key visual & audio moments with timestamps.
3. Retention breakdown (why the reference works: hooks, open loops, pacing).
4. New game-specific proper nouns/terms not already in the existing glossary (with accurate Thai phonetic TTS reading for ElevenLabs).
5. Four distinct, original, non-plagiarized spin-off episode ideas tailored to the requested script tone: "${toneStyle}".
${multimodalExtraInstructions}

CRITICAL RULES:
- Output STRICT valid JSON matching the exact schema requested. No extra commentary outside JSON.
- Never fabricate game facts that contradict the video, audio, transcript, or game facts reference.
- If the reference video contains sponsor reads / ads (e.g., top-up shops, VPNs), EXCLUDE them completely from the story compilation and ideas.
- For "blueprintId", ONLY choose from: "3-mistakes-short", "lore-teaser-short", "character-spotlight-short", "day1-guide-long".
- For "format", ONLY choose "short" or "long". Provide 3 high-impact "short" ideas (40-55s) and 1 "long" idea (4-6 min).
- For "suggestedGlossary", only include proper nouns/mechanics from this video that are NOT already in Existing Glossary Terms.`;

    const userPrompt = `Analysis Mode: ${
      requestedMode === "multimodal"
        ? "DEEP MULTIMODAL (Video + Audio + Optional Subtitle Cross-Check)"
        : "FAST (Subtitle/Transcript Only)"
    }
Game: ${gameName}
Target Script Tone: ${toneStyle}
Reference Video Title: ${resolvedTitle || "Unknown"}
Reference URL: ${canonicalYt || body.videoUrl || "N/A"}

Existing Glossary Terms (skip these): ${existingTerms.join(", ") || "None"}

Game Facts Reference (optional context):
${truncatedFacts || "(none)"}

Subtitle / Transcript Text (optional cross-reference):
${truncatedTranscript || "(No subtitle provided — rely fully on watching the attached YouTube video & listening to its audio!)"}

Return JSON with this exact structure:
{
  "storyTitle": "หัวข้อสรุปเนื้อเรื่องภาษาไทยแบบกระชับน่าสนใจ",
  "storySummary": "สรุปเนื้อเรื่อง/สาระหลักทั้งหมดเป็นภาษาไทย 1-2 ย่อหน้า อ่านเข้าใจภาพรวมทันที",
  "timeline": [
    {
      "time": "00:00-01:15",
      "phase": "ชื่อช่วงเหตุการณ์สั้น ๆ (ภาษาไทย)",
      "summary": "สรุปเหตุการณ์หรือประเด็นหลักในช่วงนี้แบบชัดเจน (ภาษาไทย)"
    }
  ],
  "visualAndAudioHighlights": [
    {
      "time": "00:05-00:12",
      "visual": "สิ่งที่เห็นบนจอจริง (ฉากเกมเพลย์, UI, ตัวละคร, คัตซีน)",
      "audioCue": "เสียงที่ได้ยินจริง (น้ำเสียง, คำพูดคัตซีน, เสียง SFX/ดนตรี)",
      "whyUseIt": "เหมาะเอาไปใช้เป็น Hook / B-roll ตรงไหนในคลิปเรา"
    }
  ],
  "retentionSecrets": [
    "เทคนิคดึงคนดูข้อที่ 1 ที่ควรหยิบโครงสร้างมาปรับใช้ (ภาษาไทย)",
    "เทคนิคดึงคนดูข้อที่ 2",
    "เทคนิคดึงคนดูข้อที่ 3"
  ],
  "suggestedGlossary": [
    {
      "source": "ExactEnglishTerm",
      "th_tts": "คำอ่านภาษาไทยให้ ElevenLabs อ่านชัดไม่เพี้ยน",
      "en_tts": "Phonetic or clean English reading"
    }
  ],
  "episodeIdeas": [
    {
      "id": "idea_1",
      "titleTh": "ชื่อตอนภาษาไทยที่น่าคลิก",
      "titleEn": "Punchy English title",
      "format": "short",
      "blueprintId": "lore-teaser-short",
      "hookIdeaTh": "ประโยคเปิด Hook 2-3 วินาทีแรกภาษาไทย",
      "angleSummary": "มุมเล่าเรื่องและประเด็นที่จะหยิบมาพูด (ภาษาไทย 2-3 บรรทัด)",
      "whyItWorks": "เหตุผลว่าทำไมตอนนี้จะดึงยอดวิว/แชร์ได้ดี"
    }
  ]
}`;

    const { data: result, usage } =
      await callGeminiJsonWithUsage<StoryAnalysisResponse>({
        apiKey: body.apiKey,
        systemInstruction,
        userPrompt,
        youtubeUrl:
          requestedMode === "multimodal" ? canonicalYt ?? undefined : undefined,
        temperature: 0.55,
      });

    return NextResponse.json({
      ok: true,
      videoTitle: resolvedTitle || undefined,
      videoAuthor: resolvedAuthor || undefined,
      usage,
      analysis: {
        ...result,
        modeUsed: requestedMode,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดระหว่างให้ Gemini เรียบเรียงเนื้อเรื่อง",
      },
      { status: 500 }
    );
  }
}
