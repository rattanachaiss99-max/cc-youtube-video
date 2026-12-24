import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { resolveGeminiApiKey } from "@/lib/geminiServer";
import {
  convertLegacyTagsToGeminiTts,
  stripAllTtsTags,
  type GeminiTtsModel,
  type GeminiTtsVoice,
} from "@/lib/ttsTags";
import {
  normalizeUsageMetadata,
  type GeminiTokenUsage,
} from "@/lib/tokenUsage";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_VOICES = new Set<GeminiTtsVoice>([
  "Kore",
  "Puck",
  "Charon",
  "Fenrir",
  "Zephyr",
]);

const ALLOWED_MODELS = new Set<GeminiTtsModel>([
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
]);

// Dedicated module-scope client on v1beta for Gemini 3.8 TTS models
// (@google/genai >= 3.0.0 defaults to v1, where TTS returns 404).
const envApiKey = process.env.GEMINI_API_KEY?.trim();
const audioAi = envApiKey
  ? new GoogleGenAI({
      apiKey: envApiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

function getAudioClient(clientKey?: string): GoogleGenAI | null {
  if (audioAi) return audioAi;
  const fallback = resolveGeminiApiKey(clientKey);
  if (!fallback) return null;
  return new GoogleGenAI({
    apiKey: fallback,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      text?: string;
      lang?: "th" | "en";
      voice?: string;
      model?: string;
      style?: string;
      keepVocalTags?: boolean;
      apiKey?: string;
    };

    const client = getAudioClient(body.apiKey);
    if (!client) {
      return NextResponse.json(
        {
          error:
            "ยังไม่ได้ตั้งค่า GEMINI_API_KEY สำหรับสร้างเสียง (กรุณาตั้งค่าที่ Settings > Secrets หรือใส่ Key ชั่วคราวในหน้าสร้างจาก URL)",
        },
        { status: 400 }
      );
    }

    const rawText = (body.text ?? "").trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "ไม่มีข้อความสำหรับสร้างเสียงพูด" },
        { status: 400 }
      );
    }
    if (rawText.length > 15000) {
      return NextResponse.json(
        { error: "ข้อความยาวเกินไปสำหรับการสร้างเสียงครั้งเดียว (ไม่เกิน 15,000 ตัวอักษร) แนะนำกดสร้างทีละท่อนแทนครับ" },
        { status: 400 }
      );
    }

    const lang = body.lang === "en" ? "en" : "th";
    const voice: GeminiTtsVoice = ALLOWED_VOICES.has(
      body.voice as GeminiTtsVoice
    )
      ? (body.voice as GeminiTtsVoice)
      : "Kore";
    const model: GeminiTtsModel = ALLOWED_MODELS.has(
      body.model as GeminiTtsModel
    )
      ? (body.model as GeminiTtsModel)
      : "gemini-3.8-flash-lite-tts";

    // Convert any legacy [bracket] tags cleanly and optionally strip vocal cues for lite model
    const converted = convertLegacyTagsToGeminiTts(rawText);
    const keepVocalTags =
      body.keepVocalTags !== false && model === "gemini-3.8-flash-tts";
    const spokenText = keepVocalTags
      ? converted.text
      : stripAllTtsTags(converted.text);

    if (!spokenText) {
      return NextResponse.json(
        { error: "ไม่พบคำพูดหลังตัดแท็กเสียง" },
        { status: 400 }
      );
    }

    const styleParts = [
      body.style?.trim() ||
        (lang === "th"
          ? "Clear, energetic Thai gaming guide narrator"
          : "Clear, energetic English gaming guide narrator"),
      ...converted.derivedStyleHints,
    ];
    const combinedStyle = styleParts.filter(Boolean).join(", ");

    const interaction = await client.interactions.create({
      model,
      input: [
        {
          type: "text",
          text: spokenText,
          annotations: [
            {
              type: "speech_metadata",
              style: combinedStyle,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: lang === "th" ? "th-TH" : "en-US",
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return NextResponse.json(
        { error: "Gemini TTS ไม่ได้ส่งไฟล์เสียงกลับมา กรุณาลองใหม่อีกครั้งครับ" },
        { status: 502 }
      );
    }

    const rawUsage = (
      interaction as unknown as {
        usage?: {
          total_input_tokens?: number;
          total_output_tokens?: number;
          total_thought_tokens?: number;
          total_tokens?: number;
        };
      }
    ).usage;

    const usage: GeminiTokenUsage | undefined = rawUsage
      ? normalizeUsageMetadata({
          promptTokenCount: rawUsage.total_input_tokens,
          candidatesTokenCount: rawUsage.total_output_tokens,
          thoughtsTokenCount: rawUsage.total_thought_tokens,
          totalTokenCount: rawUsage.total_tokens,
        })
      : undefined;

    return NextResponse.json({
      ok: true,
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      model,
      voice,
      usage,
    });
  } catch (err) {
    const rawErr = err as {
      message?: string;
      status?: number;
      statusCode?: number;
      body?: unknown;
    };
    let detailMsg =
      rawErr instanceof Error
        ? rawErr.message
        : "เกิดข้อผิดพลาดระหว่างสร้างเสียงด้วย Gemini TTS";

    // @google/genai 3.x wraps HTTP errors with opaque httpMeta in message and raw JSON in err.body
    if (typeof rawErr?.body === "string" && rawErr.body.trim()) {
      try {
        const parsed = JSON.parse(rawErr.body) as
          | { error?: { message?: string; status?: string } }
          | Array<{ error?: { message?: string; status?: string } }>;
        const item = Array.isArray(parsed) ? parsed[0] : parsed;
        if (item?.error?.message) {
          detailMsg = item.error.message;
        }
      } catch {
        detailMsg = rawErr.body.slice(0, 300);
      }
    }

    const upstreamStatus = rawErr?.statusCode ?? rawErr?.status;
    const status =
      upstreamStatus === 403 ||
      /403|PERMISSION_DENIED|API_KEY_INVALID/i.test(detailMsg)
        ? 403
        : upstreamStatus === 429 || /429|RESOURCE_EXHAUSTED/i.test(detailMsg)
        ? 429
        : upstreamStatus === 400
        ? 400
        : 500;
    const friendlyMsg =
      status === 429
        ? "โควตา Gemini TTS เต็มชั่วคราว (429) — รอสักครู่หรือสลับเป็นโหมด Lite แล้วลองใหม่ครับ"
        : status === 403 || /API key not valid|API_KEY_INVALID/i.test(detailMsg)
        ? "Gemini API Key ไม่ถูกต้องหรือยังไม่มีสิทธิ์ใช้งานโมเดลเสียง (ตรวจสอบ GEMINI_API_KEY ใน Settings > Secrets)"
        : detailMsg;

    return NextResponse.json({ error: friendlyMsg }, { status });
  }
}
