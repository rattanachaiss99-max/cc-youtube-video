import { NextRequest, NextResponse } from "next/server";
import { buildGeminiTtsTagPromptBlock } from "@/lib/ttsTags";
import { callGeminiJson, resolveGeminiApiKey } from "@/lib/geminiServer";
import type {
  BlueprintId,
  ChannelConfig,
  ScriptBeat,
  ScriptFormat,
  ScriptLang,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface GeneratedScriptPayload {
  title: string;
  targetDuration: string;
  tone: string;
  beats: ScriptBeat[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      gameName?: string;
      gameSlug?: string;
      lang?: ScriptLang;
      format?: ScriptFormat;
      blueprintId?: BlueprintId;
      ideaTitle?: string;
      ideaAngle?: string;
      hookIdea?: string;
      toneStyle?: string;
      storySummary?: string;
      timelineText?: string;
      visualHighlightsText?: string;
      transcriptExcerpt?: string;
      factsMarkdown?: string;
      channelConfig?: ChannelConfig;
      includeTtsTags?: boolean;
      includeV3Tags?: boolean;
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

    const lang: ScriptLang = body.lang === "en" ? "en" : "th";
    const format: ScriptFormat = body.format === "long" ? "long" : "short";
    const gameName = body.gameName?.trim() || "Game";
    const guardrails = body.channelConfig?.pacingGuardrails;

    const lengthGuidance =
      format === "short"
        ? lang === "th"
          ? `TOTAL spoken length across all beats MUST be between 750 and ${
              guardrails?.shortMaxCharsTh ?? 980
            } Thai characters (~38 to 48 seconds at fast gamer-guide pace). Exactly 5 tight beats: [01] HOOK (0:00-0:04), [02] BEAT 1, [03] BEAT 2, [04] BEAT 3, [05] OUTRO / CTA.`
          : `TOTAL spoken length across all beats MUST be between 115 and ${
              guardrails?.shortMaxWordsEn ?? 160
            } English words (~40 to 55 seconds at fast gamer-guide pace). Exactly 5 tight beats: [01] HOOK (0:00-0:04), [02] BEAT 1, [03] BEAT 2, [04] BEAT 3, [05] OUTRO / CTA.`
        : lang === "th"
        ? `TOTAL spoken length across all beats should be roughly 3,200 to ${
            guardrails?.longTargetCharsTh ?? 4500
          } Thai characters (~3.5 to 4.5 minutes). Split into 5 clear chapters: [01] COLD OPEN HOOK, [02] CHAPTER 1, [03] CHAPTER 2, [04] CHAPTER 3, [05] CHAPTER 4 & OUTRO.`
        : `TOTAL spoken length across all beats should be roughly 580 to ${
            guardrails?.longTargetWordsEn ?? 750
          } English words (~3.5 to 4.5 minutes). Split into 5 clear chapters: [01] COLD OPEN HOOK, [02] CHAPTER 1, [03] CHAPTER 2, [04] CHAPTER 3, [05] CHAPTER 4 & OUTRO.`;

    const languageRules =
      lang === "th"
        ? `- Write natural, crisp SPOKEN Thai ("ภาษาพูดของเกมเมอร์ที่รู้จริง กระชับ ฉับไว ไม่มีน้ำ ไม่ใช้ภาษาราชการ").
- NO slow greetings like "สวัสดีครับวันนี้เราจะมา...". Jump straight into the Hook in the first 2 seconds.
- Use ellipses (...) and spaces intentionally to control Gemini TTS breathing & emphasis pauses.
- Keep original English game proper nouns (like Silvernia, Parry, Identity, Bryony) in English inside "spoken" — our studio's Glossary automatically converts them to Thai phonetics for Gemini TTS!
- Write spoken Thai numbers as Thai words when mixed into Thai sentences (e.g. "สามเรื่อง", "หนึ่งจุดศูนย์", "สี่มกราคม") so TTS doesn't stumble.`
        : `- Write crisp, punchy SPOKEN English in a fast-paced gamer guide tone (zero fluff, active verbs).
- NO slow greetings. Hit the hook in the first 2-3 seconds.
- Use ellipses (...) and em-dashes (—) for natural Gemini TTS rhythm and dramatic emphasis.`;

    const includeTtsTags =
      body.includeTtsTags !== undefined
        ? body.includeTtsTags !== false
        : body.includeV3Tags !== false;

    const ttsTagSection = includeTtsTags
      ? `\n\n${buildGeminiTtsTagPromptBlock(format, body.toneStyle)}`
      : `\n\n- Do NOT include inline TTS cue tags like <breath>, <chuckle>, or |yeah| in the spoken text (target model is Lite plain TTS).`;

    const systemInstruction = `You are an elite gaming YouTube / TikTok / Shorts voiceover scriptwriter optimizing scripts specifically for Gemini Text-to-Speech (TTS).
Your job is to transform a compiled story/reference angle into a 100% ORIGINAL spoken script (NEVER translate or copy sentences verbatim from the reference).

STYLE & PACING RULES:
${languageRules}
- ${lengthGuidance}
- Tone requested: ${body.toneStyle || "Fast-paced Gamer Guide (กระชับ ฉับไว เข้าประเด็นเร็ว)"}${ttsTagSection}
- Output STRICT valid JSON only. No markdown fences or extra text.`;

    const userPrompt = `Game: ${gameName}
Target Language: ${lang.toUpperCase()}
Target Format: ${format === "short" ? "Vertical 9:16 Short" : "Horizontal 16:9 YouTube Long"}
Blueprint Style: ${body.blueprintId || "custom"}

Selected Episode Concept:
- Title Idea: ${body.ideaTitle || "Original Episode"}
- Angle / Focus: ${body.ideaAngle || ""}
- Hook Seed: ${body.hookIdea || ""}

Compiled Story Summary:
${(body.storySummary || "").slice(0, 4000)}

Story Timeline:
${(body.timelineText || "").slice(0, 5000)}

Observed Visual & Audio Highlights (use these to write sharp, accurate Visual Cues):
${(body.visualHighlightsText || "(none)").slice(0, 3000)}

Relevant Transcript Excerpt (for factual accuracy only — DO NOT copy phrasing):
${(body.transcriptExcerpt || "").slice(0, 12000)}

Game Facts Reference:
${(body.factsMarkdown || "").slice(0, 4000)}

Return JSON with this exact schema:
{
  "title": "<Final punchy title in ${lang.toUpperCase()} — do NOT add [SHORT] or [LONG] prefix>",
  "targetDuration": "${format === "short" ? "40–50 seconds" : "4–5 minutes"}",
  "tone": "${body.toneStyle || "Fast-paced Gamer Guide"}",
  "beats": [
    {
      "id": "01_hook",
      "heading": "[01] HOOK (0:00–0:04)",
      "visual": "Concrete gameplay/cutscene visual cue for editing",
      "onScreen": "SHORT 3-5 WORD ON-SCREEN CALLOUT",
      "spoken": "Spoken voiceover line tailored for Gemini TTS"
    }
  ]
}`;

    const generated = await callGeminiJson<GeneratedScriptPayload>({
      apiKey: body.apiKey,
      systemInstruction,
      userPrompt,
      temperature: 0.7,
    });

    if (!Array.isArray(generated.beats) || generated.beats.length === 0) {
      throw new Error("Gemini did not return valid script beats.");
    }

    return NextResponse.json({
      ok: true,
      script: {
        title: String(generated.title || "")
          .replace(/^\[(SHORT|LONG)\]\s*/i, "")
          .trim(),
        targetDuration:
          generated.targetDuration ||
          (format === "short" ? "40–50 seconds" : "4–5 minutes"),
        tone: generated.tone || body.toneStyle || "Fast-paced Gamer Guide",
        beats: generated.beats.map((b, i) => ({
          id: b.id || `beat_${String(i + 1).padStart(2, "0")}`,
          heading: b.heading || `[${String(i + 1).padStart(2, "0")}] BEAT`,
          visual: b.visual || "",
          onScreen: b.onScreen || "",
          spoken: b.spoken || "",
        })),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดระหว่างสร้างสคริปต์พูดด้วย Gemini",
      },
      { status: 500 }
    );
  }
}
