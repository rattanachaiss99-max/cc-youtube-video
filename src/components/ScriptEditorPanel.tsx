"use client";

import React from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Languages,
  Plus,
  SmilePlus,
  Trash2,
} from "lucide-react";
import AudioTagPicker from "@/components/AudioTagPicker";
import AutoResizeTextarea from "@/components/AutoResizeTextarea";
import { downloadTextFile } from "@/lib/download";
import { serializeScriptToMarkdown } from "@/lib/ttsEngine";
import type {
  GameScript,
  ScriptBeat,
  TtsConversionResult,
} from "@/lib/types";

interface ScriptEditorPanelProps {
  script: GameScript;
  ttsResult: TtsConversionResult | null;
  mobileVisible: boolean;
  showLibrary: boolean;
  expandedBeatIds: Record<string, boolean>;
  onChangeExpandedBeatIds: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  expandedBeatCueIds: Record<string, boolean>;
  onChangeExpandedBeatCueIds: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  openTagPickerBeatId: string | null;
  onChangeOpenTagPickerBeatId: React.Dispatch<
    React.SetStateAction<string | null>
  >;
  beatTextareaRefs: React.MutableRefObject<
    Record<string, HTMLTextAreaElement | null>
  >;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
  onUpdateTitle: (title: string) => void;
  onUpdateBeat: (
    beatId: string,
    field: keyof ScriptBeat,
    value: string
  ) => void;
  onInsertTagIntoBeat: (beatId: string, spoken: string, tag: string) => void;
  onAddBeat: () => void;
  onDeleteBeat: (beatId: string) => void;
}

export default function ScriptEditorPanel({
  script,
  ttsResult,
  mobileVisible,
  showLibrary,
  expandedBeatIds,
  onChangeExpandedBeatIds,
  expandedBeatCueIds,
  onChangeExpandedBeatCueIds,
  openTagPickerBeatId,
  onChangeOpenTagPickerBeatId,
  beatTextareaRefs,
  copiedKey,
  onCopy,
  onUpdateTitle,
  onUpdateBeat,
  onInsertTagIntoBeat,
  onAddBeat,
  onDeleteBeat,
}: ScriptEditorPanelProps) {
  return (
    <section
      className={`${
        mobileVisible ? "flex" : "hidden"
      } min-w-0 flex-col gap-4 lg:flex ${
        showLibrary ? "lg:col-span-5" : "lg:col-span-7"
      }`}
    >
      {/* Script Title & Quiet Meta/Controls Header */}
      <div className="border-b border-white/[0.08] pb-3.5">
        <p
          className={`mb-1 text-xs font-medium ${
            script.isCustom ? "text-[#e2c275]" : "text-[#8d97ab]"
          }`}
        >
          {script.isCustom ? "สร้างเอง" : "ตัวอย่าง"}
        </p>
        <AutoResizeTextarea
          minRows={1}
          aria-label="ชื่อสคริปต์"
          value={script.title}
          onChange={(e) => onUpdateTitle(e.target.value)}
          className="w-full rounded-lg border border-transparent bg-transparent py-0.5 text-lg font-semibold leading-snug text-[#f2f4f8] outline-none transition hover:border-white/10 focus:border-[#e2c275]/50 focus:bg-[#11141c] focus:px-2"
        />

        <div className="mt-2 flex items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#9aa3b5]">
            <Languages className="h-3.5 w-3.5 shrink-0 text-[#8d97ab]" />
            <span>{script.lang === "th" ? "ไทย" : "อังกฤษ"}</span>
          </span>

          {script.beats.length > 1 &&
            (() => {
              const allExpanded = script.beats.every(
                (b) => expandedBeatIds[b.id]
              );
              return (
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, boolean> = {};
                    if (!allExpanded) {
                      for (const b of script.beats) {
                        next[b.id] = true;
                      }
                    }
                    onChangeExpandedBeatIds(next);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      allExpanded ? "rotate-180" : "-rotate-90"
                    }`}
                  />
                  {allExpanded ? "ยุบทุกท่อน" : "ขยายทุกท่อน"}
                </button>
              );
            })()}
        </div>
      </div>

      {/* Beats List */}
      <div className="flex min-w-0 flex-col gap-3">
        {script.beats.map((beat, idx) => {
          const convertedBeat = ttsResult?.beats[idx];
          const isCollapsed = !expandedBeatIds[beat.id];
          const isCueExpanded = Boolean(expandedBeatCueIds[beat.id]);
          const hasVisual = Boolean(beat.visual.trim());
          const hasOnScreen = Boolean(beat.onScreen.trim());
          const cueCount = (hasVisual ? 1 : 0) + (hasOnScreen ? 1 : 0);

          if (isCollapsed) {
            return (
              <button
                key={beat.id}
                type="button"
                aria-expanded={false}
                onClick={() =>
                  onChangeExpandedBeatIds((prev) => ({
                    ...prev,
                    [beat.id]: true,
                  }))
                }
                className="flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#11141c] px-4 py-3 text-left transition hover:border-white/15 hover:bg-[#151925]"
              >
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#e2c275]">
                    {beat.heading}
                  </span>
                  {convertedBeat && (
                    <span className="mt-0.5 block tabular-nums text-xs text-[#8d97ab]">
                      {convertedBeat.stats.chars.toLocaleString()} ตัวอักษร ·{" "}
                      {convertedBeat.stats.formattedRange}
                    </span>
                  )}
                </div>
                <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 text-[#8d97ab]" />
              </button>
            );
          }

          return (
            <div
              key={beat.id}
              className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#11141c] p-4 transition focus-within:border-[#e2c275]/45"
            >
              {/* Beat Header Row */}
              <div className="flex items-start justify-between gap-2">
                <input
                  type="text"
                  aria-label="ชื่อท่อน"
                  value={beat.heading}
                  onChange={(e) =>
                    onUpdateBeat(beat.id, "heading", e.target.value)
                  }
                  className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-[#e2c275] outline-none"
                />
                <button
                  type="button"
                  aria-expanded={true}
                  aria-label={`ยุบท่อน ${beat.heading}`}
                  onClick={() =>
                    onChangeExpandedBeatIds((prev) => ({
                      ...prev,
                      [beat.id]: false,
                    }))
                  }
                  className="shrink-0 rounded-md p-1 text-[#8d97ab] transition hover:bg-white/[0.05] hover:text-[#e2c275]"
                >
                  <ChevronDown className="h-4 w-4 transition-transform" />
                </button>
              </div>

              {/* Quiet metadata & actions row */}
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8d97ab]">
                <span className="tabular-nums">
                  {convertedBeat
                    ? `${convertedBeat.stats.chars.toLocaleString()} ตัวอักษร · ${convertedBeat.stats.formattedRange}`
                    : ""}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeOpenTagPickerBeatId((prev) =>
                        prev === beat.id ? null : beat.id
                      )
                    }
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition ${
                      openTagPickerBeatId === beat.id
                        ? "font-medium text-[#e2c275]"
                        : "hover:text-[#f2f4f8]"
                    }`}
                  >
                    <SmilePlus className="h-3.5 w-3.5" />
                    แท็ก TTS
                  </button>
                  {convertedBeat && (
                    <button
                      type="button"
                      onClick={() =>
                        onCopy(convertedBeat.text, `beat-${beat.id}`)
                      }
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition hover:text-[#f2f4f8]"
                    >
                      {copiedKey === `beat-${beat.id}` ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span className="text-emerald-300">คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          คัดลอกท่อนนี้
                        </>
                      )}
                    </button>
                  )}
                  {script.beats.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteBeat(beat.id)}
                      aria-label="ลบท่อนนี้"
                      className="shrink-0 transition hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <AutoResizeTextarea
                ref={(el) => {
                  beatTextareaRefs.current[beat.id] = el;
                }}
                minRows={3}
                value={beat.spoken}
                onChange={(e) =>
                  onUpdateBeat(beat.id, "spoken", e.target.value)
                }
                placeholder="เขียนบทพูดสำหรับท่อนนี้... ใช้ ... เพื่อเว้นจังหวะ หรือกดแท็ก TTS"
                className="mt-3 w-full rounded-xl bg-[#0e1118]/90 p-3.5 text-sm leading-relaxed text-[#f2f4f8] placeholder-[#687286] outline-none ring-1 ring-white/[0.04] transition focus:ring-[#e2c275]/55"
              />

              {openTagPickerBeatId === beat.id && (
                <AudioTagPicker
                  onInsertTag={(tag) =>
                    onInsertTagIntoBeat(beat.id, beat.spoken, tag)
                  }
                  onClose={() => onChangeOpenTagPickerBeatId(null)}
                />
              )}

              {/* Collapsible secondary cues matching main-page disclosure pattern */}
              <div className="mt-3 border-t border-white/[0.06] pt-2.5">
                <button
                  type="button"
                  aria-expanded={isCueExpanded}
                  onClick={() =>
                    onChangeExpandedBeatCueIds((prev) => ({
                      ...prev,
                      [beat.id]: !prev[beat.id],
                    }))
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-lg py-0.5 text-left transition hover:text-[#f2f4f8]"
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-medium text-[#9aa3b5]">
                      {isCueExpanded
                        ? "ซ่อนโน้ตตัดต่อ"
                        : "ดูโน้ตตัดต่อเพิ่มเติม"}
                    </span>
                    {!isCueExpanded && (
                      <span className="mt-0.5 block truncate text-[11px] tabular-nums text-[#6f798d]">
                        {cueCount > 0
                          ? [
                              hasVisual ? `ภาพ: ${beat.visual.trim()}` : null,
                              hasOnScreen
                                ? `ข้อความขึ้นจอ: ${beat.onScreen.trim()}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")
                          : "ยังไม่ได้ใส่ภาพประกอบ / ข้อความขึ้นจอ"}
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#7d879b] transition-transform ${
                      isCueExpanded ? "rotate-180 text-[#e2c275]" : ""
                    }`}
                  />
                </button>

                {isCueExpanded && (
                  <div className="mt-2.5 flex flex-col gap-2.5">
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-[#7d879b]">
                        ภาพประกอบ
                      </span>
                      <AutoResizeTextarea
                        minRows={1}
                        value={beat.visual}
                        onChange={(e) =>
                          onUpdateBeat(beat.id, "visual", e.target.value)
                        }
                        placeholder="อธิบายภาพหรือช็อตที่ใช้คู่กับท่อนนี้"
                        className="w-full rounded-lg bg-[#0e1118]/90 px-2.5 py-2 text-xs leading-relaxed text-[#e4e8f0] placeholder-[#5e687c] outline-none ring-1 ring-white/[0.05] transition focus:ring-[#e2c275]/50"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-[#7d879b]">
                        ข้อความขึ้นจอ
                      </span>
                      <AutoResizeTextarea
                        minRows={1}
                        value={beat.onScreen}
                        onChange={(e) =>
                          onUpdateBeat(beat.id, "onScreen", e.target.value)
                        }
                        placeholder="คำสั้นๆ หรือหัวข้อที่ขึ้นบนหน้าจอ"
                        className="w-full rounded-lg bg-[#0e1118]/90 px-2.5 py-2 text-xs leading-relaxed text-[#e4e8f0] placeholder-[#5e687c] outline-none ring-1 ring-white/[0.05] transition focus:ring-[#e2c275]/50"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddBeat}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 py-3 text-xs font-medium text-[#9aa3b5] transition hover:border-[#e2c275]/50 hover:text-[#e2c275]"
        >
          <Plus className="h-4 w-4" />
          เพิ่มท่อนใหม่
        </button>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `${script.id}.md`,
                serializeScriptToMarkdown(script),
                "text/markdown;charset=utf-8"
              )
            }
            className="inline-flex items-center gap-1.5 text-xs text-[#8d97ab] underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
          >
            <Download className="h-3.5 w-3.5" />
            ดาวน์โหลดทั้งเรื่อง (.md)
          </button>
        </div>
      </div>
    </section>
  );
}
