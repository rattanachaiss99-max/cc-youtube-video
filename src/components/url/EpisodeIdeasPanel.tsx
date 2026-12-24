"use client";

import React from "react";
import { AlertCircle, ArrowRight, Check, Loader2 } from "lucide-react";
import type { StoryAnalysisResponse } from "@/app/api/analyze-story/route";
import type { BlueprintId, ScriptFormat, ScriptLang } from "@/lib/types";

interface EpisodeIdeasPanelProps {
  ideas: StoryAnalysisResponse["episodeIdeas"];
  includeTtsTags: boolean;
  onChangeIncludeTtsTags: (value: boolean) => void;
  generateError: string | null;
  generatingKey: string | null;
  generatedIdeaKeys: string[];
  selectedIdeaIndex: number;
  onSelectIdeaIndex: (index: number) => void;
  onGenerateScript: (params: {
    key: string;
    ideaTitle: string;
    ideaAngle: string;
    hookIdea?: string;
    format: ScriptFormat;
    blueprintId?: BlueprintId;
    lang: ScriptLang;
  }) => void;
}

export default function EpisodeIdeasPanel({
  ideas,
  includeTtsTags,
  onChangeIncludeTtsTags,
  generateError,
  generatingKey,
  generatedIdeaKeys,
  selectedIdeaIndex,
  onSelectIdeaIndex,
  onGenerateScript,
}: EpisodeIdeasPanelProps) {
  const safeIdx = ideas.length > 0 ? Math.min(selectedIdeaIndex, ideas.length - 1) : 0;
  const activeIdea = ideas[safeIdx];
  const keyTh = activeIdea ? `${activeIdea.id}_th` : "";
  const keyEn = activeIdea ? `${activeIdea.id}_en` : "";
  const isBusy = generatingKey !== null;

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
      <section className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#11141c] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#f2f4f8]">
            เลือกไอเดียเพื่อสร้างสคริปต์
          </h3>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#9aa3b5]">
            <input
              type="checkbox"
              checked={includeTtsTags}
              onChange={(e) => onChangeIncludeTtsTags(e.target.checked)}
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

        {activeIdea && (
          <div>
            {/* Compact 01–04 Selector */}
            <div
              role="tablist"
              aria-label="รายการไอเดีย 1 ถึง 4"
              className="divide-y divide-white/[0.06] border-y border-white/[0.08]"
            >
              {ideas.map((idea, idx) => {
                const selected = idx === safeIdx;
                const hasTh = generatedIdeaKeys.includes(`${idea.id}_th`);
                const hasEn = generatedIdeaKeys.includes(`${idea.id}_en`);
                const done = hasTh || hasEn;

                return (
                  <button
                    key={idea.id || idx}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onSelectIdeaIndex(idx)}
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
                      <span>{idea.format === "short" ? "Short" : "Long"}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Single Detail View for Selected Idea */}
            <article role="tabpanel" className="pt-4">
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
                    onGenerateScript({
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
                    onGenerateScript({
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
        )}
      </section>
    </div>
  );
}
