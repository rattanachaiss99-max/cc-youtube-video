export interface GeminiTokenUsage {
  promptTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
}

/**
 * Gemini 2.5 Flash standard resolution multimodal video rate:
 * ~258 tokens/sec video (1 FPS) + 32 tokens/sec audio + metadata ≈ 300 tokens/sec.
 */
export const VIDEO_TOKENS_PER_SECOND = 300;
export const LONG_VIDEO_WARNING_SECONDS = 15 * 60; // 15 minutes
export const ESTIMATED_PROMPT_OVERHEAD_TOKENS = 1800;

export function estimateVideoTokens(durationSeconds: number): {
  videoTokens: number;
  totalEstimatedTokens: number;
  isLongVideo: boolean;
} {
  const safeSeconds = Math.max(0, Math.round(durationSeconds));
  const videoTokens = safeSeconds * VIDEO_TOKENS_PER_SECOND;
  const totalEstimatedTokens =
    safeSeconds > 0 ? videoTokens + ESTIMATED_PROMPT_OVERHEAD_TOKENS : 0;

  return {
    videoTokens,
    totalEstimatedTokens,
    isLongVideo: safeSeconds > LONG_VIDEO_WARNING_SECONDS,
  };
}

export function formatDurationLabel(durationSeconds: number): string {
  const total = Math.max(0, Math.round(durationSeconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(
      seconds
    ).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatCompactTokens(tokens: number): string {
  const safe = Math.max(0, Math.round(tokens));
  if (safe >= 1_000_000) {
    const val = (safe / 1_000_000).toFixed(safe >= 10_000_000 ? 0 : 1);
    return `${val.replace(/\.0$/, "")}M`;
  }
  if (safe >= 1_000) {
    const val = (safe / 1_000).toFixed(safe >= 100_000 ? 0 : 1);
    return `${val.replace(/\.0$/, "")}K`;
  }
  return safe.toLocaleString("en-US");
}

export function normalizeUsageMetadata(raw?: {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  totalTokenCount?: number;
}): GeminiTokenUsage | undefined {
  if (!raw) return undefined;
  const promptTokens = Math.max(0, Math.round(raw.promptTokenCount ?? 0));
  const outputTokens = Math.max(0, Math.round(raw.candidatesTokenCount ?? 0));
  const thinkingTokens = Math.max(0, Math.round(raw.thoughtsTokenCount ?? 0));
  const totalTokens = Math.max(
    0,
    Math.round(
      raw.totalTokenCount ?? promptTokens + outputTokens + thinkingTokens
    )
  );
  if (totalTokens === 0 && promptTokens === 0 && outputTokens === 0) {
    return undefined;
  }
  return {
    promptTokens,
    outputTokens,
    thinkingTokens,
    totalTokens,
  };
}

export function formatExactUsageLine(usage: GeminiTokenUsage): string {
  const parts = [
    `เข้า ${usage.promptTokens.toLocaleString("en-US")}`,
    `ออก ${usage.outputTokens.toLocaleString("en-US")}`,
  ];
  if (usage.thinkingTokens > 0) {
    parts.push(`คิด ${usage.thinkingTokens.toLocaleString("en-US")}`);
  }
  return `ใช้จริง ${usage.totalTokens.toLocaleString("en-US")} โทเคน (${parts.join(
    " · "
  )})`;
}

export type DurationFailureReason =
  | "embed_disabled"
  | "unavailable"
  | "live_or_unknown"
  | "timeout";

export function getDurationFailureMessage(
  reason?: DurationFailureReason
): string {
  switch (reason) {
    case "embed_disabled":
      return "เจ้าของคลิปปิดการฝัง จึงดึงความยาวอัตโนมัติไม่ได้";
    case "unavailable":
      return "ไม่พบข้อมูลคลิปนี้ อาจเป็นส่วนตัวหรือถูกลบ";
    case "live_or_unknown":
      return "คลิปนี้อาจเป็นไลฟ์สด จึงคำนวณความยาวอัตโนมัติไม่ได้";
    case "timeout":
    default:
      return "โหลดข้อมูลความยาวคลิปไม่ทันหรือถูกบล็อก";
  }
}

const MAX_MANUAL_DURATION_SECONDS = 12 * 3600; // 12 hours

/**
 * Parses user-typed video length into seconds:
 * - "4" or "4.5" => minutes (240 / 270)
 * - "3:30" => mm:ss (210)
 * - "1:02:15" => h:mm:ss (3735)
 * - "90s" / "90 วินาที" => seconds (90)
 */
export function parseManualDurationInput(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  // Explicit seconds suffix: "90s", "90 sec", "90 วินาที"
  const secMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec|secs|วินาที)$/);
  if (secMatch) {
    const secs = Math.round(Number(secMatch[1]));
    return Number.isFinite(secs) && secs > 0 && secs <= MAX_MANUAL_DURATION_SECONDS
      ? secs
      : null;
  }

  // Colon format: mm:ss or h:mm:ss
  if (cleaned.includes(":")) {
    const parts = cleaned.split(":").map((p) => p.trim());
    if (parts.length < 2 || parts.length > 3) return null;
    if (parts.some((p) => !/^\d+$/.test(p))) return null;

    const nums = parts.map(Number);
    if (parts.length === 2) {
      const [m, s] = nums;
      if (s >= 60) return null;
      const total = m * 60 + s;
      return total > 0 && total <= MAX_MANUAL_DURATION_SECONDS ? total : null;
    }
    const [h, m, s] = nums;
    if (m >= 60 || s >= 60) return null;
    const total = h * 3600 + m * 60 + s;
    return total > 0 && total <= MAX_MANUAL_DURATION_SECONDS ? total : null;
  }

  // Plain number or explicit minutes suffix: "4", "4.5", "5m", "5 นาที"
  const minMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|นาที)?$/);
  if (minMatch) {
    const secs = Math.round(Number(minMatch[1]) * 60);
    return Number.isFinite(secs) && secs > 0 && secs <= MAX_MANUAL_DURATION_SECONDS
      ? secs
      : null;
  }

  return null;
}

/**
 * Gemini TTS approximate token estimation (for pre-call free-tier awareness):
 * - Audio output rate: ~32 tokens/sec (conservative)
 * - Spoken speed fallback: ~12 chars/sec (TH), ~16 chars/sec (EN)
 * - Text prompt input: ~1 token per 2.2 chars (TH) or 4 chars (EN)
 */
export const TTS_AUDIO_TOKENS_PER_SECOND = 32;
export const TTS_HIGH_TOKEN_THRESHOLD = 4000;

export interface TtsTokenEstimate {
  inputTokens: number;
  audioTokens: number;
  totalEstimatedTokens: number;
  isHighTtsUsage: boolean;
}

export function estimateTtsTokens(
  text: string,
  lang: "th" | "en"
): TtsTokenEstimate {
  const cleaned = text.trim();
  if (!cleaned) {
    return {
      inputTokens: 0,
      audioTokens: 0,
      totalEstimatedTokens: 0,
      isHighTtsUsage: false,
    };
  }

  const chars = cleaned.length;
  const inputTokens = Math.max(
    1,
    Math.ceil(chars / (lang === "th" ? 2.2 : 4))
  );
  const estSeconds = Math.max(1, Math.round(chars / (lang === "th" ? 12 : 16)));
  const audioTokens = estSeconds * TTS_AUDIO_TOKENS_PER_SECOND;
  const totalEstimatedTokens = inputTokens + audioTokens;

  return {
    inputTokens,
    audioTokens,
    totalEstimatedTokens,
    isHighTtsUsage: totalEstimatedTokens >= TTS_HIGH_TOKEN_THRESHOLD,
  };
}
