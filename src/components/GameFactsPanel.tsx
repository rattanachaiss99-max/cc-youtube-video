"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Check,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Sparkles,
  X,
  Youtube,
} from "lucide-react";
import type { RefineFactsResponse } from "@/app/api/refine-facts/route";
import type { GameProject, GlossaryTerm } from "@/lib/types";

interface Props {
  project: GameProject;
  onSaveFacts: (nextFacts: string, newGlossaryTerms?: GlossaryTerm[]) => void;
  onExportFacts: () => void;
}

export default function GameFactsPanel({
  project,
  onSaveFacts,
  onExportFacts,
}: Props) {
  const [sourceMode, setSourceMode] = useState<"web_search" | "youtube_url">(
    "web_search"
  );
  const [focusQuery, setFocusQuery] = useState("");
  const [patchUrl, setPatchUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<RefineFactsResponse | null>(null);
  const [showDraftPreview, setShowDraftPreview] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const factsLen = project.factsMarkdown.trim().length;
  const overBudget = factsLen > 5800;

  async function handleRunRefine(e: React.FormEvent) {
    e.preventDefault();
    if (sourceMode === "youtube_url" && !patchUrl.trim()) return;

    setLoading(true);
    setError(null);
    setProposal(null);
    setSavedNotice(null);

    try {
      let clientKey: string | undefined;
      try {
        clientKey =
          localStorage.getItem("game_voice_studio_gemini_key_v1") || undefined;
      } catch {
        // ignore
      }

      const res = await fetch("/api/refine-facts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: sourceMode,
          gameName: project.name,
          existingFacts: project.factsMarkdown,
          existingGlossaryTerms: project.glossary.map((g) => g.source),
          focusQuery:
            sourceMode === "web_search" ? focusQuery.trim() || undefined : undefined,
          youtubeUrl:
            sourceMode === "youtube_url" ? patchUrl.trim() : undefined,
          apiKey: clientKey,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        result?: RefineFactsResponse;
      };

      if (!res.ok || data.error || !data.result) {
        throw new Error(data.error || "อัปเดต Facts ไม่สำเร็จ");
      }

      setProposal(data.result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "อัปเดต Facts ไม่สำเร็จ"
      );
    } finally {
      setLoading(false);
    }
  }

  function handleApplyProposal() {
    if (!proposal) return;
    onSaveFacts(proposal.updatedFactsMarkdown, proposal.suggestedGlossary);
    const termCount = proposal.suggestedGlossary.length;
    setSavedNotice(
      termCount > 0
        ? `อัปเดต Facts เป็นโครงสร้าง 3 ชั้นล่าสุด + เติมคำอ่าน Glossary ใหม่ ${termCount} คำเรียบร้อย!`
        : "อัปเดต Facts เป็นโครงสร้าง 3 ชั้นล่าสุดเรียบร้อย!"
    );
    setProposal(null);
    setShowDraftPreview(false);
    setPatchUrl("");
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* AI Smart Refine & Auto-Update Box */}
      <div className="min-w-0 rounded-2xl border border-[#e2c275]/30 bg-gradient-to-r from-[#161a25] to-[#11141d] p-4 sm:p-5">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 shrink-0 text-[#e2c275]" />
              AI ขัดเกลา & อัปเดต Facts อัตโนมัติ (โครงสร้าง 3 ชั้น)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              ผสานข้อมูลใหม่ + ตัดข้อมูลหมดอายุ + แยก [Confirmed] กับ [Theory] + คุมความยาวไม่ให้บวม
            </p>
          </div>

          <div className="flex shrink-0 rounded-xl border border-[#222738] bg-[#090b10] p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setSourceMode("web_search");
                setError(null);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
                sourceMode === "web_search"
                  ? "bg-[#e2c275] text-[#0b0d12]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Live Search เว็บ
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode("youtube_url");
                setError(null);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
                sourceMode === "youtube_url"
                  ? "bg-[#e2c275] text-[#0b0d12]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Youtube className="h-3.5 w-3.5" />
              ลิงก์แพตช์ YouTube
            </button>
          </div>
        </div>

        <form
          onSubmit={handleRunRefine}
          className="flex flex-col gap-2 sm:flex-row"
        >
          {sourceMode === "web_search" ? (
            <input
              type="text"
              value={focusQuery}
              onChange={(e) => setFocusQuery(e.target.value)}
              placeholder={`โฟกัสเพิ่มเติม (ไม่บังคับ) เช่น แพตช์ล่าสุด, แบนเนอร์ใหม่, ตัวละครใหม่ของ ${project.name}`}
              className="min-w-0 flex-1 rounded-xl border border-[#283045] bg-[#090b10] px-3 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
            />
          ) : (
            <div className="relative min-w-0 flex-1">
              <Youtube className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-rose-400" />
              <input
                type="text"
                value={patchUrl}
                onChange={(e) => setPatchUrl(e.target.value)}
                placeholder="วางลิงก์ YouTube แพตช์ใหม่ / Trailer / Dev Stream"
                className="w-full rounded-xl border border-[#283045] bg-[#090b10] py-2.5 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
                required
              />
            </div>
          )}

          <button
            type="submit"
            disabled={
              loading || (sourceMode === "youtube_url" && !patchUrl.trim())
            }
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2.5 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {sourceMode === "web_search"
                  ? "กำลังค้นเว็บ & ขัดเกลา..."
                  : "กำลังดูคลิป & ผสานข้อมูล..."}
              </>
            ) : sourceMode === "web_search" ? (
              <>
                <Globe className="h-4 w-4" />
                เช็กอัปเดตล่าสุดจากเว็บ
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                ดูคลิป & อัปเดต Facts
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              {error}
            </span>
          </div>
        )}

        {savedNotice && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0" />
              {savedNotice}
            </span>
            <button
              type="button"
              onClick={() => setSavedNotice(null)}
              className="p-0.5 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 10-Second Human Review Proposal Card */}
        {proposal && (
          <div className="mt-4 min-w-0 rounded-xl border border-emerald-500/35 bg-[#0a0f14] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-300">
                พร้อมอัปเดต Facts (ตรวจสอบสรุปก่อนบันทึก — {proposal.updatedFactsMarkdown.length.toLocaleString()} chars)
              </span>
              <button
                type="button"
                onClick={() => setShowDraftPreview((v) => !v)}
                className="text-[11px] text-sky-300 underline hover:text-sky-200"
              >
                {showDraftPreview ? "ซ่อนเนื้อหาเต็ม" : "ดูเนื้อหา Facts ใหม่ทั้งหมด"}
              </button>
            </div>

            <ul className="mb-3 flex flex-col gap-1 text-xs text-slate-200">
              {proposal.changeSummary.map((line, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                    {line}
                  </span>
                </li>
              ))}
            </ul>

            {proposal.suggestedGlossary.length > 0 && (
              <div className="mb-3">
                <p className="mb-1 text-[11px] text-slate-400">
                  คำศัพท์ใหม่ที่จะเติมเข้า Glossary ({proposal.suggestedGlossary.length} คำ):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {proposal.suggestedGlossary.map((g) => (
                    <span
                      key={g.source}
                      className="inline-flex items-center gap-1 rounded-md border border-[#252c40] bg-[#111521] px-2 py-0.5 text-[11px]"
                    >
                      <span className="font-mono text-slate-300">{g.source}</span>
                      <span className="text-slate-600">→</span>
                      <span className="text-[#e2c275]">{g.th_tts}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {proposal.sources.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500">แหล่งอ้างอิง:</span>
                {proposal.sources.map((s, idx) => (
                  <a
                    key={idx}
                    href={s.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-[220px] items-center gap-1 truncate rounded border border-[#222a3f] bg-[#111521] px-2 py-0.5 text-sky-300 hover:border-sky-400/50"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{s.title}</span>
                  </a>
                ))}
              </div>
            )}

            {showDraftPreview && (
              <pre className="mb-3 max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-[#222738] bg-[#090b10] p-3 font-mono text-[11px] leading-relaxed text-slate-200 [overflow-wrap:anywhere]">
                {proposal.updatedFactsMarkdown}
              </pre>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleApplyProposal}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-[#04170e] transition hover:bg-emerald-300"
              >
                <Check className="h-4 w-4" />
                ยืนยันบันทึก Facts
                {proposal.suggestedGlossary.length > 0
                  ? ` (+ เติม ${proposal.suggestedGlossary.length} คำศัพท์)`
                  : ""}
              </button>
              <button
                type="button"
                onClick={() => setProposal(null)}
                className="rounded-lg border border-[#2a3147] px-3 py-2 text-xs text-slate-300 hover:text-white"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Facts Editor */}
      <div className="min-w-0 rounded-2xl border border-[#1f2433] bg-[#11141d] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              ข้อมูลจริงของเกม (Game Facts & Lore)
            </h3>
            <p className="text-xs text-slate-400">
              Gemini จะอ่านข้อมูลในช่องนี้ทุกครั้งที่วิเคราะห์ลิงก์และเขียนสคริปต์ในขั้น 1
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                overBudget
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-[#252c40] bg-[#090b10] text-slate-400"
              }`}
              title="แนะนำคุมให้อยู่ไม่เกิน 6,000 ตัวอักษร เพื่อให้ส่งเข้า Prompt Gemini ได้ครบทุกบรรทัด"
            >
              {factsLen.toLocaleString()} / 6,000 chars
            </span>
            <button
              type="button"
              onClick={onExportFacts}
              className="flex items-center gap-1.5 rounded-lg border border-[#283045] bg-[#171b26] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
            >
              <Download className="h-3.5 w-3.5" />
              Export facts.md
            </button>
          </div>
        </div>
        <textarea
          rows={22}
          value={project.factsMarkdown}
          onChange={(e) => onSaveFacts(e.target.value)}
          className="w-full rounded-xl border border-[#222738] bg-[#090b10] p-4 font-mono text-xs leading-relaxed text-slate-200 outline-none focus:border-[#e2c275]/60"
        />
      </div>
    </div>
  );
}
