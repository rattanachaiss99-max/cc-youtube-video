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
