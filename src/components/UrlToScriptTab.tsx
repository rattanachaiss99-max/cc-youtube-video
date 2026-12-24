"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  KeyRound,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
  Youtube,
} from "lucide-react";
import type {
  AnalysisMode,
  StoryAnalysisResponse,
} from "@/app/api/analyze-story/route";
import type { RefineFactsResponse } from "@/app/api/refine-facts/route";
import { formatVoicePreset } from "@/lib/blueprints";
import { getRecommendedTagsForTone } from "@/lib/ttsTags";
import {
  estimateVideoTokens,
  type DurationFailureReason,
  type GeminiTokenUsage,
} from "@/lib/tokenUsage";
import { extractYouTubeId } from "@/lib/youtube";
import { fetchYouTubeDurationViaIframe } from "@/lib/youtubeClientMeta";
import TokenEstimateSection from "@/components/TokenEstimateSection";
import type {
  BlueprintId,
  ChannelConfig,
  GameProject,
  GameScript,
  GlossaryTerm,
  ScriptFormat,
  ScriptLang,
} from "@/lib/types";

const GEMINI_KEY_STORAGE = "game_voice_studio_gemini_key_v1";
const URL_DRAFT_STORAGE_PREFIX = "game_voice_studio_url_draft_v1_";

interface SavedUrlWorkspace {
  urlInput: string;
  videoTitle: string;
  videoAuthor: string;
  videoDurationSeconds?: number;
  durationSource?: "auto" | "manual";
  estimatedTokens?: number;
  isLongVideo?: boolean;
  lastUsage?: GeminiTokenUsage;
  transcript: string;
  analysisMode: AnalysisMode;
  toneStyle?: string;
  customTone?: string;
  analysis: StoryAnalysisResponse | null;
  generatedIdeaKeys: string[];
  glossaryAdded: boolean;
}

interface Props {
  project: GameProject;
  channelConfig: ChannelConfig;
  onAddGlossaryTerms: (terms: GlossaryTerm[]) => void;
  onUpdateFacts: (nextFacts: string, newGlossaryTerms?: GlossaryTerm[]) => void;
  onScriptGenerated: (script: GameScript) => void;
  onNavigate: (target: "glossary" | "facts" | "settings") => void;
}

const TONE_OPTIONS = [
  {
    label: "เกมเมอร์สายไกด์ — กระชับ ฉับไว",
    value:
      "เกมเมอร์สายไกด์ กระชับ ฉับไว เข้าประเด็นเร็ว (Fast-paced Gamer Guide)",
  },
  {
    label: "นักสืบเล่าเรื่อง — ลึกลับ น่าติดตาม",
    value: "นักสืบเล่าเรื่อง โทนลึกลับ น่าติดตาม (Detective Mystery Storytelling)",
  },
  {
    label: "เล่าข่าว / รีวิว — สนุก เป็นกันเอง",
    value:
      "เล่าข่าว/รีวิว สนุก เป็นกันเอง เหมือนเพื่อนเล่าให้ฟัง (Casual Fun Gamer)",
  },
  {
    label: "กำหนดโทนเอง...",
    value: "__custom__",
  },
];

const CUSTOM_TONE_VALUE = "__custom__";

export default function UrlToScriptTab({
  project,
  channelConfig,
  onAddGlossaryTerms,
  onUpdateFacts,
  onScriptGenerated,
  onNavigate,
}: Props) {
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
  const [transcript, setTranscript] = useState("");

  const analysisMode: AnalysisMode = "multimodal";
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<StoryAnalysisResponse | null>(null);
  const [glossaryAdded, setGlossaryAdded] = useState(false);
  const [showStoryDetails, setShowStoryDetails] = useState(false);

  const [mergingFacts, setMergingFacts] = useState(false);
  const [factsProposal, setFactsProposal] =
    useState<RefineFactsResponse | null>(null);
  const [factsMergedDone, setFactsMergedDone] = useState(false);
  const [factsMergeError, setFactsMergeError] = useState<string | null>(null);

  const [toneStyle, setToneStyle] = useState(TONE_OPTIONS[0].value);
  const [customTone, setCustomTone] = useState("");
  const [showTonePanel, setShowTonePanel] = useState(false);
  const [includeV3Tags, setIncludeV3Tags] = useState(true);
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generatedIdeaKeys, setGeneratedIdeaKeys] = useState<string[]>([]);
  const [selectedIdeaIndex, setSelectedIdeaIndex] = useState(0);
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
        `${URL_DRAFT_STORAGE_PREFIX}${project.slug}`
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
      setDraftHydratedFor(project.slug);
    }
  }, [project.slug]);

  useEffect(() => {
    if (draftHydratedFor !== project.slug) return;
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
        transcript,
        analysisMode,
        toneStyle,
        customTone,
        analysis,
        generatedIdeaKeys,
        glossaryAdded,
      };
      localStorage.setItem(
        `${URL_DRAFT_STORAGE_PREFIX}${project.slug}`,
        JSON.stringify(payload)
      );
    } catch {
      // ignore
    }
  }, [
    draftHydratedFor,
    project.slug,
    urlInput,
    videoTitle,
    videoAuthor,
    videoDurationSeconds,
    durationSource,
    estimatedTokens,
    isLongVideo,
    lastUsage,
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
              } | null)
            : null;

          if (controller.signal.aborted) return;

          if (data?.title) setVideoTitle(data.title);
          if (data?.author) setVideoAuthor(data.author);

          if (typeof data?.durationSeconds === "number" && data.durationSeconds > 0) {
            setVideoDurationSeconds(data.durationSeconds);
            setDurationSource("auto");
            setDurationFailureReason(undefined);
            setEstimatedTokens(data.estimatedTokens);
            setIsLongVideo(Boolean(data.isLongVideo));
            return;
          }

          // Server HTML fetch may be bot-gated by YouTube on cloud IPs;
          // fall back to the official IFrame Player API in the user's browser.
          const iframeMeta = await fetchYouTubeDurationViaIframe(id, {
            timeoutMs: 6500,
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;

          if (!data?.title && iframeMeta.title) setVideoTitle(iframeMeta.title);
          if (!data?.author && iframeMeta.author) setVideoAuthor(iframeMeta.author);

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

  function handleResetUrlSession() {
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
    setTranscript("");
    setAnalysis(null);
    setGeneratedIdeaKeys([]);
    setSelectedIdeaIndex(0);
    setGlossaryAdded(false);
    setShowStoryDetails(false);
    setFactsProposal(null);
    setFactsMergedDone(false);
    setFactsMergeError(null);
    setAnalyzeError(null);
    setGenerateError(null);
    try {
      localStorage.removeItem(`${URL_DRAFT_STORAGE_PREFIX}${project.slug}`);
    } catch {
      // ignore
    }
  }

  function handleSaveClientKey(val: string) {
    setClientApiKey(val);
    try {
      if (val.trim()) localStorage.setItem(GEMINI_KEY_STORAGE, val.trim());
      else localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch {
      // ignore
    }
  }

  const effectiveToneStyle =
    toneStyle === CUSTOM_TONE_VALUE
      ? customTone.trim() || TONE_OPTIONS[0].value
      : toneStyle;
  const recommendedToneTags = getRecommendedTagsForTone(effectiveToneStyle);

  const canAnalyze = Boolean(urlInput.trim());

  async function handleAnalyzeStory(
    e?: React.FormEvent,
    skipUnknownGuard = false
  ) {
    if (e) e.preventDefault();
    if (!urlInput.trim()) {
      setAnalyzeError("กรุณาวางลิงก์ YouTube สาธารณะก่อนกดวิเคราะห์");
      return;
    }
    const isYouTubeUrl = Boolean(extractYouTubeId(urlInput));
    if (
      !skipUnknownGuard &&
      isYouTubeUrl &&
      typeof videoDurationSeconds !== "number" &&
      !lastUsage
    ) {
      setAnalyzeError(null);
      setConfirmUnknownDuration(true);
      return;
    }
    setConfirmUnknownDuration(false);
    setAnalyzing(true);
    setAnalyzeError(null);
    setGenerateError(null);
    setGlossaryAdded(false);
    setLastUsage(undefined);

    try {
      const res = await fetch("/api/analyze-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameName: project.name,
          videoUrl: urlInput.trim(),
          transcript: "",
          factsMarkdown: project.factsMarkdown,
          existingGlossaryTerms: project.glossary.map((g) => g.source),
          analysisMode,
          toneStyle: effectiveToneStyle,
          apiKey: serverKeyConfigured
            ? undefined
            : clientApiKey.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        videoTitle?: string;
        videoAuthor?: string;
        usage?: GeminiTokenUsage;
        analysis?: StoryAnalysisResponse;
      };
      if (!res.ok || data.error || !data.analysis) {
        throw new Error(data.error || "เรียบเรียงเนื้อเรื่องไม่สำเร็จ");
      }
      if (data.videoTitle) setVideoTitle(data.videoTitle);
      if (data.videoAuthor) setVideoAuthor(data.videoAuthor);
      if (data.usage) setLastUsage(data.usage);
      setAnalysis(data.analysis);
      setShowStoryDetails(false);
      setSelectedIdeaIndex(0);
      setGeneratedIdeaKeys([]);
      setFactsProposal(null);
      setFactsMergedDone(false);
      setFactsMergeError(null);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error ? err.message : "เรียบเรียงเนื้อเรื่องไม่สำเร็จ"
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGenerateScript(params: {
    key: string;
    ideaTitle: string;
    ideaAngle: string;
    hookIdea?: string;
    format: ScriptFormat;
    blueprintId?: BlueprintId;
    lang: ScriptLang;
  }) {
    if (!analysis) return;
    setGeneratingKey(params.key);
    setGenerateError(null);

    try {
      const timelineText = analysis.timeline
        .map((t) => `[${t.time}] ${t.phase}: ${t.summary}`)
        .join("\n");

      const visualHighlightsText = (analysis.visualAndAudioHighlights ?? [])
        .map(
          (v) =>
            `[${v.time}] Visual: ${v.visual} | Audio: ${v.audioCue} | Usage: ${v.whyUseIt}`
        )
        .join("\n");

      const res = await fetch("/api/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameName: project.name,
          gameSlug: project.slug,
          lang: params.lang,
          format: params.format,
          blueprintId: params.blueprintId,
          ideaTitle: params.ideaTitle,
          ideaAngle: params.ideaAngle,
          hookIdea: params.hookIdea,
          toneStyle: effectiveToneStyle,
          storySummary: analysis.storySummary,
          timelineText,
          visualHighlightsText,
          transcriptExcerpt: transcript.slice(0, 12000),
          factsMarkdown: project.factsMarkdown,
          channelConfig,
          includeV3Tags,
          apiKey: serverKeyConfigured
            ? undefined
            : clientApiKey.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        script?: {
          title: string;
          targetDuration: string;
          tone: string;
          beats: GameScript["beats"];
        };
      };

      if (!res.ok || data.error || !data.script) {
        throw new Error(data.error || "สร้างสคริปต์พูดไม่สำเร็จ");
      }

      const id = `${params.format}_ai_${Date.now().toString().slice(-5)}_${params.lang}`;
      const newScript: GameScript = {
        id,
        filename: `${id}.md`,
        title: data.script.title,
        gameSlug: project.slug,
        lang: params.lang,
        format: params.format,
        blueprintId: params.blueprintId,
        referenceUrl: urlInput.trim() || undefined,
        targetDuration: data.script.targetDuration,
        tone: data.script.tone,
        elevenLabsPreset: formatVoicePreset(channelConfig, params.format),
        beats: data.script.beats,
        isCustom: true,
      };

      setGeneratedIdeaKeys((prev) =>
        prev.includes(params.key) ? prev : [...prev, params.key]
      );
      onScriptGenerated(newScript);
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "สร้างสคริปต์พูดไม่สำเร็จ"
      );
    } finally {
      setGeneratingKey(null);
    }
  }

  function handleAddSuggestedGlossary() {
    if (!analysis?.suggestedGlossary?.length) return;
    onAddGlossaryTerms(analysis.suggestedGlossary);
    setGlossaryAdded(true);
  }

  async function handleMergeStoryIntoFacts() {
    if (!analysis) return;
    setMergingFacts(true);
    setFactsMergeError(null);
    setFactsProposal(null);

    try {
      const timelineText = analysis.timeline
        .map((t) => `[${t.time}] ${t.phase}: ${t.summary}`)
        .join("\n");
      const visualText = (analysis.visualAndAudioHighlights ?? [])
        .map((v) => `[${v.time}] ${v.visual} (${v.audioCue})`)
        .join("\n");

      const storyContext = `Reference Video: ${videoTitle || urlInput}\nTitle: ${
        analysis.storyTitle
      }\n\nSummary:\n${analysis.storySummary}\n\nTimeline:\n${timelineText}\n\nVisual/Audio Notes:\n${visualText}`;

      const res = await fetch("/api/refine-facts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "story_merge",
          gameName: project.name,
          existingFacts: project.factsMarkdown,
          existingGlossaryTerms: project.glossary.map((g) => g.source),
          storyContext,
          apiKey: serverKeyConfigured
            ? undefined
            : clientApiKey.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        result?: RefineFactsResponse;
      };
      if (!res.ok || data.error || !data.result) {
        throw new Error(data.error || "ผสานข้อมูลเข้า Facts ไม่สำเร็จ");
      }
      setFactsProposal(data.result);
    } catch (err) {
      setFactsMergeError(
        err instanceof Error ? err.message : "ผสานข้อมูลเข้า Facts ไม่สำเร็จ"
      );
    } finally {
      setMergingFacts(false);
    }
  }

  const factsReady = project.factsMarkdown.trim().length > 60;

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6">
      {/* Quiet Page Heading + Inline Connected Context */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-xl font-semibold tracking-tight text-[#f2f4f8]">
            สร้างสคริปต์จาก URL
          </h2>

          {((urlInput || analysis) || serverKeyConfigured === false) && (
            <div className="flex shrink-0 items-center gap-2">
              {(urlInput || analysis) && (
                <button
                  type="button"
                  onClick={handleResetUrlSession}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-[#f2f4f8]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  เริ่มลิงก์ใหม่
                </button>
              )}
              {serverKeyConfigured === false && (
                <button
                  type="button"
                  onClick={() => setShowKeyInput((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/15"
                >
                  <KeyRound className="h-3.5 w-3.5 shrink-0" />
                  {clientApiKey ? "แก้ไข Key" : "ตั้งค่า Key"}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-[#9aa3b5]">
          <button
            type="button"
            onClick={() => onNavigate("facts")}
            className="whitespace-nowrap underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
          >
            {factsReady ? "ข้อมูลเกม พร้อมใช้" : "ข้อมูลเกม ยังว่าง"}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("glossary")}
            className="whitespace-nowrap tabular-nums underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
          >
            คำอ่าน {project.glossary.length} คำ
          </button>
          <button
            type="button"
            aria-expanded={showTonePanel}
            onClick={() => setShowTonePanel((prev) => !prev)}
            className={`whitespace-nowrap underline underline-offset-4 transition ${
              showTonePanel
                ? "text-[#e2c275] decoration-[#e2c275]/60"
                : "decoration-white/15 hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
            }`}
          >
            โทน &amp; อารมณ์
          </button>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="whitespace-nowrap underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
          >
            ตั้งค่าเสียง
          </button>
        </div>
      </div>

      {/* BYOK Key Drawer (only visible when server key isn't configured) */}
      {serverKeyConfigured === false && showKeyInput && (
        <div className="rounded-xl border border-amber-500/25 bg-[#11141c] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-amber-200">
              วาง Gemini API Key ชั่วคราว (เก็บเฉพาะในเบราว์เซอร์นี้)
            </span>
            <span className="text-xs text-[#8d97ab]">
              หรือตั้งค่า <code className="text-[#e2c275]">GEMINI_API_KEY</code> ที่ฝั่งเซิร์ฟเวอร์
            </span>
          </div>
          <input
            type="password"
            value={clientApiKey}
            onChange={(e) => handleSaveClientKey(e.target.value)}
            placeholder="AIza..."
            className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3.5 py-2 font-mono text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
          />
        </div>
      )}

      {/* Collapsible Tone & Emotion Drawer */}
      {showTonePanel && (
        <div className="rounded-xl border border-white/[0.08] bg-[#11141c] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#e4e8f0]">
              โทนสคริปต์ &amp; แท็กอารมณ์
            </span>
            <button
              type="button"
              onClick={() => setShowTonePanel(false)}
              className="text-xs text-[#8d97ab] transition hover:text-[#f2f4f8]"
            >
              ปิด
            </button>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="tone-select"
                className="shrink-0 text-xs text-[#8d97ab]"
              >
                โทนสคริปต์
              </label>
              <select
                id="tone-select"
                value={toneStyle}
                onChange={(e) => setToneStyle(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] outline-none transition focus:border-[#e2c275]/70 sm:max-w-[320px]"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value} className="bg-[#11141c]">
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {toneStyle === CUSTOM_TONE_VALUE && (
              <input
                type="text"
                aria-label="ระบุโทนสคริปต์เอง"
                value={customTone}
                onChange={(e) => setCustomTone(e.target.value)}
                placeholder="เช่น กวนๆ เป็นกันเอง เหมือนสตรีมเมอร์ หรือ ดราม่าจริงจัง"
                className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none transition focus:border-[#e2c275]/70 sm:max-w-[440px]"
              />
            )}

            <p className="text-xs leading-relaxed text-[#7d879b]">
              แท็กอารมณ์ที่จับคู่กับโทนนี้:{" "}
              <span className="font-mono text-[#c5ccda]">
                {recommendedToneTags.slice(0, 5).join(" · ")}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Primary Focal Card: YouTube URL Input */}
      <form
        onSubmit={handleAnalyzeStory}
        className="rounded-2xl border border-white/[0.08] bg-[#11141c] p-5 sm:p-6"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="youtube-url-input"
            className="text-xs font-medium text-[#c5ccda]"
          >
            ลิงก์ YouTube / Shorts
          </label>
          <span className="text-xs text-[#8d97ab]">
            วิเคราะห์ภาพและเสียงตรงจากลิงก์ YouTube
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Youtube className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8d97ab]" />
            <input
              id="youtube-url-input"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://youtu.be/... หรือลิงก์ YouTube / Shorts สาธารณะ"
              className="w-full rounded-xl border border-white/10 bg-[#0e1118] py-3 pl-10 pr-4 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none transition focus:border-[#e2c275]/75"
            />
          </div>

          <button
            type="submit"
            disabled={analyzing || !canAnalyze}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#e2c275] px-5 py-3 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังสรุปคลิป...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 shrink-0" />
                สรุปคลิป
              </>
            )}
          </button>
        </div>

        {videoTitle && (
          <p className="mt-2.5 truncate px-1 text-xs text-[#9aa3b5]">
            <span className="font-medium text-[#f2f4f8]">{videoTitle}</span>
            {videoAuthor && (
              <span className="ml-1.5 text-[#7d879b]">· {videoAuthor}</span>
            )}
          </p>
        )}

        {analyzeError && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              {analyzeError}
            </span>
          </div>
        )}
      </form>

      {/* Token Estimate, Failure Reason, Manual Override, Confirm Guard & Actual Usage */}
      <TokenEstimateSection
        hasValidUrl={Boolean(extractYouTubeId(urlInput))}
        metaLoading={metaLoading}
        videoDurationSeconds={videoDurationSeconds}
        durationSource={durationSource}
        durationFailureReason={durationFailureReason}
        estimatedTokens={estimatedTokens}
        isLongVideo={isLongVideo}
        lastUsage={lastUsage}
        confirmUnknownDuration={confirmUnknownDuration}
        analyzing={analyzing}
        onRetryLookup={() => {
          setDurationSource("auto");
          setDurationFailureReason(undefined);
          setConfirmUnknownDuration(false);
          setMetaCheckedForId(null);
        }}
        onApplyManualDuration={(seconds) => {
          const est = estimateVideoTokens(seconds);
          setVideoDurationSeconds(seconds);
          setDurationSource("manual");
          setDurationFailureReason(undefined);
          setConfirmUnknownDuration(false);
          setEstimatedTokens(est.totalEstimatedTokens);
          setIsLongVideo(est.isLongVideo);
          setMetaCheckedForId(extractYouTubeId(urlInput));
        }}
        onResetManualDuration={() => {
          setDurationSource("auto");
          setVideoDurationSeconds(undefined);
          setEstimatedTokens(undefined);
          setIsLongVideo(false);
          setDurationFailureReason(undefined);
          setMetaCheckedForId(null);
        }}
        onConfirmProceedUnknown={() => handleAnalyzeStory(undefined, true)}
        onCancelConfirmUnknown={() => setConfirmUnknownDuration(false)}
      />

      {/* Quiet Editorial Overview when idle */}
      {!analysis && (
        <div className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto border-t border-white/[0.05] pb-1 pt-5 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:pb-0">
          <div className="w-[220px] shrink-0 snap-start sm:w-auto">
            <p className="text-[11px] font-normal tabular-nums text-[#757f94]">
              01.
            </p>
            <h3 className="mt-1 text-xs font-medium text-[#9aa3b5]">
              วางลิงก์ YouTube
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[#757f94]">
              วางลิงก์คลิป YouTube หรือ Shorts สาธารณะได้เลย แม้คลิปจะไม่มีซับระบบก็ช่วยวิเคราะห์ภาพและเสียงให้
            </p>
          </div>
          <div className="w-[220px] shrink-0 snap-start sm:w-auto">
            <p className="text-[11px] font-normal tabular-nums text-[#757f94]">
              02.
            </p>
            <h3 className="mt-1 text-xs font-medium text-[#9aa3b5]">
              สรุปเรื่อง &amp; เสนอ 4 มุมเล่า
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[#757f94]">
              ถอดไทม์ไลน์ ช็อตภาพเด่น คำศัพท์ใหม่ที่ควรเติมเข้า Glossary และไอเดียตอนพร้อม Hook
            </p>
          </div>
          <div className="w-[220px] shrink-0 snap-start sm:w-auto">
            <p className="text-[11px] font-normal tabular-nums text-[#757f94]">
              03.
            </p>
            <h3 className="mt-1 text-xs font-medium text-[#9aa3b5]">
              สร้างสคริปต์เข้าสตูดิโอเสียง
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[#757f94]">
              คลิกเดียวได้บทพูด TH/EN ที่เชื่อมกับ Glossary อัตโนมัติ พร้อมสร้างเสียง Gemini TTS (.wav) ได้ทันที
            </p>
          </div>
        </div>
      )}

      {/* Results: Compiled Story & 4 Ideas */}
      {analysis && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Story Compilation */}
          <div
            className={`flex min-w-0 flex-col gap-6 lg:col-span-5 ${
              !showStoryDetails ? "lg:sticky lg:top-20 lg:self-start" : ""
            }`}
          >
            <section className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#11141c] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#8d97ab]">
                  สรุปเนื้อเรื่อง
                  {analysis.modeUsed === "multimodal" && " · ภาพและเสียง"}
                </span>
                <button
                  type="button"
                  disabled={mergingFacts || factsMergedDone}
                  onClick={handleMergeStoryIntoFacts}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e2c275] transition hover:text-[#ecd291] disabled:opacity-60"
                >
                  {mergingFacts ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      กำลังผสาน...
                    </>
                  ) : factsMergedDone ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-300">อัปเดต Facts แล้ว</span>
                    </>
                  ) : (
                    "+ เติมเข้า Facts"
                  )}
                </button>
              </div>

              {factsMergeError && (
                <p className="mb-3 text-xs text-rose-300">{factsMergeError}</p>
              )}

              {factsProposal && (
                <div className="mb-4 rounded-xl border border-white/10 bg-[#0e1118] p-3.5 text-xs">
                  <p className="mb-2 font-medium text-[#f2f4f8]">
                    สรุปสิ่งที่จะเพิ่มเข้า Facts
                  </p>
                  <ul className="mb-3 space-y-1 text-[#9aa3b5]">
                    {factsProposal.changeSummary.map((c, idx) => (
                      <li key={idx} className="break-words [overflow-wrap:anywhere]">
                        • {c}
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateFacts(
                          factsProposal.updatedFactsMarkdown,
                          factsProposal.suggestedGlossary
                        );
                        setFactsProposal(null);
                        setFactsMergedDone(true);
                      }}
                      className="rounded-lg bg-[#e2c275] px-3 py-1.5 font-semibold text-[#0b0d12] hover:bg-[#ecd291]"
                    >
                      บันทึกเข้า Facts
                    </button>
                    <button
                      type="button"
                      onClick={() => setFactsProposal(null)}
                      className="rounded-lg border border-white/10 px-3 py-1.5 text-[#9aa3b5] hover:text-white"
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              )}

              <h3 className="break-words text-base font-semibold leading-snug text-[#f2f4f8] [overflow-wrap:anywhere]">
                {analysis.storyTitle}
              </h3>

              {/* Always-visible overview: Retention Notes */}
              {analysis.retentionSecrets?.length > 0 && (
                <div className="mt-4 border-t border-white/[0.06] pt-4">
                  <h4 className="mb-2.5 text-xs font-semibold text-[#e2c275]">
                    จุดดึงความสนใจคนดู
                  </h4>
                  <ul className="space-y-2 text-xs leading-relaxed text-[#d0d6e3]">
                    {analysis.retentionSecrets.map((sec, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 break-words [overflow-wrap:anywhere]"
                      >
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#e2c275]/80" />
                        <span>{sec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Collapsible toggle for remaining details */}
              <div className="mt-4 border-t border-white/[0.06] pt-3">
                <button
                  type="button"
                  aria-expanded={showStoryDetails}
                  onClick={() => setShowStoryDetails((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg py-1 text-left transition hover:text-[#f2f4f8]"
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-medium text-[#c5ccda]">
                      {showStoryDetails
                        ? "ซ่อนรายละเอียดเพิ่มเติม"
                        : "ดูรายละเอียดเพิ่มเติม"}
                    </span>
                    {!showStoryDetails && (
                      <span className="mt-0.5 block truncate text-[11px] tabular-nums text-[#7d879b]">
                        {[
                          "เรื่องย่อ",
                          analysis.timeline?.length
                            ? `ลำดับเหตุการณ์ ${analysis.timeline.length}`
                            : null,
                          analysis.visualAndAudioHighlights?.length
                            ? `ช็อตเด่น ${analysis.visualAndAudioHighlights.length}`
                            : null,
                          analysis.suggestedGlossary?.length
                            ? `คำศัพท์ใหม่ ${analysis.suggestedGlossary.length}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#8d97ab] transition-transform ${
                      showStoryDetails ? "rotate-180 text-[#e2c275]" : ""
                    }`}
                  />
                </button>
              </div>

              {showStoryDetails && (
                <div className="mt-3 space-y-5 border-t border-white/[0.06] pt-4">
                  {/* Summary */}
                  <div>
                    <h4 className="mb-2 text-xs font-semibold text-[#9aa3b5]">
                      เรื่องย่อ
                    </h4>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#c5ccda] [overflow-wrap:anywhere]">
                      {analysis.storySummary}
                    </p>
                  </div>

                  {/* Timeline */}
                  {analysis.timeline?.length > 0 && (
                    <div className="border-t border-white/[0.06] pt-4">
                      <h4 className="mb-3 text-xs font-semibold text-[#9aa3b5]">
                        ลำดับเหตุการณ์
                      </h4>
                      <div className="divide-y divide-white/[0.05]">
                        {analysis.timeline.map((item, i) => (
                          <div key={i} className="py-2.5 first:pt-0 last:pb-0">
                            <div className="flex flex-wrap items-baseline gap-2 text-xs">
                              <span className="shrink-0 font-mono tabular-nums text-[#e2c275]">
                                {item.time}
                              </span>
                              <span className="font-medium text-[#f2f4f8]">
                                {item.phase}
                              </span>
                            </div>
                            <p className="mt-1 break-words text-xs leading-relaxed text-[#9aa3b5] [overflow-wrap:anywhere]">
                              {item.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Visual & Audio Highlights */}
                  {analysis.visualAndAudioHighlights &&
                    analysis.visualAndAudioHighlights.length > 0 && (
                      <div className="border-t border-white/[0.06] pt-4">
                        <h4 className="mb-3 text-xs font-semibold text-[#9aa3b5]">
                          ช็อตภาพและเสียงเด่น
                        </h4>
                        <div className="divide-y divide-white/[0.05]">
                          {analysis.visualAndAudioHighlights.map((item, i) => (
                            <div
                              key={i}
                              className="py-2.5 text-xs first:pt-0 last:pb-0"
                            >
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="shrink-0 font-mono tabular-nums text-[#e2c275]">
                                  {item.time}
                                </span>
                                <span className="text-[#8d97ab]">
                                  {item.whyUseIt}
                                </span>
                              </div>
                              <p className="mt-1 break-words text-[#d0d6e3] [overflow-wrap:anywhere]">
                                <span className="text-[#8d97ab]">ภาพ: </span>
                                {item.visual}
                              </p>
                              <p className="mt-0.5 flex items-start gap-1.5 text-[#9aa3b5]">
                                <Volume2 className="mt-0.5 h-3 w-3 shrink-0 text-[#8d97ab]" />
                                <span className="break-words [overflow-wrap:anywhere]">
                                  {item.audioCue}
                                </span>
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Suggested Glossary Terms */}
                  {analysis.suggestedGlossary?.length > 0 && (
                    <div className="border-t border-white/[0.06] pt-4">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[#9aa3b5]">
                          คำศัพท์ใหม่ ({analysis.suggestedGlossary.length} คำ)
                        </h4>
                        <button
                          type="button"
                          onClick={handleAddSuggestedGlossary}
                          disabled={glossaryAdded}
                          className="text-xs font-medium text-[#e2c275] transition hover:text-[#ecd291] disabled:text-emerald-300"
                        >
                          {glossaryAdded
                            ? "เพิ่มเข้า Glossary แล้ว ✓"
                            : "+ เพิ่มทั้งหมด"}
                        </button>
                      </div>
                      <p className="text-xs leading-relaxed text-[#9aa3b5]">
                        {analysis.suggestedGlossary.map((g, i) => (
                          <span key={g.source}>
                            {i > 0 && (
                              <span className="mx-1.5 text-[#4e5769]">·</span>
                            )}
                            <span className="font-mono text-[#d0d6e3]">
                              {g.source}
                            </span>
                            <span className="mx-1 text-[#687286]">→</span>
                            <span className="text-[#e2c275]">{g.th_tts}</span>
                          </span>
                        ))}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Right: 4 Episode Ideas */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
            <section className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#11141c] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#f2f4f8]">
                  เลือกไอเดียเพื่อสร้างสคริปต์
                </h3>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#9aa3b5]">
                  <input
                    type="checkbox"
                    checked={includeV3Tags}
                    onChange={(e) => setIncludeV3Tags(e.target.checked)}
                    className="accent-[#e2c275]"
                  />
                  แทรกแท็ก Gemini TTS
                </label>
              </div>

              {generateError && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                    {generateError}
                  </span>
                </div>
              )}

              {(() => {
                const ideas = analysis.episodeIdeas ?? [];
                if (ideas.length === 0) return null;
                const safeIdx = Math.min(selectedIdeaIndex, ideas.length - 1);
                const activeIdea = ideas[safeIdx];
                const keyTh = `${activeIdea.id}_th`;
                const keyEn = `${activeIdea.id}_en`;
                const isBusy = generatingKey !== null;

                return (
                  <div>
                    {/* Compact 01–04 Selector */}
                    <div
                      role="tablist"
                      aria-label="รายการไอเดีย 1 ถึง 4"
                      className="divide-y divide-white/[0.06] border-y border-white/[0.08]"
                    >
                      {ideas.map((idea, idx) => {
                        const selected = idx === safeIdx;
                        const hasTh = generatedIdeaKeys.includes(
                          `${idea.id}_th`
                        );
                        const hasEn = generatedIdeaKeys.includes(
                          `${idea.id}_en`
                        );
                        const done = hasTh || hasEn;

                        return (
                          <button
                            key={idea.id || idx}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setSelectedIdeaIndex(idx)}
                            className={`flex w-full items-center gap-3 px-2 py-2.5 text-left transition ${
                              selected
                                ? "bg-white/[0.04] text-[#f2f4f8]"
                                : "text-[#9aa3b5] hover:bg-white/[0.02] hover:text-[#f2f4f8]"
                            }`}
                          >
                            <span
                              className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                                selected ? "text-[#e2c275]" : "text-[#687286]"
                              }`}
                            >
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-medium">
                              {idea.titleTh}
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-[11px] text-[#7d879b]">
                              {done && (
                                <Check
                                  className="h-3.5 w-3.5 text-emerald-400"
                                  aria-label="สร้างสคริปต์แล้ว"
                                />
                              )}
                              <span>
                                {idea.format === "short" ? "Short" : "Long"}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Single Detail View for Selected Idea */}
                    <article
                      role="tabpanel"
                      className="pt-4"
                    >
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-[#8d97ab]">
                        <span className="font-mono tabular-nums text-[#e2c275]">
                          {String(safeIdx + 1).padStart(2, "0")}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {activeIdea.format === "short"
                            ? "9:16 Short (40–50s)"
                            : "16:9 YouTube (4–5m)"}
                        </span>
                      </div>

                      <h4 className="break-words text-base font-semibold leading-snug text-[#f2f4f8] [overflow-wrap:anywhere]">
                        {activeIdea.titleTh}
                      </h4>
                      <p className="mt-0.5 break-words text-xs text-[#8d97ab] [overflow-wrap:anywhere]">
                        {activeIdea.titleEn}
                      </p>

                      <p className="mt-3 break-words border-l-2 border-[#e2c275]/75 pl-3 text-xs leading-relaxed text-[#ecd69d] [overflow-wrap:anywhere]">
                        <span className="font-medium text-[#e2c275]">Hook: </span>
                        {activeIdea.hookIdeaTh}
                      </p>

                      <p className="mt-3 break-words text-xs leading-relaxed text-[#c5ccda] [overflow-wrap:anywhere]">
                        {activeIdea.angleSummary}
                      </p>
                      <p className="mt-1 break-words text-xs text-[#7d879b] [overflow-wrap:anywhere]">
                        จุดขาย: {activeIdea.whyItWorks}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            handleGenerateScript({
                              key: keyTh,
                              ideaTitle: activeIdea.titleTh,
                              ideaAngle: activeIdea.angleSummary,
                              hookIdea: activeIdea.hookIdeaTh,
                              format: activeIdea.format,
                              blueprintId: activeIdea.blueprintId,
                              lang: "th",
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] disabled:opacity-45"
                        >
                          {generatingKey === keyTh ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              กำลังเขียนบท TH...
                            </>
                          ) : generatedIdeaKeys.includes(keyTh) ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              สร้าง TH แล้ว (สร้างใหม่)
                            </>
                          ) : (
                            <>
                              สร้างสคริปต์ไทย
                              <ArrowRight className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>

                        <button
                          disabled={isBusy}
                          onClick={() =>
                            handleGenerateScript({
                              key: keyEn,
                              ideaTitle: activeIdea.titleEn,
                              ideaAngle: activeIdea.angleSummary,
                              hookIdea: activeIdea.hookIdeaTh,
                              format: activeIdea.format,
                              blueprintId: activeIdea.blueprintId,
                              lang: "en",
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-white disabled:opacity-45"
                        >
                          {generatingKey === keyEn ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              กำลังเขียนบท EN...
                            </>
                          ) : generatedIdeaKeys.includes(keyEn) ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              สร้าง EN แล้ว (สร้างใหม่)
                            </>
                          ) : (
                            <>
                              สร้างสคริปต์อังกฤษ
                              <ArrowRight className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  </div>
                );
              })()}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
