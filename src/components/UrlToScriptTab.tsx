"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpenText,
  Check,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Wand2,
  Youtube,
} from "lucide-react";
import type { StoryAnalysisResponse } from "@/app/api/analyze-story/route";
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

interface Props {
  project: GameProject;
  channelConfig: ChannelConfig;
  onAddGlossaryTerms: (terms: GlossaryTerm[]) => void;
  onScriptGenerated: (script: GameScript) => void;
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
  onScriptGenerated,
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
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<StoryAnalysisResponse | null>(null);
  const [glossaryAdded, setGlossaryAdded] = useState(false);

  // Step 3: Script generation per idea
  const [toneStyle, setToneStyle] = useState(TONE_OPTIONS[0]);
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);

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

  async function handleAnalyzeStory() {
    if (transcript.trim().length < 40) {
      setAnalyzeError(
        "กรุณาดึงซับจากลิงก์ YouTube หรือวางข้อความ Transcript อย่างน้อย 1 ย่อหน้าก่อนครับ"
      );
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
          transcriptExcerpt: transcript.slice(0, 12000),
          factsMarkdown: project.factsMarkdown,
          channelConfig,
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
        status: "scripting",
        blueprintId: params.blueprintId,
        referenceUrl: urlInput.trim() || undefined,
        targetDuration: data.script.targetDuration,
        tone: data.script.tone,
        elevenLabsPreset: formatVoicePreset(channelConfig, params.format),
        beats: data.script.beats,
        isCustom: true,
      };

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

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      {/* Top Step Progress & Gemini Key Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2c275]/30 bg-gradient-to-r from-[#171b26] to-[#11141d] p-4">
        <div>
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-[#e2c275]" />
            <h2 className="text-sm font-semibold text-white sm:text-base">
              URL → เรียบเรียงเนื้อเรื่อง → สคริปต์พูด ({project.name})
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            วางลิงก์ YouTube (หรือวาง Transcript) → ให้ Gemini เรียบเรียงเนื้อเรื่อง + แตก 4 ไอเดียตอน → กดสร้างสคริปต์พูดเข้า Studio ทันที
          </p>
        </div>

        <div className="flex items-center gap-2">
          {serverKeyConfigured ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              Gemini Env พร้อมใช้ ({geminiModel})
            </span>
          ) : (
            <button
              onClick={() => setShowKeyInput((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {clientApiKey ? "ใช้ Gemini Key ในเบราว์เซอร์ ✓" : "ตั้งค่า Gemini API Key"}
            </button>
          )}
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
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#22293d] bg-[#0b0e15] px-3.5 py-2 text-xs">
            <div>
              <span className="font-semibold text-white">{videoTitle}</span>
              {videoAuthor && (
                <span className="ml-2 text-slate-400">by {videoAuthor}</span>
              )}
            </div>
            {transcript && (
              <span className="font-mono text-[11px] text-emerald-400">
                ดึง Transcript แล้ว ({transcript.length.toLocaleString()} chars)
              </span>
            )}
          </div>
        )}

        {fetchWarning && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{fetchWarning}</span>
          </div>
        )}

        {fetchError && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        <textarea
          rows={6}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="ซับไตเติลจาก YouTube จะปรากฏที่นี่อัตโนมัติ (หรือคุณสามารถวาง Transcript / ผลถอดฉากจาก Cardboard AI / เนื้อข่าวเกม ลงช่องนี้ตรง ๆ ได้เลย)"
          className="w-full resize-y rounded-xl border border-[#222738] bg-[#090b10] p-3 font-mono text-xs leading-relaxed text-slate-200 placeholder-slate-600 outline-none focus:border-[#e2c275]/60"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>โทนสคริปต์พูด:</span>
            <select
              value={toneStyle}
              onChange={(e) => setToneStyle(e.target.value)}
              className="rounded-lg border border-[#252c40] bg-[#090b10] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-[#e2c275]"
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
            disabled={analyzing || transcript.trim().length < 40}
            className="flex items-center gap-2 rounded-xl bg-[#e2c275] px-5 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#edd28f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Gemini กำลังเรียบเรียงเนื้อเรื่อง & แตกไอเดีย...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                เรียบเรียงเนื้อเรื่อง & เสนอ 4 ไอเดียตอน
              </>
            )}
          </button>
        </div>

        {analyzeError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{analyzeError}</span>
          </div>
        )}
      </div>

      {/* STEP 2 & 3: Compiled Story + Episode Idea Cards */}
      {analysis && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Compiled Story + Timeline + New Glossary */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-5">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-400 text-xs font-bold text-[#07111d]">
                  2
                </span>
                <h3 className="text-sm font-semibold text-white">
                  เนื้อเรื่องที่เรียบเรียงแล้ว
                </h3>
              </div>

              <h4 className="mb-2 text-base font-semibold text-[#e2c275]">
                {analysis.storyTitle}
              </h4>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200 sm:text-sm">
                {analysis.storySummary}
              </p>

              {/* Timeline */}
              {analysis.timeline?.length > 0 && (
                <div className="mt-4 border-t border-[#1d2231] pt-3">
                  <h5 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <BookOpenText className="h-3.5 w-3.5 text-sky-400" />
                    ลำดับเหตุการณ์ / โครงสร้างเรื่อง
                  </h5>
                  <div className="flex flex-col gap-2">
                    {analysis.timeline.map((item, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-[#1f2536] bg-[#0a0c12] p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#e2c275]">
                            {item.time}
                          </span>
                          <span className="text-xs font-semibold text-white">
                            {item.phase}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          {item.summary}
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
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e2c275]" />
                        <span>{sec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Suggested New Glossary Terms */}
            {analysis.suggestedGlossary?.length > 0 && (
              <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div>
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
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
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
                      className="inline-flex items-center gap-1 rounded-md border border-[#252c40] bg-[#0a0c12] px-2 py-0.5 text-[11px]"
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
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-xs font-bold text-[#05180f]">
                    3
                  </span>
                  <h3 className="text-sm font-semibold text-white">
                    เลือกไอเดียเพื่อสร้างสคริปต์พูด (เข้า Studio พร้อมส่ง ElevenLabs ทันที)
                  </h3>
                </div>
              </div>

              {generateError && (
                <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{generateError}</span>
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
                      className="rounded-xl border border-[#222738] bg-[#0a0c12] p-4 transition hover:border-[#343e59]"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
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

                      <h4 className="text-sm font-semibold text-white">
                        {idea.titleTh}
                      </h4>
                      <p className="text-xs text-slate-400">{idea.titleEn}</p>

                      <div className="mt-2.5 rounded-lg border border-[#1d2333] bg-[#111521] px-3 py-2 text-xs text-[#f2dba0]">
                        <span className="font-semibold">Hook: </span>
                        {idea.hookIdeaTh}
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-slate-300">
                        {idea.angleSummary}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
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
