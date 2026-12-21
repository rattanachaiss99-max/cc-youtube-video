"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Check,
  Download,
  ExternalLink,
  Globe,
  Loader2,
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
            sourceMode === "web_search"
              ? focusQuery.trim() || undefined
              : undefined,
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
        ? `อัปเดต Facts และเพิ่มคำอ่านใหม่ ${termCount} คำเรียบร้อยแล้ว`
        : "อัปเดต Facts เรียบร้อยแล้ว"
    );
    setProposal(null);
    setShowDraftPreview(false);
    setPatchUrl("");
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {/* AI Refine Section */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11141c] p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#f2f4f8]">
              อัปเดต Facts ด้วย AI
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#9aa3b5]">
              ผสานข้อมูลใหม่ ตัดข้อมูลเก่าที่หมดอายุ แยกข้อเท็จจริงกับทฤษฎี และคุมความยาวให้พอดี
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#0e1118] p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setSourceMode("web_search");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 font-medium transition ${
                sourceMode === "web_search"
                  ? "bg-white/10 text-[#f2f4f8]"
                  : "text-[#8d97ab] hover:text-[#f2f4f8]"
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              ค้นเว็บล่าสุด
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode("youtube_url");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 font-medium transition ${
                sourceMode === "youtube_url"
                  ? "bg-white/10 text-[#f2f4f8]"
                  : "text-[#8d97ab] hover:text-[#f2f4f8]"
              }`}
            >
              <Youtube className="h-3.5 w-3.5" />
              ลิงก์ YouTube
            </button>
          </div>
        </div>

        <form
          onSubmit={handleRunRefine}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          {sourceMode === "web_search" ? (
            <input
              type="text"
              value={focusQuery}
              onChange={(e) => setFocusQuery(e.target.value)}
              placeholder={`หัวข้อที่อยากค้นเพิ่ม (ไม่บังคับ) เช่น แพตช์ล่าสุด ตัวละครใหม่ของ ${project.name}`}
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0e1118] px-3.5 py-2.5 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none transition focus:border-[#e2c275]/70"
            />
          ) : (
            <div className="relative min-w-0 flex-1">
              <Youtube className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8d97ab]" />
              <input
                type="text"
                value={patchUrl}
                onChange={(e) => setPatchUrl(e.target.value)}
                placeholder="วางลิงก์ YouTube แพตช์ใหม่หรือตัวอย่างเกม"
                className="w-full rounded-lg border border-white/10 bg-[#0e1118] py-2.5 pl-10 pr-3.5 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none transition focus:border-[#e2c275]/70"
                required
              />
            </div>
          )}

          <button
            type="submit"
            disabled={
              loading || (sourceMode === "youtube_url" && !patchUrl.trim())
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#e2c275] px-4 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {sourceMode === "web_search"
                  ? "กำลังค้นและสรุป..."
                  : "กำลังวิเคราะห์คลิป..."}
              </>
            ) : sourceMode === "web_search" ? (
              "ค้นอัปเดตล่าสุด"
            ) : (
              "ดูคลิปและอัปเดต"
            )}
          </button>
        </form>

        {error && (
          <div className="mt-4 flex items-start gap-2 border-t border-white/[0.06] pt-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              {error}
            </span>
          </div>
        )}

        {savedNotice && (
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs text-emerald-300">
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0" />
              {savedNotice}
            </span>
            <button
              type="button"
              onClick={() => setSavedNotice(null)}
              aria-label="ปิดการแจ้งเตือน"
              className="rounded p-1 text-[#8d97ab] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {proposal && (
          <div className="mt-5 border-t border-white/[0.08] pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#f2f4f8]">
                สรุปการเปลี่ยนแปลง
                <span className="ml-2 text-xs font-normal tabular-nums text-[#8d97ab]">
                  {proposal.updatedFactsMarkdown.length.toLocaleString()} ตัวอักษร
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowDraftPreview((v) => !v)}
                className="text-xs text-[#e2c275] underline-offset-4 hover:underline"
              >
                {showDraftPreview ? "ซ่อนเนื้อหาเต็ม" : "ดูเนื้อหาใหม่ทั้งหมด"}
              </button>
            </div>

            <ul className="mb-4 space-y-1.5 text-sm text-[#c5ccda]">
              {proposal.changeSummary.map((line, i) => (
                <li
                  key={i}
                  className="min-w-0 break-words pl-3 [overflow-wrap:anywhere]"
                >
                  • {line}
                </li>
              ))}
            </ul>

            {proposal.suggestedGlossary.length > 0 && (
              <div className="mb-4 text-xs leading-relaxed text-[#9aa3b5]">
                <span className="font-medium text-[#f2f4f8]">
                  คำศัพท์ใหม่ {proposal.suggestedGlossary.length} คำ:{" "}
                </span>
                {proposal.suggestedGlossary.map((g, i) => (
                  <span key={g.source}>
                    {i > 0 && <span className="mx-1.5 text-[#4e5769]">·</span>}
                    <span className="font-mono text-[#d0d6e3]">{g.source}</span>
                    <span className="mx-1 text-[#687286]">→</span>
                    <span className="text-[#e2c275]">{g.th_tts}</span>
                  </span>
                ))}
              </div>
            )}

            {proposal.sources.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8d97ab]">
                <span>แหล่งอ้างอิง:</span>
                {proposal.sources.map((s, idx) => (
                  <a
                    key={idx}
                    href={s.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-[260px] items-center gap-1 truncate text-[#c5ccda] underline-offset-4 hover:text-[#e2c275] hover:underline"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{s.title}</span>
                  </a>
                ))}
              </div>
            )}

            {showDraftPreview && (
              <pre className="mb-4 max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-white/[0.08] bg-[#0e1118] p-4 font-mono text-xs leading-relaxed text-[#d0d6e3] [overflow-wrap:anywhere]">
                {proposal.updatedFactsMarkdown}
              </pre>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleApplyProposal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291]"
              >
                <Check className="h-3.5 w-3.5" />
                ยืนยันบันทึก Facts
                {proposal.suggestedGlossary.length > 0
                  ? ` (+${proposal.suggestedGlossary.length} คำศัพท์)`
                  : ""}
              </button>
              <button
                type="button"
                onClick={() => setProposal(null)}
                className="rounded-lg border border-white/10 px-4 py-2 text-xs text-[#9aa3b5] transition hover:bg-white/5 hover:text-[#f2f4f8]"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Facts Editor */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11141c] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#f2f4f8]">
              ข้อมูลจริงของเกม (Markdown)
            </h3>
            <p className="mt-1 text-xs text-[#9aa3b5]">
              Gemini จะอ่านข้อมูลนี้ทุกครั้งที่วิเคราะห์ลิงก์และเขียนสคริปต์
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span
              className={`text-xs tabular-nums ${
                overBudget ? "font-medium text-amber-300" : "text-[#8d97ab]"
              }`}
              title="แนะนำให้อยู่ไม่เกิน 6,000 ตัวอักษร เพื่อให้ส่งเข้า Gemini ได้ครบ"
            >
              {factsLen.toLocaleString()} / 6,000 ตัวอักษร
            </span>
            <button
              type="button"
              onClick={onExportFacts}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-[#c5ccda] transition hover:border-white/20 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              ดาวน์โหลด .md
            </button>
          </div>
        </div>
        <textarea
          rows={20}
          value={project.factsMarkdown}
          onChange={(e) => onSaveFacts(e.target.value)}
          className="w-full rounded-xl border border-white/[0.08] bg-[#0e1118] p-4 font-mono text-xs leading-relaxed text-[#e4e8f0] outline-none transition focus:border-[#e2c275]/60"
        />
      </section>
    </div>
  );
}
