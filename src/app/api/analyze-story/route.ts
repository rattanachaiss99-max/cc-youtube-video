import { NextRequest, NextResponse } from "next/server";
import { callGeminiJson, resolveGeminiApiKey } from "@/lib/geminiServer";
import type { BlueprintId, GlossaryTerm, ScriptFormat } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export interface StoryAnalysisResponse {
  storyTitle: string;
  storySummary: string;
  timeline: Array<{
    time: string;
    phase: string;
    summary: string;
  }>;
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
      apiKey?: string;
    };

    if (!resolveGeminiApiKey(body.apiKey)) {
      return NextResponse.json(
        {
          error:
            "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (เพิ่มใน Vercel Environment Variables หรือใส่ Key ชั่วคราวในช่องด้านบนได้เลยครับ)",
        },
        { status: 400 }
      );
    }

    const transcript = (body.transcript ?? "").trim();
    if (transcript.length < 40) {
      return NextResponse.json(
        {
          error:
            "เนื้อหา Transcript สั้นเกินไป กรุณาดึงจากลิงก์ YouTube หรือวาง Transcript/สรุปอย่างน้อย 1 ย่อหน้าครับ",
        },
        { status: 400 }
      );
    }

    const gameName = body.gameName?.trim() || "Game";
    const truncatedTranscript = transcript.slice(0, 32000);
    const truncatedFacts = (body.factsMarkdown ?? "").slice(0, 6000);
    const existingTerms = (body.existingGlossaryTerms ?? []).slice(0, 120);

    const systemInstruction = `You are a senior gaming content producer and narrative strategist helping a bilingual (Thai + English) gaming creator turn a reference video transcript into:
1. A clean, accurate, well-structured Story / Content Compilation (เรียบเรียงเนื้อเรื่อง/สาระสำคัญ) in natural Thai.
2. Retention breakdown (why the reference works: hooks, open loops, pacing).
3. New game-specific proper nouns/terms not already in the existing glossary (with accurate Thai phonetic TTS reading for ElevenLabs).
4. Four distinct, original, non-plagiarized spin-off episode ideas tailored for the creator's fast-paced gamer guide / detective storytelling channel.

CRITICAL RULES:
- Output STRICT valid JSON matching the exact schema requested. No extra commentary outside JSON.
- Never fabricate game facts that contradict the transcript or game facts reference.
- If the reference video contains sponsor reads / ads (e.g., top-up shops, VPNs), EXCLUDE them completely from the story compilation and ideas.
- For "blueprintId", ONLY choose from: "3-mistakes-short", "lore-teaser-short", "character-spotlight-short", "day1-guide-long".
- For "format", ONLY choose "short" or "long". Provide 3 high-impact "short" ideas (40-55s) and 1 "long" idea (4-6 min).
- For "suggestedGlossary", only include proper nouns/mechanics from this transcript that are NOT already in Existing Glossary Terms.`;

    const userPrompt = `Game: ${gameName}
Reference Video Title: ${body.videoTitle || "Unknown"}
Reference URL: ${body.videoUrl || "N/A"}

Existing Glossary Terms (skip these): ${existingTerms.join(", ") || "None"}

Game Facts Reference (optional context):
${truncatedFacts || "(none)"}

Reference Transcript:
${truncatedTranscript}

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

    const result = await callGeminiJson<StoryAnalysisResponse>({
      apiKey: body.apiKey,
      systemInstruction,
      userPrompt,
      temperature: 0.55,
    });

    return NextResponse.json({ ok: true, analysis: result });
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
