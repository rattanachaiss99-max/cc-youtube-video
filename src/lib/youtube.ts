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
      )}&format=json`
    );
    if (!res.ok) return null;
    return (await res.json()) as { title?: string; author_name?: string };
  } catch {
    return null;
  }
}
