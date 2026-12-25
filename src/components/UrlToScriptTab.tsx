"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Clock,
  Eye,
  Flame,
  KeyRound,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  TrendingUp,
  Youtube,
} from "lucide-react";
import type { StoryAnalysisResponse } from "@/app/api/analyze-story/route";
import type { RefineFactsResponse } from "@/app/api/refine-facts/route";
import { formatVoicePreset } from "@/lib/blueprints";
import type { GeminiTokenUsage } from "@/lib/tokenUsage";
import { extractYouTubeId } from "@/lib/youtube";
import { formatCompactCount } from "@/lib/videoHeat";
import CompactStatsRow, {
  type CompactStatItem,
} from "@/components/CompactStatsRow";
import TokenEstimateSection from "@/components/TokenEstimateSection";
import EpisodeIdeasPanel from "@/components/url/EpisodeIdeasPanel";
import StorySummaryPanel from "@/components/url/StorySummaryPanel";
import UrlToneDrawer, {
  CUSTOM_TONE_VALUE,
  TONE_OPTIONS,
} from "@/components/url/UrlToneDrawer";
import { useUrlDraftAndMeta } from "@/hooks/useUrlDraftAndMeta";
import type {
  BlueprintId,
  ChannelConfig,
  GameProject,
  GameScript,
  GlossaryTerm,
  ScriptFormat,
  ScriptLang,
} from "@/lib/types";

interface Props {
  project: GameProject;
  channelConfig: ChannelConfig;
  onAddGlossaryTerms: (terms: GlossaryTerm[]) => void;
  onUpdateFacts: (nextFacts: string, newGlossaryTerms?: GlossaryTerm[]) => void;
  onScriptGenerated: (script: GameScript) => void;
  onNavigate: (target: "glossary" | "facts" | "settings") => void;
}

export default function UrlToScriptTab({
  project,
  channelConfig,
  onAddGlossaryTerms,
  onUpdateFacts,
  onScriptGenerated,
  onNavigate,
}: Props) {
  const {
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
  } = useUrlDraftAndMeta(project.slug);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [showStoryDetails, setShowStoryDetails] = useState(false);

  const [mergingFacts, setMergingFacts] = useState(false);
  const [factsProposal, setFactsProposal] =
    useState<RefineFactsResponse | null>(null);
  const [factsMergedDone, setFactsMergedDone] = useState(false);
  const [factsMergeError, setFactsMergeError] = useState<string | null>(null);

  const [showTonePanel, setShowTonePanel] = useState(false);
  const [includeTtsTags, setIncludeTtsTags] = useState(true);
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [selectedIdeaIndex, setSelectedIdeaIndex] = useState(0);

  function handleResetUrlSession() {
    resetDraft();
    setSelectedIdeaIndex(0);
    setShowStoryDetails(false);
    setFactsProposal(null);
    setFactsMergedDone(false);
    setFactsMergeError(null);
    setAnalyzeError(null);
    setGenerateError(null);
  }

  const effectiveToneStyle =
    toneStyle === CUSTOM_TONE_VALUE
      ? customTone.trim() || TONE_OPTIONS[0].value
      : toneStyle;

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
          includeTtsTags,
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
        voicePreset: formatVoicePreset(channelConfig, params.format),
        includeTtsTags,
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
            แกะคลิป YouTube
          </h2>

          {(urlInput || analysis || serverKeyConfigured === false) && (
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

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#9aa3b5]">
          <button
            type="button"
            onClick={() => onNavigate("facts")}
            title={
              factsReady
                ? "เนื้อหาเกมพร้อมใช้งาน — แตะเพื่อแก้ไข"
                : "ยังไม่มีเนื้อหาเกม — แนะนำเติมก่อนวิเคราะห์"
            }
            className={`whitespace-nowrap underline underline-offset-4 transition ${
              factsReady
                ? "text-emerald-400 decoration-emerald-400/40 hover:text-emerald-300 hover:decoration-emerald-300/70"
                : "text-amber-300 decoration-amber-300/40 hover:text-amber-200 hover:decoration-amber-200/70"
            }`}
          >
            เนื้อหา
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
            การเล่า:{" "}
            {TONE_OPTIONS.find((t) => t.value === toneStyle)?.shortLabel ??
              "กำหนดเอง"}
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
            onChange={(e) => saveClientKey(e.target.value)}
            placeholder="AIza..."
            className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3.5 py-2 font-mono text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
          />
        </div>
      )}

      {/* Collapsible Tone & Emotion Drawer */}
      {showTonePanel && (
        <UrlToneDrawer
          toneStyle={toneStyle}
          customTone={customTone}
          onChangeToneStyle={setToneStyle}
          onChangeCustomTone={setCustomTone}
          onClose={() => setShowTonePanel(false)}
        />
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

        {(videoTitle || videoHeat) && (
          <div className="mt-2.5 flex flex-col gap-1.5 px-1">
            {videoTitle && (
              <p className="truncate text-xs text-[#687286]">
                <span className="font-normal text-[#8d97ab]">{videoTitle}</span>
                {videoAuthor && (
                  <span className="ml-1.5 text-[#687286]">· {videoAuthor}</span>
                )}
              </p>
            )}
            {videoHeat &&
              videoStats &&
              (() => {
                const items: CompactStatItem[] = [];
                if (typeof videoStats.viewCount === "number") {
                  items.push({
                    key: "views",
                    value: formatCompactCount(videoStats.viewCount),
                    icon: <Eye className="h-3 w-3" />,
                    tone: "sky",
                    title: `${videoStats.viewCount.toLocaleString("en-US")} วิว (~${formatCompactCount(videoHeat.viewsPerDay)} วิว/วัน)`,
                    ariaLabel: `${formatCompactCount(videoStats.viewCount)} วิว`,
                  });
                }
                if (typeof videoStats.likeCount === "number") {
                  items.push({
                    key: "likes",
                    value: `${videoHeat.likeRatePct}%`,
                    icon: <ThumbsUp className="h-3 w-3" />,
                    tone: "emerald",
                    title: `${videoStats.likeCount.toLocaleString("en-US")} ไลก์ (${videoHeat.likeRatePct}%)`,
                    ariaLabel: `ไลก์ ${videoHeat.likeRatePct}%`,
                  });
                }
                if (typeof videoStats.commentCount === "number") {
                  items.push({
                    key: "comments",
                    value: formatCompactCount(videoStats.commentCount),
                    icon: <MessageSquare className="h-3 w-3" />,
                    tone: "violet",
                    title: `${videoStats.commentCount.toLocaleString("en-US")} คอมเมนต์`,
                    ariaLabel: `${formatCompactCount(videoStats.commentCount)} คอมเมนต์`,
                  });
                }
                if (videoHeat.ageLabelTh) {
                  items.push({
                    key: "age",
                    value: videoHeat.ageLabelTh,
                    icon: <Clock className="h-3 w-3" />,
                    tone: "muted",
                    title: `เผยแพร่ ${videoHeat.ageLabelTh}`,
                    ariaLabel: `เผยแพร่ ${videoHeat.ageLabelTh}`,
                  });
                }
                const heatToneClass =
                  videoHeat.level === "hot"
                    ? "text-[#e2c275]"
                    : videoHeat.level === "good"
                    ? "text-amber-200/90"
                    : "text-[#9aa3b5]";
                const HeatIcon = videoHeat.level === "hot" ? Flame : TrendingUp;

                return (
                  <CompactStatsRow
                    ariaLabel="คะแนนความร้อนแรงและสถิติคลิปต้นฉบับ"
                    size="xs"
                    leading={
                      <span
                        title={`${videoHeat.labelTh} · คำนวณจากความเร็ว ~${formatCompactCount(videoHeat.viewsPerDay)} วิว/วัน และอัตราการมีส่วนร่วม ${videoHeat.engagementRatePct}%`}
                        aria-label={`${videoHeat.labelTh} ${videoHeat.score} คะแนน`}
                        className={`inline-flex items-center gap-1 font-semibold ${heatToneClass}`}
                      >
                        <HeatIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{videoHeat.labelTh}</span>
                        <span className="tabular-nums">{videoHeat.score}</span>
                      </span>
                    }
                    items={items}
                  />
                );
              })()}
          </div>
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
        onRetryLookup={retryDurationLookup}
        onApplyManualDuration={applyManualDuration}
        onResetManualDuration={resetManualDuration}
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
          <StorySummaryPanel
            analysis={analysis}
            showStoryDetails={showStoryDetails}
            onToggleStoryDetails={() => setShowStoryDetails((prev) => !prev)}
            mergingFacts={mergingFacts}
            factsProposal={factsProposal}
            factsMergedDone={factsMergedDone}
            factsMergeError={factsMergeError}
            onMergeStoryIntoFacts={handleMergeStoryIntoFacts}
            onAcceptFactsProposal={(updatedFactsMarkdown, suggestedGlossary) => {
              onUpdateFacts(updatedFactsMarkdown, suggestedGlossary);
              setFactsProposal(null);
              setFactsMergedDone(true);
            }}
            onCancelFactsProposal={() => setFactsProposal(null)}
            glossaryAdded={glossaryAdded}
            onAddSuggestedGlossary={handleAddSuggestedGlossary}
          />

          <EpisodeIdeasPanel
            ideas={analysis.episodeIdeas ?? []}
            includeTtsTags={includeTtsTags}
            onChangeIncludeTtsTags={setIncludeTtsTags}
            generateError={generateError}
            generatingKey={generatingKey}
            generatedIdeaKeys={generatedIdeaKeys}
            selectedIdeaIndex={selectedIdeaIndex}
            onSelectIdeaIndex={setSelectedIdeaIndex}
            onGenerateScript={handleGenerateScript}
          />
        </div>
      )}
    </div>
  );
}
