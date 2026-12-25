import { NextRequest, NextResponse } from "next/server";
import {
  extractYouTubeId,
  fetchYouTubeVideoMeta,
  normalizeYouTubeWatchUrl,
} from "@/lib/youtube";
import { estimateVideoTokens } from "@/lib/tokenUsage";
import { calculateVideoHeatScore } from "@/lib/videoHeat";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url") ?? "";
  const videoId = extractYouTubeId(rawUrl);
  const canonicalUrl = normalizeYouTubeWatchUrl(rawUrl);

  if (!videoId || !canonicalUrl) {
    return NextResponse.json(
      { error: "ลิงก์ YouTube ไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const meta = await fetchYouTubeVideoMeta(canonicalUrl, {
    videoId,
    apiKey: process.env.YOUTUBE_API_KEY,
  });
  const estimate =
    typeof meta.durationSeconds === "number"
      ? estimateVideoTokens(meta.durationSeconds)
      : null;
  const stats =
    typeof meta.viewCount === "number"
      ? {
          viewCount: meta.viewCount,
          likeCount: meta.likeCount,
          commentCount: meta.commentCount,
          publishedAt: meta.publishedAt,
        }
      : undefined;
  const heat = stats ? calculateVideoHeatScore(stats) : null;

  return NextResponse.json({
    ok: true,
    videoId,
    source: meta.source ?? "fallback",
    title: meta.title,
    author: meta.author,
    durationSeconds: meta.durationSeconds,
    estimatedTokens: estimate?.totalEstimatedTokens,
    isLongVideo: estimate?.isLongVideo ?? false,
    stats,
    heat,
  });
}
