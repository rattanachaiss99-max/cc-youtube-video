export interface VideoEngagementStats {
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  publishedAt?: string;
}

export type VideoHeatLevel = "hot" | "good" | "normal";

export interface VideoHeatResult {
  score: number;
  level: VideoHeatLevel;
  labelTh: string;
  viewsPerDay: number;
  likeRatePct: number;
  engagementRatePct: number;
  ageLabelTh: string;
}

export function formatCompactCount(value: number): string {
  const safe = Math.max(0, Math.round(value));
  if (safe >= 1_000_000) {
    const num = (safe / 1_000_000).toFixed(safe >= 10_000_000 ? 0 : 1);
    return `${num.replace(/\.0$/, "")}M`;
  }
  if (safe >= 1_000) {
    const num = (safe / 1_000).toFixed(safe >= 100_000 ? 0 : 1);
    return `${num.replace(/\.0$/, "")}K`;
  }
  return safe.toLocaleString("en-US");
}

export function formatRelativeAgeTh(
  publishedAt?: string,
  nowMs: number = Date.now()
): string {
  if (!publishedAt) return "";
  const publishedMs = Date.parse(publishedAt);
  if (!Number.isFinite(publishedMs)) return "";

  const diffDays = Math.max(0, Math.floor((nowMs - publishedMs) / 86_400_000));
  if (diffDays === 0) return "วันนี้";
  if (diffDays < 7) return `${diffDays} วันก่อน`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} สัปดาห์ก่อน`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} เดือนก่อน`;
  return `${Math.floor(diffDays / 365)} ปีก่อน`;
}

/**
 * Calculates a transparent 0-100 "heat score" combining:
 * - Velocity (views/day, log-scaled, max 50 pts)
 * - Engagement (like rate up to 35 pts + comment rate up to 15 pts)
 */
export function calculateVideoHeatScore(
  stats?: VideoEngagementStats | null,
  nowMs: number = Date.now()
): VideoHeatResult | null {
  if (!stats || typeof stats.viewCount !== "number" || stats.viewCount < 0) {
    return null;
  }

  const views = Math.max(0, stats.viewCount);
  const likes = Math.max(0, stats.likeCount ?? 0);
  const comments = Math.max(0, stats.commentCount ?? 0);

  let ageDays = 30;
  if (stats.publishedAt) {
    const publishedMs = Date.parse(stats.publishedAt);
    if (Number.isFinite(publishedMs)) {
      ageDays = Math.max(1, (nowMs - publishedMs) / 86_400_000);
    }
  }

  const viewsPerDay = views / ageDays;
  const likeRatePct = views > 0 ? (likes / views) * 100 : 0;
  const commentRatePct = views > 0 ? (comments / views) * 100 : 0;
  const engagementRatePct = likeRatePct + commentRatePct;

  // Log-scaled velocity: ~100/day -> 20, ~1K/day -> 30, ~10K/day -> 40, ~100K/day -> 50
  const velocityScore =
    viewsPerDay > 0
      ? Math.min(50, Math.max(0, Math.log10(viewsPerDay + 1) * 10))
      : 0;

  // Engagement: likes saturate near 6% (35 pts), comments saturate near 0.6% (15 pts)
  const likeScore = Math.min(35, (likeRatePct / 6) * 35);
  const commentScore = Math.min(15, (commentRatePct / 0.6) * 15);

  const score = Math.round(Math.min(100, velocityScore + likeScore + commentScore));
  const level: VideoHeatLevel =
    score >= 75 ? "hot" : score >= 45 ? "good" : "normal";
  const labelTh =
    level === "hot" ? "กำลังพุ่ง" : level === "good" ? "น่าสนใจ" : "ทั่วไป";

  return {
    score,
    level,
    labelTh,
    viewsPerDay: Math.round(viewsPerDay),
    likeRatePct: Number(likeRatePct.toFixed(1)),
    engagementRatePct: Number(engagementRatePct.toFixed(1)),
    ageLabelTh: formatRelativeAgeTh(stats.publishedAt, nowMs),
  };
}
