import { normalizeYouTubeWatchUrl } from "./youtube";
import {
  normalizeUsageMetadata,
  type GeminiTokenUsage,
} from "./tokenUsage";

export interface GeminiJsonOptions {
  apiKey?: string;
  model?: string;
  systemInstruction: string;
  userPrompt: string;
  youtubeUrl?: string;
  temperature?: number;
}

export function resolveGeminiApiKey(clientKey?: string): string | null {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const fromClient = clientKey?.trim();
  if (fromClient) return fromClient;
  return null;
}

/**
 * Safely sanitizes common LLM JSON glitches (markdown fences, trailing commas
 * before } or ], unescaped newlines/tabs inside string literals) without
 * corrupting valid string content.
 */
function sanitizeLlmJson(raw: string): string {
  let s = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // Extract outermost JSON object if stray prose wraps it
  const firstBrace = s.indexOf("{");
  const lastBrace = s.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    s = s.slice(firstBrace, lastBrace + 1);
  }

  // Pass 1: Escape raw control chars inside string literals & strip JS comments outside strings
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        out += "\\r";
      } else if (ch === "\t") {
        out += "\\t";
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') {
        out += ch;
        inString = true;
      } else if (ch === "/" && s[i + 1] === "/") {
        // Skip single-line comment outside strings
        while (i < s.length && s[i] !== "\n") i++;
      } else {
        out += ch;
      }
    }
  }

  // Pass 2: Remove trailing commas before } or ] outside strings
  let finalOut = "";
  inString = false;
  escaped = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (inString) {
      finalOut += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else {
      if (ch === '"') {
        finalOut += ch;
        inString = true;
      } else if (ch === ",") {
        // Look ahead past whitespace for } or ]
        let j = i + 1;
        while (j < out.length && /\s/.test(out[j])) j++;
        if (out[j] === "}" || out[j] === "]") {
          continue; // drop trailing comma
        }
        finalOut += ch;
      } else {
        finalOut += ch;
      }
    }
  }

  return finalOut;
}

function tryParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    try {
      return JSON.parse(sanitizeLlmJson(raw)) as T;
    } catch {
      return null;
    }
  }
}

async function repairBrokenJsonWithGemini<T>(
  brokenText: string,
  endpoint: string,
  isThinkingModel: boolean
): Promise<T> {
  const genConfig: Record<string, unknown> = {
    temperature: 0,
    maxOutputTokens: 16384,
    responseMimeType: "application/json",
  };
  if (isThinkingModel) {
    genConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: {
        parts: [
          {
            text: "You are a strict JSON syntax repairer. Fix any malformed JSON (trailing commas, unescaped quotes, missing brackets/braces) and return ONLY valid JSON preserving all original Thai/English content.",
          },
        ],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Repair this JSON so it parses cleanly with JSON.parse():\n\n${brokenText.slice(
                0,
                30000
              )}`,
            },
          ],
        },
      ],
      generationConfig: genConfig,
    }),
  });

  if (!res.ok) {
    throw new Error("Gemini JSON repair failed.");
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    }>;
  };
  const repairedRaw =
    data.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  const parsed = tryParseJson<T>(repairedRaw);
  if (!parsed) {
    throw new Error(
      "AI ตอบกลับรูปแบบข้อมูลไม่สมบูรณ์ (ลองกดวิเคราะห์ใหม่อีกครั้งครับ)"
    );
  }
  return parsed;
}

export async function callGeminiJsonWithUsage<T>({
  apiKey,
  model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
  systemInstruction,
  userPrompt,
  youtubeUrl,
  temperature = 0.65,
}: GeminiJsonOptions): Promise<{ data: T; usage?: GeminiTokenUsage }> {
  const resolvedKey = resolveGeminiApiKey(apiKey);
  if (!resolvedKey) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กรุณาเพิ่มค่านี้ที่ฝั่งเซิร์ฟเวอร์ หรือใส่ชั่วคราวในช่อง API Key ด้านบน)"
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(resolvedKey)}`;

  const parts: Array<
    | { text: string }
    | { file_data: { file_uri: string } }
  > = [];

  const canonicalYt = normalizeYouTubeWatchUrl(youtubeUrl);
  if (canonicalYt) {
    parts.push({
      file_data: {
        file_uri: canonicalYt,
      },
    });
  }

  parts.push({ text: userPrompt });

  const isThinkingModel = /2\.5|thinking/i.test(model);
  const generationConfig: Record<string, unknown> = {
    temperature,
    maxOutputTokens: 16384,
    responseMimeType: "application/json",
  };
  if (isThinkingModel) {
    generationConfig.thinkingConfig = { thinkingBudget: 1024 };
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts,
        },
      ],
      generationConfig,
    }),
  });

  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) errDetail = errJson.error.message;
    } catch {
      // ignore
    }
    throw new Error(`Gemini API error: ${errDetail}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      finishReason?: string;
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      thoughtsTokenCount?: number;
      totalTokenCount?: number;
    };
  };

  const usage = normalizeUsageMetadata(data.usageMetadata);

  const cand = data.candidates?.[0];
  const rawText =
    cand?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!rawText) {
    throw new Error("Gemini ไม่ได้ส่งข้อความกลับมา กรุณาลองใหม่อีกครั้งครับ");
  }

  const parsed = tryParseJson<T>(rawText);
  if (parsed) {
    return { data: parsed, usage };
  }

  // Automatic 1-shot JSON repair fallback
  const repaired = await repairBrokenJsonWithGemini<T>(
    rawText,
    endpoint,
    isThinkingModel
  );
  return { data: repaired, usage };
}

export async function callGeminiJson<T>(
  options: GeminiJsonOptions
): Promise<T> {
  const { data } = await callGeminiJsonWithUsage<T>(options);
  return data;
}

export interface GroundedSearchResult {
  text: string;
  sources: Array<{ title: string; uri: string }>;
}

export async function callGeminiWithGoogleSearch(params: {
  apiKey?: string;
  model?: string;
  systemInstruction: string;
  userPrompt: string;
}): Promise<GroundedSearchResult> {
  const resolvedKey = resolveGeminiApiKey(params.apiKey);
  if (!resolvedKey) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กรุณาเพิ่มค่านี้ที่ฝั่งเซิร์ฟเวอร์ หรือใส่ชั่วคราวในช่อง API Key)"
    );
  }

  const model =
    params.model || process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(resolvedKey)}`;

  // Note: Gemini REST API does not allow responseMimeType: "application/json" alongside google_search tool.
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: params.systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: params.userPrompt }],
        },
      ],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.3,
      },
    }),
  });

  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) errDetail = errJson.error.message;
    } catch {
      // ignore
    }
    throw new Error(`Gemini Search error: ${errDetail}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
      };
    }>;
  };

  const cand = data.candidates?.[0];
  const text =
    cand?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  const seen = new Set<string>();
  const sources: Array<{ title: string; uri: string }> = [];
  for (const chunk of cand?.groundingMetadata?.groundingChunks ?? []) {
    const uri = chunk.web?.uri?.trim();
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({
      title: chunk.web?.title?.trim() || uri,
      uri,
    });
  }

  return { text, sources };
}
