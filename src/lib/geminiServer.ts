import { normalizeYouTubeWatchUrl } from "./youtube";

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

export async function callGeminiJson<T>({
  apiKey,
  model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
  systemInstruction,
  userPrompt,
  youtubeUrl,
  temperature = 0.65,
}: GeminiJsonOptions): Promise<T> {
  const resolvedKey = resolveGeminiApiKey(apiKey);
  if (!resolvedKey) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กรุณาเพิ่ม GEMINI_API_KEY ใน Vercel Environment Variables หรือใส่ชั่วคราวในช่อง API Key ด้านบน)"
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
      generationConfig: {
        temperature,
        responseMimeType: "application/json",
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
    throw new Error(`Gemini API error: ${errDetail}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  return JSON.parse(cleaned) as T;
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
      "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กรุณาเพิ่ม GEMINI_API_KEY ใน Vercel Environment Variables หรือใส่ชั่วคราวในช่อง API Key)"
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
