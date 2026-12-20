"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  BookOpenText,
  Check,
  Eye,
  Film,
  KeyRound,
  Languages,
  Link2,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  Wand2,
  Youtube,
  Zap,
} from "lucide-react";
import type {
  AnalysisMode,
  StoryAnalysisResponse,
} from "@/app/api/analyze-story/route";
import type { RefineFactsResponse } from "@/app/api/refine-facts/route";
import { formatVoicePreset } from "@/lib/blueprints";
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
  transcript: string;
  analysisMode: AnalysisMode;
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
  "เกมเมอร์สายไกด์ กระชับ ฉับไว เข้าประเด็นเร็ว (Fast-paced Gamer Guide)",
  "นักสืบเล่าเรื่อง โทนลึกลับ น่าติดตาม (Detective Mystery Storytelling)",
  "เล่าข่าว/รีวิว สนุก เป็นกันเอง เหมือนเพื่อนเล่าให้ฟัง (Casual Fun Gamer)",
];

export default function UrlToScriptTab({
  project,
  channelConfig,
  onAddGlossaryTerms,
  onUpdateFacts,
  onScriptGenerated,
  onNavigate,
}: Props) {
  // Server key status + optional browser key
  const [serverKeyConfigured, setServerKeyConfigured] = useState<boolean | null>(
    null
  );
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash");
  const [clientApiKey, setClientApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);

  // Step 1: URL & Transcript
  const [urlInput, setUrlInput] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [videoAuthor, setVideoAuthor] = useState("");
  const [transcript, setTranscript] = useState("");
  const [fetchLoading, setFetchLoading] = useState(false);
  const [fetchWarning, setFetchWarning] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Step 2: Compiled Story + Ideas
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode>("multimodal");
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<StoryAnalysisResponse | null>(null);
  const [glossaryAdded, setGlossaryAdded] = useState(false);

  // Auto-learn: merge analyzed story into game facts
  const [mergingFacts, setMergingFacts] = useState(false);
  const [factsProposal, setFactsProposal] =
    useState<RefineFactsResponse | null>(null);
  const [factsMergedDone, setFactsMergedDone] = useState(false);
  const [factsMergeError, setFactsMergeError] = useState<string | null>(null);

  // Step 3: Script generation per idea
  const [toneStyle, setToneStyle] = useState(TONE_OPTIONS[0]);
  const [includeV3Tags, setIncludeV3Tags] = useState(
    channelConfig.voiceProfile.defaultModel === "eleven_v3"
  );
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generatedIdeaKeys, setGeneratedIdeaKeys] = useState<string[]>([]);
  const [draftHydratedFor, setDraftHydratedFor] = useState<string | null>(null);

  // Custom angle option after analysis
  const [customTitle, setCustomTitle] = useState("");
  const [customFormat, setCustomFormat] = useState<ScriptFormat>("short");
  const [customLang, setCustomLang] = useState<ScriptLang>("th");

  useEffect(() => {
    try {
      const savedKey = localStorage.getItem(GEMINI_KEY_STORAGE);
      if (savedKey) setClientApiKey(savedKey);
    } catch {
      // ignore
    }

    fetch("/api/analyze-story")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { serverKeyConfigured?: boolean; model?: string } | null) => {
        if (data) {
          setServerKeyConfigured(Boolean(data.serverKeyConfigured));
          if (data.model) setGeminiModel(data.model);
          if (!data.serverKeyConfigured) setShowKeyInput(true);
        }
      })
      .catch(() => {
        setServerKeyConfigured(false);
      });
  }, []);

  // Load saved URL analysis draft per game so switching tabs/reloading never loses the 4 ideas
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
        setTranscript(saved.transcript ?? "");
        setAnalysisMode(
          saved.analysisMode === "fast" ? "fast" : "multimodal"
        );
        setAnalysis(saved.analysis ?? null);
        setGeneratedIdeaKeys(
          Array.isArray(saved.generatedIdeaKeys) ? saved.generatedIdeaKeys : []
        );
        setGlossaryAdded(Boolean(saved.glossaryAdded));
      } else {
        setUrlInput("");
        setVideoTitle("");
        setVideoAuthor("");
        setTranscript("");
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
        transcript,
        analysisMode,
        analysis,
        generatedIdeaKeys,
        glossaryAdded,
      };
      localStorage.setItem(
        `${URL_DRAFT_STORAGE_PREFIX}${project.slug}`,
        JSON.stringify(payload)
      );
    } catch {
      // ignore storage quota
    }
  }, [
    draftHydratedFor,
    project.slug,
    urlInput,
    videoTitle,
    videoAuthor,
    transcript,
    analysisMode,
    analysis,
    generatedIdeaKeys,
    glossaryAdded,
  ]);

  function handleResetUrlSession() {
    setUrlInput("");
    setVideoTitle("");
    setVideoAuthor("");
    setTranscript("");
    setAnalysis(null);
    setGeneratedIdeaKeys([]);
    setGlossaryAdded(false);
    setFactsProposal(null);
    setFactsMergedDone(false);
    setFactsMergeError(null);
    setFetchWarning(null);
    setFetchError(null);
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

  async function handleFetchUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setFetchLoading(true);
    setFetchError(null);
    setFetchWarning(null);
    setAnalyzeError(null);

    try {
      const res = await fetch("/api/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        title?: string;
        author?: string;
        transcript?: string;
        warning?: string | null;
      };
      if (!res.ok || data.error) {
        throw new Error(data.error || "ดึงข้อมูลจากลิงก์ไม่สำเร็จ");
      }
      setVideoTitle(data.title ?? "");
      setVideoAuthor(data.author ?? "");
      if (data.transcript) {
        setTranscript(data.transcript);
      }
      if (data.warning) {
        setFetchWarning(data.warning);
      }
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : "ดึงข้อมูลจากลิงก์ไม่สำเร็จ"
      );
    } finally {
      setFetchLoading(false);
    }
  }

  const canAnalyze =
    analysisMode === "multimodal"
      ? Boolean(urlInput.trim())
      : transcript.trim().length >= 40;

  async function handleAnalyzeStory() {
    if (analysisMode === "fast" && transcript.trim().length < 40) {
      setAnalyzeError(
        "โหมด Fast ต้องมีซับไตเติล/Transcript อย่างน้อย 1 ย่อหน้า หรือสลับเป็นโหมด Deep Multimodal เพื่อดูภาพ + ฟังเสียงจากลิงก์โดยตรงได้เลยครับ"
      );
      return;
    }
    if (analysisMode === "multimodal" && !urlInput.trim()) {
      setAnalyzeError("กรุณาวางลิงก์ YouTube สาธารณะก่อนครับ");
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    setGenerateError(null);
    setGlossaryAdded(false);

    try {
      const res = await fetch("/api/analyze-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameName: project.name,
          videoTitle,
          videoUrl: urlInput.trim() || undefined,
          transcript,
          factsMarkdown: project.factsMarkdown,
          existingGlossaryTerms: project.glossary.map((g) => g.source),
          analysisMode,
          apiKey: serverKeyConfigured ? undefined : clientApiKey.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        analysis?: StoryAnalysisResponse;
      };
      if (!res.ok || data.error || !data.analysis) {
        throw new Error(data.error || "เรียบเรียงเนื้อเรื่องไม่สำเร็จ");
      }
      setAnalysis(data.analysis);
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
          toneStyle,
          storySummary: analysis.storySummary,
          timelineText,
          visualHighlightsText,
          transcriptExcerpt: transcript.slice(0, 12000),
          factsMarkdown: project.factsMarkdown,
          channelConfig,
          includeV3Tags,
          apiKey: serverKeyConfigured ? undefined : clientApiKey.trim() || undefined,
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

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-5">
      {/* Top Step Progress & Gemini Key Status */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e2c275]/30 bg-gradient-to-r from-[#171b26] to-[#11141d] px-4 py-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Wand2 className="h-4 w-4 shrink-0 text-[#e2c275]" />
              <h2 className="truncate text-sm font-semibold text-white sm:text-base">
                1. สร้างจาก URL ({project.name})
              </h2>
            </div>
            <p className="mt-0.5 hidden text-xs text-slate-400 sm:block">
              วางลิงก์ YouTube → เรียบเรียงเนื้อเรื่อง + แตก 4 ไอเดีย → กดสร้างสคริปต์ส่งต่อไปขั้น 2 อัตโนมัติ
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {(urlInput || analysis) && (
              <button
                type="button"
                onClick={handleResetUrlSession}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2a3147] bg-[#0b0e16] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
                title="ล้างผลวิเคราะห์เพื่อเริ่มลิงก์ใหม่"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                เริ่มลิงก์ใหม่
              </button>
            )}
            {serverKeyConfigured ? (
              <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Gemini Env พร้อมใช้ ({geminiModel})</span>
              </span>
            ) : (
              <button
                onClick={() => setShowKeyInput((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                {clientApiKey ? "ใช้ Gemini Key ในเบราว์เซอร์ ✓" : "ตั้งค่า Gemini API Key"}
              </button>
            )}
          </div>
        </div>

        {/* Live Connected Context Strip (shows how other menus feed into URL -> Script) */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#22283a] pt-2.5 text-[11px]">
          <span className="text-slate-500">เชื่อมข้อมูลอัตโนมัติ:</span>
          <button
            type="button"
            onClick={() => onNavigate("facts")}
            className="inline-flex items-center gap-1 rounded-md border border-[#262d42] bg-[#0b0e16] px-2 py-0.5 text-slate-300 transition hover:border-[#e2c275]/50 hover:text-white"
            title="คลิกเพื่อแก้ไขคลังข้อมูลเกม (Facts)"
          >
            <BookOpen className="h-3 w-3 text-sky-400" />
            <span>
              Facts: {project.factsMarkdown.trim().length > 60 ? "พร้อมใช้ ✓" : "ยังว่าง"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("glossary")}
            className="inline-flex items-center gap-1 rounded-md border border-[#262d42] bg-[#0b0e16] px-2 py-0.5 text-slate-300 transition hover:border-[#e2c275]/50 hover:text-white"
            title="คลิกเพื่อแก้ไขพจนานุกรมคำอ่าน (Glossary)"
          >
            <Languages className="h-3 w-3 text-emerald-400" />
            <span>Glossary: {project.glossary.length} คำ</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="inline-flex items-center gap-1 rounded-md border border-[#262d42] bg-[#0b0e16] px-2 py-0.5 text-slate-300 transition hover:border-[#e2c275]/50 hover:text-white"
            title="คลิกเพื่อตั้งค่าโมเดลและเกณฑ์ความยาวประจำช่อง"
          >
            <Lock className="h-3 w-3 text-[#e2c275]" />
            <span>
              ช่องล็อก: {channelConfig.voiceProfile.defaultModel === "eleven_v3" ? "Eleven v3" : channelConfig.voiceProfile.defaultModel === "eleven_flash_v2_5" ? "Flash v2.5" : "Multilingual v2"}
            </span>
          </button>
        </div>
      </div>

      {/* Optional BYOK Gemini API Key Drawer (only needed if Vercel Env isn't set) */}
      {!serverKeyConfigured && showKeyInput && (
        <div className="rounded-2xl border border-amber-500/30 bg-[#12151f] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-amber-300">
              ตั้งค่า Gemini API Key (ฟรีที่ aistudio.google.com)
            </span>
            <span className="text-[11px] text-slate-400">
              แนะนำสำหรับ Production: ใส่เป็น <code className="text-[#e2c275]">GEMINI_API_KEY</code> ใน Vercel → Settings → Environment Variables
            </span>
          </div>
          <input
            type="password"
            value={clientApiKey}
            onChange={(e) => handleSaveClientKey(e.target.value)}
            placeholder="วาง AIza... ชั่วคราวที่นี่เพื่อทดสอบทันที (เก็บเฉพาะในเบราว์เซอร์ของคุณ)"
            className="w-full rounded-lg border border-[#2a3147] bg-[#090b10] px-3 py-2 font-mono text-xs text-white placeholder-slate-600 outline-none focus:border-[#e2c275]"
          />
        </div>
      )}

      {/* STEP 1: Paste URL & Extract Transcript */}
      <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#e2c275] text-xs font-bold text-[#0b0d12]">
            1
          </span>
          <h3 className="text-sm font-semibold text-white">
            วางลิงก์ YouTube คลิปตัวอย่าง (หรือวาง Transcript / Cardboard Breakdown)
          </h3>
        </div>

        <form
          onSubmit={handleFetchUrl}
          className="mb-3 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Youtube className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-rose-400" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://youtu.be/4dWMRo27wmI หรือลิงก์ YouTube / Shorts ใดก็ได้"
              className="w-full rounded-xl border border-[#252c40] bg-[#090b10] py-2.5 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275] sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={fetchLoading || !urlInput.trim()}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#2c3550] bg-[#191f2e] px-4 py-2.5 text-xs font-semibold text-white transition hover:border-[#e2c275]/60 hover:bg-[#222a3e] disabled:opacity-50"
          >
            {fetchLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังดึงข้อมูล...
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4 text-[#e2c275]" />
                ดึงซับจาก URL
              </>
            )}
          </button>
        </form>

        {videoTitle && (
          <div className="mb-3 flex flex-col gap-1.5 rounded-xl border border-[#22293d] bg-[#0b0e15] px-3.5 py-2 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 break-words [overflow-wrap:anywhere]">
              <span className="font-semibold text-white">{videoTitle}</span>
              {videoAuthor && (
                <span className="ml-2 text-slate-400">by {videoAuthor}</span>
              )}
            </div>
            {transcript && (
              <span className="shrink-0 font-mono text-[11px] text-emerald-400">
                ดึง Transcript แล้ว ({transcript.length.toLocaleString()} chars)
              </span>
            )}
          </div>
        )}

        {fetchWarning && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{fetchWarning}</span>
          </div>
        )}

        {fetchError && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{fetchError}</span>
          </div>
        )}

        <textarea
          rows={5}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="ซับไตเติลจาก YouTube จะปรากฏที่นี่ (ไม่บังคับหากใช้โหมด Deep Multimodal — แต่ถ้ากด 'ดึงซับจาก URL' ด้วย ระบบจะส่งทั้งภาพ + เสียง + ซับให้ Gemini เทียบพร้อมกันแม่นที่สุด!)"
          className="w-full resize-y rounded-xl border border-[#222738] bg-[#090b10] p-3 font-mono text-xs leading-relaxed text-slate-200 placeholder-slate-600 outline-none focus:border-[#e2c275]/60"
        />

        {/* Analysis Mode Switcher (Multimodal vs Fast) */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setAnalysisMode("multimodal")}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
              analysisMode === "multimodal"
                ? "border-[#e2c275] bg-[#e2c275]/10"
                : "border-[#222738] bg-[#0a0c12] hover:border-[#343e59]"
            }`}
          >
            <Film
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                analysisMode === "multimodal" ? "text-[#e2c275]" : "text-slate-400"
              }`}
            />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                Deep Multimodal (ดูภาพ + ฟังเสียง + ซับ)
                <span className="rounded bg-[#e2c275]/20 px-1.5 py-0.5 text-[10px] text-[#e2c275]">
                  แม่นสุด
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                ให้ Gemini ดูภาพเกม ฟังเสียง/คัตซีน อ่าน UI บนจอ และแก้คำซับเพี้ยนได้เอง ใช้ได้แม้คลิปไม่มีซับ (แนะนำคลิปสาธารณะไม่เกิน ~15 นาที)
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setAnalysisMode("fast")}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
              analysisMode === "fast"
                ? "border-sky-400 bg-sky-500/10"
                : "border-[#222738] bg-[#0a0c12] hover:border-[#343e59]"
            }`}
          >
            <Zap
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                analysisMode === "fast" ? "text-sky-400" : "text-slate-400"
              }`}
            />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                Fast Mode (ซับไตเติลล้วน)
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                เร็วมาก (3–5 วิ) และประหยัดโควต้า API สูงสุด เหมาะกับคลิปสรุป/พอดแคสต์ยาว 20–60 นาที หรือข้อความที่วางเอง
              </p>
            </div>
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs text-slate-400 sm:flex-row sm:items-center sm:gap-2">
            <span className="shrink-0">โทนสคริปต์พูด:</span>
            <select
              value={toneStyle}
              onChange={(e) => setToneStyle(e.target.value)}
              className="w-full min-w-0 max-w-full truncate rounded-lg border border-[#252c40] bg-[#090b10] px-2.5 py-2 text-xs text-slate-200 outline-none focus:border-[#e2c275] sm:max-w-[380px]"
            >
              {TONE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleAnalyzeStory}
            disabled={analyzing || !canAnalyze}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-5 py-2.5 text-center text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:text-sm"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>
                  {analysisMode === "multimodal"
                    ? "กำลังดูภาพ + ฟังเสียง + เรียบเรียง..."
                    : "กำลังเรียบเรียงเนื้อเรื่อง..."}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  {analysisMode === "multimodal"
                    ? "วิเคราะห์ภาพ+เสียง & เสนอ 4 ไอเดียตอน"
                    : "เรียบเรียงเนื้อเรื่อง & เสนอ 4 ไอเดียตอน"}
                </span>
              </>
            )}
          </button>
        </div>

        {analyzeError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{analyzeError}</span>
          </div>
        )}
      </div>

      {/* STEP 2 & 3: Compiled Story + Episode Idea Cards */}
      {analysis && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Compiled Story + Timeline + New Glossary */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            <div className="min-w-0 rounded-2xl border border-[#1f2433] bg-[#11141d] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-400 text-xs font-bold text-[#07111d]">
                    2
                  </span>
                  <h3 className="text-sm font-semibold text-white">
                    เนื้อเรื่องที่เรียบเรียงแล้ว
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {analysis.modeUsed === "multimodal" && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e2c275]/35 bg-[#e2c275]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#e2c275]">
                      <Film className="h-3 w-3 shrink-0" />
                      Deep Multimodal
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={mergingFacts || factsMergedDone}
                    onClick={handleMergeStoryIntoFacts}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      factsMergedDone
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "border border-sky-500/35 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                    }`}
                    title="ให้ AI ขัดเกลาและเติมข้อเท็จจริงใหม่จากคลิปนี้เข้า Facts ของเกม"
                  >
                    {mergingFacts ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        กำลังขัดเกลา...
                      </>
                    ) : factsMergedDone ? (
                      <>
                        <Check className="h-3 w-3" />
                        อัปเดต Facts แล้ว
                      </>
                    ) : (
                      <>
                        <Plus className="h-3 w-3" />
                        เติมเข้า Facts
                      </>
                    )}
                  </button>
                </div>
              </div>

              {factsMergeError && (
                <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300 break-words">
                  {factsMergeError}
                </div>
              )}

              {factsProposal && (
                <div className="mb-3 rounded-xl border border-emerald-500/35 bg-[#0a0f14] p-3 text-xs">
                  <p className="mb-1.5 font-semibold text-emerald-300">
                    สรุปสิ่งที่จะอัปเดตเข้า Facts ({project.name}):
                  </p>
                  <ul className="mb-2.5 flex flex-col gap-1 text-[11px] text-slate-200">
                    {factsProposal.changeSummary.map((c, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span className="break-words [overflow-wrap:anywhere]">{c}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center gap-2">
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
                      className="flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-semibold text-[#04170e] hover:bg-emerald-300"
                    >
                      <Check className="h-3.5 w-3.5" />
                      ยืนยันบันทึกเข้า Facts
                    </button>
                    <button
                      type="button"
                      onClick={() => setFactsProposal(null)}
                      className="rounded-lg border border-[#2a3147] px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white"
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              )}

              <h4 className="mb-2 break-words text-base font-semibold text-[#e2c275] [overflow-wrap:anywhere]">
                {analysis.storyTitle}
              </h4>
              <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-200 [overflow-wrap:anywhere] sm:text-sm">
                {analysis.storySummary}
              </p>

              {/* Timeline */}
              {analysis.timeline?.length > 0 && (
                <div className="mt-4 border-t border-[#1d2231] pt-3">
                  <h5 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <BookOpenText className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    ลำดับเหตุการณ์ / โครงสร้างเรื่อง
                  </h5>
                  <div className="flex flex-col gap-2">
                    {analysis.timeline.map((item, i) => (
                      <div
                        key={i}
                        className="min-w-0 rounded-xl border border-[#1f2536] bg-[#0a0c12] p-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#e2c275]">
                            {item.time}
                          </span>
                          <span className="min-w-0 break-words text-xs font-semibold text-white [overflow-wrap:anywhere]">
                            {item.phase}
                          </span>
                        </div>
                        <p className="mt-1 break-words text-xs leading-relaxed text-slate-300 [overflow-wrap:anywhere]">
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
                  <div className="mt-4 border-t border-[#1d2231] pt-3">
                    <h5 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      <Eye className="h-3.5 w-3.5 shrink-0 text-[#e2c275]" />
                      ช็อตภาพ & เสียงเด่นที่ถอดได้ (ใช้ตัดต่อ Cardboard)
                    </h5>
                    <div className="flex flex-col gap-2">
                      {analysis.visualAndAudioHighlights.map((item, i) => (
                        <div
                          key={i}
                          className="min-w-0 rounded-xl border border-[#1f2536] bg-[#0a0c12] p-2.5 text-xs"
                        >
                          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="shrink-0 rounded bg-[#e2c275]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#e2c275]">
                              {item.time}
                            </span>
                            <span className="min-w-0 break-words text-[11px] text-slate-400 [overflow-wrap:anywhere]">
                              {item.whyUseIt}
                            </span>
                          </div>
                          <p className="break-words text-slate-200 [overflow-wrap:anywhere]">
                            <span className="font-semibold text-sky-300">ภาพ: </span>
                            {item.visual}
                          </p>
                          <p className="mt-1 flex items-start gap-1 text-slate-300">
                            <Volume2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                              <span className="font-semibold text-emerald-300">เสียง: </span>
                              {item.audioCue}
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Retention Secrets */}
              {analysis.retentionSecrets?.length > 0 && (
                <div className="mt-4 border-t border-[#1d2231] pt-3">
                  <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    จุดแข็งที่ดึงคนดูอยู่ (Retention Notes)
                  </h5>
                  <ul className="flex flex-col gap-1.5 text-xs text-slate-300">
                    {analysis.retentionSecrets.map((sec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e2c275]" />
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{sec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Suggested New Glossary Terms */}
            {analysis.suggestedGlossary?.length > 0 && (
              <div className="min-w-0 rounded-2xl border border-[#1f2433] bg-[#11141d] p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-white">
                      พบคำศัพท์เฉพาะใหม่ ({analysis.suggestedGlossary.length} คำ)
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      เพิ่มเข้า Glossary ของ {project.name} เพื่อให้ ElevenLabs อ่านชัด
                    </p>
                  </div>
                  <button
                    onClick={handleAddSuggestedGlossary}
                    disabled={glossaryAdded}
                    className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      glossaryAdded
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-[#e2c275]/20 text-[#e2c275] hover:bg-[#e2c275] hover:text-[#0b0d12]"
                    }`}
                  >
                    {glossaryAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        เพิ่มแล้ว
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        เพิ่มทั้งหมด
                      </>
                    )}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.suggestedGlossary.map((g) => (
                    <span
                      key={g.source}
                      className="inline-flex max-w-full flex-wrap items-center gap-1 break-words rounded-md border border-[#252c40] bg-[#0a0c12] px-2 py-0.5 text-[11px] [overflow-wrap:anywhere]"
                    >
                      <span className="font-mono text-slate-300">{g.source}</span>
                      <span className="text-slate-600">→</span>
                      <span className="text-[#e2c275]">{g.th_tts}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: 4 Episode Ideas -> 1-Click Generate Spoken Script */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
            <div className="min-w-0 rounded-2xl border border-[#1f2433] bg-[#11141d] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-xs font-bold text-[#05180f]">
                    3
                  </span>
                  <h3 className="break-words text-sm font-semibold text-white">
                    เลือกไอเดียเพื่อสร้างสคริปต์พูด (เข้า Studio พร้อมส่ง ElevenLabs ทันที)
                  </h3>
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#252c40] bg-[#0a0c12] px-2.5 py-1.5 text-[11px] font-medium text-slate-200">
                  <input
                    type="checkbox"
                    checked={includeV3Tags}
                    onChange={(e) => setIncludeV3Tags(e.target.checked)}
                    className="accent-[#e2c275]"
                  />
                  แทรกแท็ก Eleven v3 อัตโนมัติ (40 แท็กทางการ)
                </label>
              </div>

              {generateError && (
                <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">{generateError}</span>
                </div>
              )}

              <div className="flex flex-col gap-3">
                {analysis.episodeIdeas?.map((idea, idx) => {
                  const keyTh = `${idea.id}_th`;
                  const keyEn = `${idea.id}_en`;
                  const isBusy = generatingKey !== null;

                  return (
                    <div
                      key={idea.id || idx}
                      className="min-w-0 rounded-xl border border-[#222738] bg-[#0a0c12] p-4 transition hover:border-[#343e59]"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              idea.format === "short"
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-emerald-500/15 text-emerald-300"
                            }`}
                          >
                            {idea.format === "short"
                              ? "9:16 Short (40–50s)"
                              : "16:9 YouTube Long (4–5m)"}
                          </span>
                          <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                            {idea.blueprintId}
                          </span>
                        </div>
                      </div>

                      <h4 className="break-words text-sm font-semibold text-white [overflow-wrap:anywhere]">
                        {idea.titleTh}
                      </h4>
                      <p className="break-words text-xs text-slate-400 [overflow-wrap:anywhere]">
                        {idea.titleEn}
                      </p>

                      <div className="mt-2.5 break-words rounded-lg border border-[#1d2333] bg-[#111521] px-3 py-2 text-xs text-[#f2dba0] [overflow-wrap:anywhere]">
                        <span className="font-semibold">Hook: </span>
                        {idea.hookIdeaTh}
                      </div>

                      <p className="mt-2 break-words text-xs leading-relaxed text-slate-300 [overflow-wrap:anywhere]">
                        {idea.angleSummary}
                      </p>
                      <p className="mt-1 break-words text-[11px] text-slate-500 [overflow-wrap:anywhere]">
                        ทำไมน่าทำ: {idea.whyItWorks}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#181d2b] pt-3">
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            handleGenerateScript({
                              key: keyTh,
                              ideaTitle: idea.titleTh,
                              ideaAngle: idea.angleSummary,
                              hookIdea: idea.hookIdeaTh,
                              format: idea.format,
                              blueprintId: idea.blueprintId,
                              lang: "th",
                            })
                          }
                          className="flex items-center gap-1.5 rounded-lg bg-[#e2c275] px-3.5 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f] disabled:opacity-50"
                        >
                          {generatingKey === keyTh ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              กำลังเขียนสคริปต์ TH...
                            </>
                          ) : generatedIdeaKeys.includes(keyTh) ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              สร้าง TH แล้ว (สร้างซ้ำ)
                            </>
                          ) : (
                            <>
                              สร้างสคริปต์พูด (TH)
                              <ArrowRight className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>

                        <button
                          disabled={isBusy}
                          onClick={() =>
                            handleGenerateScript({
                              key: keyEn,
                              ideaTitle: idea.titleEn,
                              ideaAngle: idea.angleSummary,
                              hookIdea: idea.hookIdeaTh,
                              format: idea.format,
                              blueprintId: idea.blueprintId,
                              lang: "en",
                            })
                          }
                          className="flex items-center gap-1.5 rounded-lg border border-[#2c3550] bg-[#171c2b] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-violet-400/60 hover:text-white disabled:opacity-50"
                        >
                          {generatingKey === keyEn ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Generating EN...
                            </>
                          ) : generatedIdeaKeys.includes(keyEn) ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              EN Generated (Redo)
                            </>
                          ) : (
                            <>
                              Generate Script (EN)
                              <ArrowRight className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Custom Angle Generator */}
              <div className="mt-4 rounded-xl border border-dashed border-[#2c3550] bg-[#0a0c12] p-4">
                <p className="mb-2 text-xs font-semibold text-slate-300">
                  หรือกำหนดมุมเล่าเรื่องเองจากเนื้อเรื่องที่เรียบเรียงไว้:
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="เช่น เจาะลึกความสัมพันธ์ของแฝดนักสืบแบบสั้น ๆ"
                    className="rounded-lg border border-[#222738] bg-[#11141d] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275] sm:col-span-6"
                  />
                  <select
                    value={customFormat}
                    onChange={(e) =>
                      setCustomFormat(e.target.value as ScriptFormat)
                    }
                    className="rounded-lg border border-[#222738] bg-[#11141d] px-2.5 py-2 text-xs text-white outline-none sm:col-span-2"
                  >
                    <option value="short">Short</option>
                    <option value="long">Long</option>
                  </select>
                  <select
                    value={customLang}
                    onChange={(e) => setCustomLang(e.target.value as ScriptLang)}
                    className="rounded-lg border border-[#222738] bg-[#11141d] px-2.5 py-2 text-xs text-white outline-none sm:col-span-2"
                  >
                    <option value="th">TH</option>
                    <option value="en">EN</option>
                  </select>
                  <button
                    disabled={generatingKey !== null || !customTitle.trim()}
                    onClick={() =>
                      handleGenerateScript({
                        key: "custom",
                        ideaTitle: customTitle.trim(),
                        ideaAngle: customTitle.trim(),
                        format: customFormat,
                        lang: customLang,
                      })
                    }
                    className="flex items-center justify-center gap-1 rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#e2c275] hover:text-[#0b0d12] disabled:opacity-40 sm:col-span-2"
                  >
                    {generatingKey === "custom" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      "สร้างเลย"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
