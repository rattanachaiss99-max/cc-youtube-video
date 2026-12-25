"use client";

import { useEffect, useState } from "react";
import type {
  AnalysisMode,
  StoryAnalysisResponse,
} from "@/app/api/analyze-story/route";
import {
  estimateVideoTokens,
  type DurationFailureReason,
  type GeminiTokenUsage,
} from "@/lib/tokenUsage";
import {
  calculateVideoHeatScore,
  type VideoEngagementStats,
  type VideoHeatResult,
} from "@/lib/videoHeat";
import { extractYouTubeId } from "@/lib/youtube";
import { fetchYouTubeDurationViaIframe } from "@/lib/youtubeClientMeta";
import { TONE_OPTIONS } from "@/components/url/UrlToneDrawer";

export const GEMINI_KEY_STORAGE = "game_voice_studio_gemini_key_v1";
export const URL_DRAFT_STORAGE_PREFIX = "game_voice_studio_url_draft_v1_";

interface SavedUrlWorkspace {
  urlInput: string;
  videoTitle: string;
  videoAuthor: string;
  videoDurationSeconds?: number;
  durationSource?: "auto" | "manual";
  estimatedTokens?: number;
  isLongVideo?: boolean;
  lastUsage?: GeminiTokenUsage;
  videoStats?: VideoEngagementStats;
  transcript: string;
  analysisMode: AnalysisMode;
  toneStyle?: string;
  customTone?: string;
  analysis: StoryAnalysisResponse | null;
  generatedIdeaKeys: string[];
  glossaryAdded: boolean;
}

export function useUrlDraftAndMeta(projectSlug: string) {
  const [serverKeyConfigured, setServerKeyConfigured] = useState<boolean | null>(
    null
  );
  const [clientApiKey, setClientApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);

  const [urlInput, setUrlInput] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [videoAuthor, setVideoAuthor] = useState("");
  const [videoDurationSeconds, setVideoDurationSeconds] = useState<
    number | undefined
  >(undefined);
  const [durationSource, setDurationSource] = useState<"auto" | "manual">(
    "auto"
  );
  const [durationFailureReason, setDurationFailureReason] = useState<
    DurationFailureReason | undefined
  >(undefined);
  const [confirmUnknownDuration, setConfirmUnknownDuration] = useState(false);
  const [estimatedTokens, setEstimatedTokens] = useState<number | undefined>(
    undefined
  );
  const [isLongVideo, setIsLongVideo] = useState(false);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaCheckedForId, setMetaCheckedForId] = useState<string | null>(null);
  const [lastUsage, setLastUsage] = useState<GeminiTokenUsage | undefined>(
    undefined
  );
  const [videoStats, setVideoStats] = useState<VideoEngagementStats | undefined>(
    undefined
  );
  const [videoHeat, setVideoHeat] = useState<VideoHeatResult | null>(null);
  const [transcript, setTranscript] = useState("");

  const analysisMode: AnalysisMode = "multimodal";
  const [analysis, setAnalysis] = useState<StoryAnalysisResponse | null>(null);
  const [glossaryAdded, setGlossaryAdded] = useState(false);
  const [toneStyle, setToneStyle] = useState(TONE_OPTIONS[0].value);
  const [customTone, setCustomTone] = useState("");
  const [generatedIdeaKeys, setGeneratedIdeaKeys] = useState<string[]>([]);
  const [draftHydratedFor, setDraftHydratedFor] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedKey = localStorage.getItem(GEMINI_KEY_STORAGE);
      if (savedKey) setClientApiKey(savedKey);
    } catch {
      // ignore
    }

    fetch("/api/analyze-story")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { serverKeyConfigured?: boolean } | null) => {
        if (data) {
          setServerKeyConfigured(Boolean(data.serverKeyConfigured));
          if (!data.serverKeyConfigured) setShowKeyInput(true);
        }
      })
      .catch(() => {
        setServerKeyConfigured(false);
      });
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(
        `${URL_DRAFT_STORAGE_PREFIX}${projectSlug}`
      );
      if (raw) {
        const saved = JSON.parse(raw) as Partial<SavedUrlWorkspace>;
        setUrlInput(saved.urlInput ?? "");
        setVideoTitle(saved.videoTitle ?? "");
        setVideoAuthor(saved.videoAuthor ?? "");
        setVideoDurationSeconds(saved.videoDurationSeconds);
        setDurationSource(
          saved.durationSource === "manual" ? "manual" : "auto"
        );
        setDurationFailureReason(undefined);
        setConfirmUnknownDuration(false);
        setEstimatedTokens(saved.estimatedTokens);
        setIsLongVideo(Boolean(saved.isLongVideo));
        setLastUsage(saved.lastUsage);
        setVideoStats(saved.videoStats);
        setVideoHeat(
          saved.videoStats ? calculateVideoHeatScore(saved.videoStats) : null
        );
        setMetaCheckedForId(
          saved.videoDurationSeconds ? extractYouTubeId(saved.urlInput) : null
        );
        setTranscript(saved.transcript ?? "");
        if (saved.toneStyle) setToneStyle(saved.toneStyle);
        if (typeof saved.customTone === "string") setCustomTone(saved.customTone);
        setAnalysis(saved.analysis ?? null);
        setGeneratedIdeaKeys(
          Array.isArray(saved.generatedIdeaKeys) ? saved.generatedIdeaKeys : []
        );
        setGlossaryAdded(Boolean(saved.glossaryAdded));
      } else {
        setUrlInput("");
        setVideoTitle("");
        setVideoAuthor("");
        setVideoDurationSeconds(undefined);
        setDurationSource("auto");
        setDurationFailureReason(undefined);
        setConfirmUnknownDuration(false);
        setEstimatedTokens(undefined);
        setIsLongVideo(false);
        setLastUsage(undefined);
        setVideoStats(undefined);
        setVideoHeat(null);
        setMetaCheckedForId(null);
        setTranscript("");
        setToneStyle(TONE_OPTIONS[0].value);
        setCustomTone("");
        setAnalysis(null);
        setGeneratedIdeaKeys([]);
        setGlossaryAdded(false);
      }
    } catch {
      // ignore
    } finally {
      setDraftHydratedFor(projectSlug);
    }
  }, [projectSlug]);

  useEffect(() => {
    if (draftHydratedFor !== projectSlug) return;
    try {
      const payload: SavedUrlWorkspace = {
        urlInput,
        videoTitle,
        videoAuthor,
        videoDurationSeconds,
        durationSource,
        estimatedTokens,
        isLongVideo,
        lastUsage,
        videoStats,
        transcript,
        analysisMode,
        toneStyle,
        customTone,
        analysis,
        generatedIdeaKeys,
        glossaryAdded,
      };
      localStorage.setItem(
        `${URL_DRAFT_STORAGE_PREFIX}${projectSlug}`,
        JSON.stringify(payload)
      );
    } catch {
      // ignore
    }
  }, [
    draftHydratedFor,
    projectSlug,
    urlInput,
    videoTitle,
    videoAuthor,
    videoDurationSeconds,
    durationSource,
    estimatedTokens,
    isLongVideo,
    lastUsage,
    videoStats,
    transcript,
    analysisMode,
    toneStyle,
    customTone,
    analysis,
    generatedIdeaKeys,
    glossaryAdded,
  ]);

  // Free pre-call YouTube metadata lookup (duration + pre-estimate, 0 Gemini cost)
  useEffect(() => {
    const id = extractYouTubeId(urlInput);
    if (!id) {
      setMetaLoading(false);
      if (metaCheckedForId !== null) {
        setMetaCheckedForId(null);
        setVideoDurationSeconds(undefined);
        setDurationSource("auto");
        setDurationFailureReason(undefined);
        setConfirmUnknownDuration(false);
        setEstimatedTokens(undefined);
        setIsLongVideo(false);
        setVideoTitle("");
        setVideoAuthor("");
        setVideoStats(undefined);
        setVideoHeat(null);
      }
      return;
    }
    if (metaCheckedForId === id) return;

    const controller = new AbortController();
    setConfirmUnknownDuration(false);
    setDurationFailureReason(undefined);
    const timer = window.setTimeout(() => {
      setMetaLoading(true);
      (async () => {
        try {
          const res = await fetch(
            `/api/youtube-meta?url=${encodeURIComponent(urlInput.trim())}`,
            { signal: controller.signal }
          );
          const data = res.ok
            ? ((await res.json()) as {
                ok?: boolean;
                title?: string;
                author?: string;
                durationSeconds?: number;
                estimatedTokens?: number;
                isLongVideo?: boolean;
                stats?: VideoEngagementStats;
                heat?: VideoHeatResult | null;
              } | null)
            : null;

          if (controller.signal.aborted) return;

          if (data?.title) setVideoTitle(data.title);
          if (data?.author) setVideoAuthor(data.author);
          if (data?.stats) {
            setVideoStats(data.stats);
            setVideoHeat(
              data.heat ?? calculateVideoHeatScore(data.stats)
            );
          } else {
            setVideoStats(undefined);
            setVideoHeat(null);
          }

          if (
            typeof data?.durationSeconds === "number" &&
            data.durationSeconds > 0
          ) {
            setVideoDurationSeconds(data.durationSeconds);
            setDurationSource("auto");
            setDurationFailureReason(undefined);
            setEstimatedTokens(data.estimatedTokens);
            setIsLongVideo(Boolean(data.isLongVideo));
            return;
          }

          const iframeMeta = await fetchYouTubeDurationViaIframe(id, {
            timeoutMs: 6500,
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;

          if (!data?.title && iframeMeta.title) setVideoTitle(iframeMeta.title);
          if (!data?.author && iframeMeta.author)
            setVideoAuthor(iframeMeta.author);

          if (
            typeof iframeMeta.durationSeconds === "number" &&
            iframeMeta.durationSeconds > 0
          ) {
            const est = estimateVideoTokens(iframeMeta.durationSeconds);
            setVideoDurationSeconds(iframeMeta.durationSeconds);
            setDurationSource("auto");
            setDurationFailureReason(undefined);
            setEstimatedTokens(est.totalEstimatedTokens);
            setIsLongVideo(est.isLongVideo);
          } else {
            setVideoDurationSeconds(undefined);
            setDurationSource("auto");
            setDurationFailureReason(iframeMeta.failureReason ?? "timeout");
            setEstimatedTokens(undefined);
            setIsLongVideo(false);
          }
        } catch {
          if (!controller.signal.aborted) {
            setDurationFailureReason("timeout");
          }
        } finally {
          if (!controller.signal.aborted) {
            setMetaLoading(false);
            setMetaCheckedForId(id);
          }
        }
      })();
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [urlInput, metaCheckedForId]);

  function resetDraft() {
    setUrlInput("");
    setVideoTitle("");
    setVideoAuthor("");
    setVideoDurationSeconds(undefined);
    setDurationSource("auto");
    setDurationFailureReason(undefined);
    setConfirmUnknownDuration(false);
    setEstimatedTokens(undefined);
    setIsLongVideo(false);
    setMetaCheckedForId(null);
    setMetaLoading(false);
    setLastUsage(undefined);
    setVideoStats(undefined);
    setVideoHeat(null);
    setTranscript("");
    setAnalysis(null);
    setGeneratedIdeaKeys([]);
    setGlossaryAdded(false);
    try {
      localStorage.removeItem(`${URL_DRAFT_STORAGE_PREFIX}${projectSlug}`);
    } catch {
      // ignore
    }
  }

  function saveClientKey(val: string) {
    setClientApiKey(val);
    try {
      if (val.trim()) localStorage.setItem(GEMINI_KEY_STORAGE, val.trim());
      else localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch {
      // ignore
    }
  }

  function applyManualDuration(seconds: number) {
    const est = estimateVideoTokens(seconds);
    setVideoDurationSeconds(seconds);
    setDurationSource("manual");
    setDurationFailureReason(undefined);
    setConfirmUnknownDuration(false);
    setEstimatedTokens(est.totalEstimatedTokens);
    setIsLongVideo(est.isLongVideo);
    setMetaCheckedForId(extractYouTubeId(urlInput));
  }

  function resetManualDuration() {
    setDurationSource("auto");
    setVideoDurationSeconds(undefined);
    setEstimatedTokens(undefined);
    setIsLongVideo(false);
    setDurationFailureReason(undefined);
    setMetaCheckedForId(null);
  }

  function retryDurationLookup() {
    setDurationSource("auto");
    setDurationFailureReason(undefined);
    setConfirmUnknownDuration(false);
    setMetaCheckedForId(null);
  }

  return {
    serverKeyConfigured,
    clientApiKey,
    showKeyInput,
    setShowKeyInput,
    saveClientKey,
    urlInput,
    setUrlInput,
    videoTitle,
    setVideoTitle,
    videoAuthor,
    setVideoAuthor,
    videoDurationSeconds,
    durationSource,
    durationFailureReason,
    confirmUnknownDuration,
    setConfirmUnknownDuration,
    estimatedTokens,
    isLongVideo,
    metaLoading,
    lastUsage,
    setLastUsage,
    videoStats,
    videoHeat,
    transcript,
    analysisMode,
    analysis,
    setAnalysis,
    glossaryAdded,
    setGlossaryAdded,
    toneStyle,
    setToneStyle,
    customTone,
    setCustomTone,
    generatedIdeaKeys,
    setGeneratedIdeaKeys,
    resetDraft,
    applyManualDuration,
    resetManualDuration,
    retryDurationLookup,
  };
}
