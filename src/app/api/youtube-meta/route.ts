import { NextRequest, NextResponse } from "next/server";
import {
  extractYouTubeId,
  fetchYouTubeVideoMeta,
  normalizeYouTubeWatchUrl,
} from "@/lib/youtube";
import { estimateVideoTokens } from "@/lib/tokenUsage";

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

  const meta = await fetchYouTubeVideoMeta(canonicalUrl);
  const estimate =
    typeof meta.durationSeconds === "number"
      ? estimateVideoTokens(meta.durationSeconds)
      : null;

  return NextResponse.json({
    ok: true,
    videoId,
    title: meta.title,
    author: meta.author,
    durationSeconds: meta.durationSeconds,
    estimatedTokens: estimate?.totalEstimatedTokens,
    isLongVideo: estimate?.isLongVideo ?? false,
  });
}
