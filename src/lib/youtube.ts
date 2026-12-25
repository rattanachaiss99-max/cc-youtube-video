export function extractYouTubeId(rawUrl?: string): string | null {
  const trimmed = rawUrl?.trim() ?? "";
  if (!trimmed) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const u = new URL(trimmed);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.searchParams.has("v")) {
      const id = u.searchParams.get("v") || "";
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    const match = u.pathname.match(
      /\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/
    );
    if (match) return match[1];
  } catch {
    const fallback = trimmed.match(
      /(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/
    );
    if (fallback) return fallback[1];
  }
  return null;
}

export function normalizeYouTubeWatchUrl(rawUrl?: string): string | null {
  const id = extractYouTubeId(rawUrl);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

export async function fetchYouTubeOembed(
  canonicalUrl: string
): Promise<{ title?: string; author_name?: string } | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        canonicalUrl
      )}&format=json`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    return (await res.json()) as { title?: string; author_name?: string };
  } catch {
    return null;
  }
}

export function parseIsoDurationSeconds(iso?: string): number | null {
  if (!iso) return null;
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return null;
  const hours = Number(m[1] ?? 0);
  const minutes = Number(m[2] ?? 0);
  const seconds = Number(m[3] ?? 0);
  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : null;
}

export function extractYouTubeDurationFromHtml(html: string): number | null {
  const lengthMatch = html.match(/"lengthSeconds"\s*:\s*"(\d+)"/);
  if (lengthMatch) {
    const secs = Number(lengthMatch[1]);
    if (Number.isFinite(secs) && secs > 0) return secs;
  }

  const approxMatch = html.match(/"approxDurationMs"\s*:\s*"(\d+)"/);
  if (approxMatch) {
    const ms = Number(approxMatch[1]);
    if (Number.isFinite(ms) && ms > 0) return Math.round(ms / 1000);
  }

  const metaMatch = html.match(/itemprop="duration"\s+content="(PT[^"]+)"/i);
  if (metaMatch) {
    return parseIsoDurationSeconds(metaMatch[1]);
  }

  return null;
}

export interface YouTubeVideoMetaResult {
  title?: string;
  author?: string;
  durationSeconds?: number;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  publishedAt?: string;
  source?: "data_api" | "fallback";
}

function toOptionalCount(raw?: string): number | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
}

export async function fetchYouTubeDataApiVideo(
  videoId: string,
  apiKey: string
): Promise<YouTubeVideoMetaResult | null> {
  try {
    const params = new URLSearchParams({
      part: "snippet,contentDetails,statistics",
      id: videoId,
      key: apiKey,
    });
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      items?: Array<{
        snippet?: {
          title?: string;
          channelTitle?: string;
          publishedAt?: string;
        };
        contentDetails?: {
          duration?: string;
        };
        statistics?: {
          viewCount?: string;
          likeCount?: string;
          commentCount?: string;
        };
      }>;
    };

    const item = data.items?.[0];
    if (!item) return null;

    return {
      title: item.snippet?.title,
      author: item.snippet?.channelTitle,
      publishedAt: item.snippet?.publishedAt,
      durationSeconds:
        parseIsoDurationSeconds(item.contentDetails?.duration) ?? undefined,
      viewCount: toOptionalCount(item.statistics?.viewCount),
      likeCount: toOptionalCount(item.statistics?.likeCount),
      commentCount: toOptionalCount(item.statistics?.commentCount),
      source: "data_api",
    };
  } catch {
    return null;
  }
}

export async function fetchYouTubeVideoMeta(
  canonicalUrl: string,
  options?: { videoId?: string; apiKey?: string }
): Promise<YouTubeVideoMetaResult> {
  const apiKey = options?.apiKey?.trim();
  const videoId = options?.videoId ?? extractYouTubeId(canonicalUrl);
  if (apiKey && videoId) {
    const apiMeta = await fetchYouTubeDataApiVideo(videoId, apiKey);
    if (apiMeta) return apiMeta;
  }

  const [oembed, pageHtml] = await Promise.all([
    fetchYouTubeOembed(canonicalUrl),
    fetch(canonicalUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; GameVoiceStudio/1.0; +https://youtube.com)",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(4500),
    })
      .then((res) => (res.ok ? res.text() : ""))
      .catch(() => ""),
  ]);

  const durationSeconds = pageHtml
    ? extractYouTubeDurationFromHtml(pageHtml) ?? undefined
    : undefined;

  return {
    title: oembed?.title,
    author: oembed?.author_name,
    durationSeconds,
    source: "fallback",
  };
}


