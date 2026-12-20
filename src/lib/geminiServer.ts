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

export function normalizeYouTubeWatchUrl(rawUrl?: string): string | null {
  const trimmed = rawUrl?.trim() ?? "";
  if (!trimmed) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return `https://www.youtube.com/watch?v=${trimmed}`;
  }
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id)
        ? `https://www.youtube.com/watch?v=${id}`
        : null;
    }
    if (u.searchParams.has("v")) {
      const id = u.searchParams.get("v") || "";
      return /^[A-Za-z0-9_-]{11}$/.test(id)
        ? `https://www.youtube.com/watch?v=${id}`
        : null;
    }
    const match = u.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
    if (match) return `https://www.youtube.com/watch?v=${match[1]}`;
  } catch {
    const fallback = trimmed.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/);
    if (fallback) return `https://www.youtube.com/watch?v=${fallback[1]}`;
  }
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
