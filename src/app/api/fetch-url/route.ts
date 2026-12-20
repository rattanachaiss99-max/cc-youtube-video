import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function extractYouTubeId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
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
    const shortsMatch = u.pathname.match(
      /\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/
    );
    if (shortsMatch) return shortsMatch[1];
  } catch {
    const fallback = trimmed.match(
      /(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/
    );
    if (fallback) return fallback[1];
  }
  return null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)));
}

function formatTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
}

function pickBestTrack(tracks: CaptionTrack[]): CaptionTrack | null {
  if (!tracks || tracks.length === 0) return null;
  const priority = [
    (t: CaptionTrack) => t.languageCode === "th" && t.kind !== "asr",
    (t: CaptionTrack) => t.languageCode.startsWith("en") && t.kind !== "asr",
    (t: CaptionTrack) => t.languageCode === "th",
    (t: CaptionTrack) => t.languageCode.startsWith("en"),
  ];
  for (const pred of priority) {
    const found = tracks.find(pred);
    if (found) return found;
  }
  return tracks[0];
}

function parseCaptionPayload(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return "";

  // 1) JSON3 format
  if (trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed) as {
        events?: Array<{
          tStartMs?: number;
          segs?: Array<{ utf8?: string }>;
        }>;
      };
      const lines: string[] = [];
      let prev = "";
      for (const ev of data.events ?? []) {
        if (!ev.segs) continue;
        const text = ev.segs
          .map((s) => s.utf8 ?? "")
          .join("")
          .replace(/\s+/g, " ")
          .trim();
        if (!text || text === prev) continue;
        lines.push(`[${formatTimestamp((ev.tStartMs ?? 0) / 1000)}] ${text}`);
        prev = text;
      }
      if (lines.length > 0) return lines.join("\n");
    } catch {
      // Fallback to XML
    }
  }

  // 2) Timedtext format="3" XML: <p t="1234" d="..."><s ...>word</s>...</p>
  if (trimmed.includes("<p ")) {
    const lines: string[] = [];
    const pRegex = /<p\s+[^>]*t="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
    let m: RegExpExecArray | null;
    let prev = "";
    while ((m = pRegex.exec(trimmed)) !== null) {
      const startMs = parseInt(m[1], 10) || 0;
      const inner = m[2].replace(/<[^>]+>/g, "");
      const text = decodeHtmlEntities(inner).replace(/\s+/g, " ").trim();
      if (!text || text === prev) continue;
      lines.push(`[${formatTimestamp(startMs / 1000)}] ${text}`);
      prev = text;
    }
    if (lines.length > 0) return lines.join("\n");
  }

  // 3) Legacy XML: <text start="1.23">...</text>
  const lines: string[] = [];
  const regex = /<text\s+[^>]*start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
  let match: RegExpExecArray | null;
  let prev = "";
  while ((match = regex.exec(trimmed)) !== null) {
    const startSec = parseFloat(match[1]) || 0;
    const text = decodeHtmlEntities(match[2].replace(/<[^>]+>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
    if (!text || text === prev) continue;
    lines.push(`[${formatTimestamp(startSec)}] ${text}`);
    prev = text;
  }
  return lines.join("\n");
}

async function fetchCaptionText(trackUrl: string): Promise<string> {
  const candidates = [
    trackUrl,
    trackUrl.includes("fmt=") ? trackUrl : `${trackUrl}&fmt=json3`,
  ];

  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": BROWSER_UA },
      });
      if (!res.ok) continue;
      const body = await res.text();
      const parsed = parseCaptionPayload(body);
      if (parsed) return parsed;
    } catch {
      // try next format
    }
  }
  return "";
}

async function fetchVideoAndTracks(videoId: string): Promise<{
  tracks: CaptionTrack[];
  title?: string;
  author?: string;
  durationSec?: number;
}> {
  let apiKey: string | null = null;
  let htmlTracks: CaptionTrack[] = [];

  try {
    const watchRes = await fetch(
      `https://www.youtube.com/watch?v=${videoId}&hl=en`,
      {
        headers: {
          "User-Agent": BROWSER_UA,
          "Accept-Language": "en-US,en;q=0.9,th;q=0.8",
        },
      }
    );
    if (watchRes.ok) {
      const html = await watchRes.text();
      const keyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
      if (keyMatch) apiKey = keyMatch[1];

      const tracksMatch = html.match(/"captionTracks":(\[[\s\S]*?\])/);
      if (tracksMatch) {
        try {
          htmlTracks = JSON.parse(tracksMatch[1]) as CaptionTrack[];
        } catch {
          htmlTracks = [];
        }
      }
    }
  } catch {
    // continue to fallback
  }

  if (apiKey) {
    try {
      const playerRes = await fetch(
        `https://www.youtube.com/youtubei/v1/player?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            context: {
              client: {
                clientName: "ANDROID",
                clientVersion: "20.10.38",
                hl: "en",
              },
            },
            videoId,
          }),
        }
      );

      if (playerRes.ok) {
        const data = (await playerRes.json()) as {
          videoDetails?: {
            title?: string;
            author?: string;
            lengthSeconds?: string;
          };
          captions?: {
            playerCaptionsTracklistRenderer?: {
              captionTracks?: CaptionTrack[];
            };
          };
        };
        const tracks =
          data?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
        if (tracks.length > 0 || data?.videoDetails?.title) {
          return {
            tracks: tracks.length > 0 ? tracks : htmlTracks,
            title: data?.videoDetails?.title,
            author: data?.videoDetails?.author,
            durationSec: data?.videoDetails?.lengthSeconds
              ? parseInt(data.videoDetails.lengthSeconds, 10)
              : undefined,
          };
        }
      }
    } catch {
      // fall back to htmlTracks
    }
  }

  return { tracks: htmlTracks };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    const rawUrl = body.url?.trim() ?? "";

    if (!rawUrl) {
      return NextResponse.json(
        { error: "กรุณาวางลิงก์ YouTube ก่อนครับ" },
        { status: 400 }
      );
    }

    const videoId = extractYouTubeId(rawUrl);
    if (!videoId) {
      return NextResponse.json(
        {
          error:
            "รูปแบบลิงก์ YouTube ไม่ถูกต้อง (รองรับ youtube.com/watch, youtu.be และ Shorts)",
        },
        { status: 400 }
      );
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;

    const oembedPromise = fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        canonicalUrl
      )}&format=json`
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const extracted = await fetchVideoAndTracks(videoId);
    const oembed = (await oembedPromise) as {
      title?: string;
      author_name?: string;
    } | null;

    const title =
      extracted.title || oembed?.title || `YouTube Video (${videoId})`;
    const author =
      extracted.author || oembed?.author_name || "Unknown Channel";

    let transcript = "";
    let captionLang: string | null = null;

    const bestTrack = pickBestTrack(extracted.tracks);
    if (bestTrack?.baseUrl) {
      captionLang = bestTrack.languageCode;
      transcript = await fetchCaptionText(bestTrack.baseUrl);
    }

    if (!transcript) {
      return NextResponse.json({
        ok: true,
        videoId,
        url: canonicalUrl,
        title,
        author,
        durationSec: extracted.durationSec ?? null,
        captionLang: null,
        transcript: "",
        warning:
          "ดึงชื่อคลิปได้แล้ว แต่ YouTube ไม่ส่งซับไตเติลกลับมาบนเซิร์ฟเวอร์ (อาจปิดซับหรือจำกัด IP Cloud) — สามารถวาง Transcript / ข้อความจาก Cardboard AI ลงช่องด้านล่างแล้วกดเรียบเรียงต่อได้ทันทีครับ",
      });
    }

    return NextResponse.json({
      ok: true,
      videoId,
      url: canonicalUrl,
      title,
      author,
      durationSec: extracted.durationSec ?? null,
      captionLang,
      transcript,
      warning: null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `ดึงข้อมูลไม่สำเร็จ: ${err.message}`
            : "เกิดข้อผิดพลาดระหว่างดึงข้อมูลจากลิงก์",
      },
      { status: 500 }
    );
  }
}
