"use client";

import React from "react";
import { Check, ChevronDown, Copy, Download, Loader2, Volume2 } from "lucide-react";
import { estimateTtsTokens, formatCompactTokens } from "@/lib/tokenUsage";
import type { GameScript, TtsConversionResult } from "@/lib/types";
import type { TtsAudioEntry } from "../TtsOutputPanel";

interface TtsBeatsViewProps {
  script: GameScript;
  ttsResult: TtsConversionResult;
  isVoiceLocked: boolean;
  ttsEnabled: boolean;
  keepTtsTags: boolean;
  onChangeKeepTtsTags: (value: boolean) => void;
  expandedOutputBeatIds: Record<string, boolean>;
  onChangeExpandedOutputBeatIds: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  ttsGeneratingKey: string | null;
  ttsError: string | null;
  ttsAudioMap: Record<string, TtsAudioEntry>;
  onGenerateTts: (text: string, key: string) => void;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
}

export default function TtsBeatsView({
  script,
  ttsResult,
  isVoiceLocked,
  ttsEnabled,
  keepTtsTags,
  onChangeKeepTtsTags,
  expandedOutputBeatIds,
  onChangeExpandedOutputBeatIds,
  ttsGeneratingKey,
  ttsError,
  ttsAudioMap,
  onGenerateTts,
  copiedKey,
  onCopy,
}: TtsBeatsViewProps) {
  const allExpanded = ttsResult.beats.every((b) => expandedOutputBeatIds[b.id]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <label
          title={
            isVoiceLocked
              ? "ล็อกตามหน้าตั้งค่าเสียง — ปลดล็อกได้ที่ตั้งค่าเสียง"
              : undefined
          }
          className={`inline-flex items-center gap-2 text-xs text-[#9aa3b5] transition ${
            isVoiceLocked
              ? "cursor-not-allowed opacity-55"
              : "cursor-pointer hover:text-[#e4e8f0]"
          }`}
        >
          <input
            type="checkbox"
            disabled={isVoiceLocked}
            checked={keepTtsTags}
            onChange={(e) => onChangeKeepTtsTags(e.target.checked)}
            className="accent-[#e2c275] disabled:cursor-not-allowed"
          />
          เก็บแท็ก TTS
        </label>

        {ttsResult.beats.length > 1 && (
          <button
            type="button"
            onClick={() => {
              const next: Record<string, boolean> = {};
              if (!allExpanded) {
                for (const b of ttsResult.beats) {
                  next[b.id] = true;
                }
              }
              onChangeExpandedOutputBeatIds(next);
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                allExpanded ? "rotate-180" : "-rotate-90"
              }`}
            />
            {allExpanded ? "ยุบทุกท่อน" : "ขยายทุกท่อน"}
          </button>
        )}
      </div>

      {!ttsEnabled && (
        <p className="text-[11px] text-[#8d97ab]">
          ปิดปุ่มสร้างเสียงทีละท่อนไว้ชั่วคราว — คัดลอกท่อนยังใช้ได้ปกติ
        </p>
      )}

      {ttsError && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          {ttsError}
        </div>
      )}

      <div className="flex flex-col gap-2.5 lg:max-h-[56vh] lg:overflow-y-auto lg:pr-1">
        {ttsResult.beats.map((b) => {
          const isExpanded = Boolean(expandedOutputBeatIds[b.id]);
          const isCopied = copiedKey === `panel-${b.id}`;
          const audioKey = `${script.id}:${b.id}`;
          const beatAudio = ttsAudioMap[audioKey];
          return (
            <div
              key={b.id}
              className="rounded-xl border border-white/[0.08] bg-[#11141c] transition hover:border-white/[0.14] lg:bg-[#0e1118]"
            >
              <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    onChangeExpandedOutputBeatIds((prev) => ({
                      ...prev,
                      [b.id]: !prev[b.id],
                    }))
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#8d97ab] transition-transform ${
                      isExpanded ? "rotate-180 text-[#e2c275]" : "-rotate-90"
                    }`}
                  />
                  <span className="truncate text-xs font-semibold text-[#e2c275]">
                    {b.heading}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={
                      !ttsEnabled ||
                      !b.text.trim() ||
                      ttsGeneratingKey === audioKey
                    }
                    onClick={() => onGenerateTts(b.text, audioKey)}
                    aria-label={
                      !ttsEnabled
                        ? "ปิดใช้งานสร้างเสียงท่อนนี้"
                        : "สร้างเสียงท่อนนี้"
                    }
                    title={
                      !ttsEnabled
                        ? "ปิดใช้งานชั่วคราวเพื่อกันโทเคนเกิน"
                        : `สร้างเสียง Gemini TTS ท่อนนี้ (~${formatCompactTokens(
                            estimateTtsTokens(b.text, script.lang)
                              .totalEstimatedTokens
                          )} โทเคน)`
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#e2c275]/35 bg-[#e2c275]/10 px-2 py-1 text-[11px] font-medium text-[#e2c275] transition hover:bg-[#e2c275]/20 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.04] disabled:text-[#7d879b] disabled:opacity-60"
                  >
                    {ttsGeneratingKey === audioKey ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                    <span className="hidden sm:inline">เสียง</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy(b.text, `panel-${b.id}`)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#e4e8f0] transition hover:border-[#e2c275]/50 hover:text-[#e2c275]"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span className="tabular-nums">
                          คัดลอก · {b.stats.chars}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {beatAudio && (
                <div className="border-t border-white/[0.06] bg-[#0b0d12]/60 px-3.5 py-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#8d97ab]">
                    <span>
                      เสียง {beatAudio.voice}
                      {beatAudio.usage && (
                        <span className="ml-2 tabular-nums text-[#7d879b]">
                          ·{" "}
                          {beatAudio.usage.totalTokens.toLocaleString("en-US")}{" "}
                          โทเคน
                        </span>
                      )}
                    </span>
                    <a
                      href={beatAudio.url}
                      download={`${script.id}_${b.id}.wav`}
                      className="inline-flex items-center gap-1 text-[#e2c275] hover:underline"
                    >
                      <Download className="h-3 w-3" />
                      .wav
                    </a>
                  </div>
                  <audio controls src={beatAudio.url} className="h-8 w-full" />
                </div>
              )}

              {isExpanded ? (
                <p className="border-t border-white/[0.06] px-3.5 py-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#f2f4f8] [overflow-wrap:anywhere]">
                  {b.text || (
                    <span className="text-[#7d879b]">
                      ยังไม่มีข้อความในท่อนนี้
                    </span>
                  )}
                </p>
              ) : (
                b.text && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExpandedOutputBeatIds((prev) => ({
                        ...prev,
                        [b.id]: true,
                      }))
                    }
                    className="block w-full px-3.5 pb-3 pt-0 text-left"
                  >
                    <p className="line-clamp-2 break-words pl-5 text-xs leading-relaxed text-[#9aa3b5] [overflow-wrap:anywhere]">
                      {b.text}
                    </p>
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
