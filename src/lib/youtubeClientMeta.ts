"use client";

import type { DurationFailureReason } from "./tokenUsage";

interface YTPlayerInstance {
  getDuration?: () => number;
  getVideoData?: () => { title?: string; author?: string };
  destroy?: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      height?: string | number;
      width?: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace | null> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace | null>((resolve) => {
    let settled = false;
    const finish = (yt: YTNamespace | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!yt) {
        // Allow retry on future URL lookups if script failed transiently
        ytApiPromise = null;
      }
      resolve(yt);
    };

    const timer = window.setTimeout(() => finish(window.YT?.Player ? window.YT : null), 6000);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        prevReady?.();
      } catch {
        // Ignore errors from any prior listener
      }
      finish(window.YT?.Player ? window.YT : null);
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (existingScript) {
      if (window.YT?.Player) finish(window.YT);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => finish(null);
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

export interface ClientYouTubeMeta {
  durationSeconds?: number;
  title?: string;
  author?: string;
  failureReason?: DurationFailureReason;
}

/**
 * Fallback duration probe using the official YouTube IFrame Player API.
 * Runs in the user's browser so it is unaffected by server-IP bot gates.
 * Always destroys the hidden player immediately after reading metadata.
 */
export async function fetchYouTubeDurationViaIframe(
  videoId: string,
  options?: { timeoutMs?: number; signal?: AbortSignal }
): Promise<ClientYouTubeMeta> {
  if (typeof window === "undefined" || !videoId) return {};
  if (options?.signal?.aborted) return {};

  const YT = await loadYouTubeIframeApi();
  if (options?.signal?.aborted) return {};
  if (!YT?.Player) return { failureReason: "timeout" };

  const timeoutMs = options?.timeoutMs ?? 6500;

  return new Promise<ClientYouTubeMeta>((resolve) => {
    let settled = false;
    let player: YTPlayerInstance | null = null;
    let pollTimer: number | null = null;

    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText =
      "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;";
    const mount = document.createElement("div");
    host.appendChild(mount);
    document.body.appendChild(host);

    const cleanup = () => {
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
        pollTimer = null;
      }
      window.clearTimeout(timeoutTimer);
      options?.signal?.removeEventListener("abort", onAbort);
      try {
        player?.destroy?.();
      } catch {
        // Ignore teardown errors from YouTube widget
      }
      player = null;
      host.remove();
    };

    const finish = (meta: ClientYouTubeMeta) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(meta);
    };

    const onAbort = () => finish({});
    options?.signal?.addEventListener("abort", onAbort, { once: true });

    const timeoutTimer = window.setTimeout(
      () => finish({ failureReason: "timeout" }),
      timeoutMs
    );

    try {
      player = new YT.Player(mount, {
        width: 1,
        height: 1,
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: (event) => {
            const readMeta = (attempt: number) => {
              if (settled) return;
              const rawDuration = Number(event.target.getDuration?.() ?? 0);
              const durationSeconds =
                Number.isFinite(rawDuration) && rawDuration > 0
                  ? Math.round(rawDuration)
                  : undefined;
              const videoData = event.target.getVideoData?.();
              if (durationSeconds || attempt >= 10) {
                finish({
                  durationSeconds,
                  title: videoData?.title?.trim() || undefined,
                  author: videoData?.author?.trim() || undefined,
                  failureReason: durationSeconds ? undefined : "live_or_unknown",
                });
                return;
              }
              pollTimer = window.setTimeout(() => readMeta(attempt + 1), 200);
            };
            readMeta(0);
          },
          onError: (event) => {
            const code = event?.data;
            let failureReason: DurationFailureReason = "timeout";
            if (code === 101 || code === 150) failureReason = "embed_disabled";
            else if (code === 100) failureReason = "unavailable";
            finish({ failureReason });
          },
        },
      });
    } catch {
      finish({ failureReason: "timeout" });
    }
  });
}
