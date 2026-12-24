"use client";

import React from "react";
import { Check, ChevronDown, Loader2, Volume2 } from "lucide-react";
import type { StoryAnalysisResponse } from "@/app/api/analyze-story/route";
import type { RefineFactsResponse } from "@/app/api/refine-facts/route";
import type { GlossaryTerm } from "@/lib/types";

interface StorySummaryPanelProps {
  analysis: StoryAnalysisResponse;
  showStoryDetails: boolean;
  onToggleStoryDetails: () => void;
  mergingFacts: boolean;
  factsProposal: RefineFactsResponse | null;
  factsMergedDone: boolean;
  factsMergeError: string | null;
  onMergeStoryIntoFacts: () => void;
  onAcceptFactsProposal: (
    updatedFactsMarkdown: string,
    suggestedGlossary?: GlossaryTerm[]
  ) => void;
  onCancelFactsProposal: () => void;
  glossaryAdded: boolean;
  onAddSuggestedGlossary: () => void;
}

export default function StorySummaryPanel({
  analysis,
  showStoryDetails,
  onToggleStoryDetails,
  mergingFacts,
  factsProposal,
  factsMergedDone,
  factsMergeError,
  onMergeStoryIntoFacts,
  onAcceptFactsProposal,
  onCancelFactsProposal,
  glossaryAdded,
  onAddSuggestedGlossary,
}: StorySummaryPanelProps) {
  return (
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
            onClick={onMergeStoryIntoFacts}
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
                onClick={() =>
                  onAcceptFactsProposal(
                    factsProposal.updatedFactsMarkdown,
                    factsProposal.suggestedGlossary
                  )
                }
                className="rounded-lg bg-[#e2c275] px-3 py-1.5 font-semibold text-[#0b0d12] hover:bg-[#ecd291]"
              >
                บันทึกเข้า Facts
              </button>
              <button
                type="button"
                onClick={onCancelFactsProposal}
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
            onClick={onToggleStoryDetails}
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
                          <span className="text-[#8d97ab]">{item.whyUseIt}</span>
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
                    onClick={onAddSuggestedGlossary}
                    disabled={glossaryAdded}
                    className="text-xs font-medium text-[#e2c275] transition hover:text-[#ecd291] disabled:text-emerald-300"
                  >
                    {glossaryAdded ? "เพิ่มเข้า Glossary แล้ว ✓" : "+ เพิ่มทั้งหมด"}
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
  );
}
