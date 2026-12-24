"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Download,
  Loader2,
  Lock,
  Volume2,
} from "lucide-react";
import { downloadTextFile } from "@/lib/download";
import { formatCompactTokens, type TtsTokenEstimate } from "@/lib/tokenUsage";
import {
  GEMINI_TTS_MODELS,
  GEMINI_TTS_VOICES,
  type GeminiTtsModel,
  type GeminiTtsVoice,
} from "@/lib/ttsTags";
import type {
  ChannelConfig,
  GameScript,
  TtsConversionResult,
} from "@/lib/types";
import type { TtsAudioEntry } from "../TtsOutputPanel";

interface TtsFullScriptViewProps {
  script: GameScript;
  ttsResult: TtsConversionResult;
  fullTtsEstimate: TtsTokenEstimate | null;
  guardrailCheck: { over: boolean; label: string } | null;
  channelConfig: ChannelConfig;
  isVoiceLocked: boolean;
  onUpdateVoiceProfile: (
    patch: Partial<ChannelConfig["voiceProfile"]>
  ) => void;
  ttsEnabled: boolean;
  showVoiceSelector: boolean;
  onToggleVoiceSelector: () => void;
  keepTtsTags: boolean;
  onChangeKeepTtsTags: (value: boolean) => void;
  showOutputDetails: boolean;
  onToggleOutputDetails: () => void;
  expanded: boolean;
  onSetExpanded: (value: boolean) => void;
  onToggleExpanded: () => void;
  ttsGeneratingKey: string | null;
  ttsError: string | null;
  fullAudio?: TtsAudioEntry;
  onGenerateTts: (text: string, key: string) => void;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
  onOpenSettings: () => void;
}

export default function TtsFullScriptView({
  script,
  ttsResult,
  fullTtsEstimate,
  guardrailCheck,
  channelConfig,
  isVoiceLocked,
  onUpdateVoiceProfile,
  ttsEnabled,
  showVoiceSelector,
  onToggleVoiceSelector,
  keepTtsTags,
  onChangeKeepTtsTags,
  showOutputDetails,
  onToggleOutputDetails,
  expanded,
  onSetExpanded,
  onToggleExpanded,
  ttsGeneratingKey,
  ttsError,
  fullAudio,
  onGenerateTts,
  copiedKey,
  onCopy,
  onOpenSettings,
}: TtsFullScriptViewProps) {
  const activeVoiceId =
    script.lang === "en"
      ? channelConfig.voiceProfile.enVoice ?? "Kore"
      : channelConfig.voiceProfile.thVoice ?? "Kore";
  const activeModelId =
    channelConfig.voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts";
  const activeVoice =
    GEMINI_TTS_VOICES.find((v) => v.id === activeVoiceId) ??
    GEMINI_TTS_VOICES[0];
  const activeModel =
    GEMINI_TTS_MODELS.find((m) => m.id === activeModelId) ??
    GEMINI_TTS_MODELS[0];
  const isSelectorExpanded = showVoiceSelector && ttsEnabled && !isVoiceLocked;

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={
            !ttsEnabled ||
            !ttsResult.fullText ||
            ttsGeneratingKey === `${script.id}:full`
          }
          title={
            !ttsEnabled
              ? "ปิดใช้งานชั่วคราว (เปิดสวิตช์สร้างเสียง AI ด้านบนเพื่อใช้งาน)"
              : "สร้างเสียง Gemini TTS เต็มเรื่อง"
          }
          onClick={() => onGenerateTts(ttsResult.fullText, `${script.id}:full`)}
          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/[0.08] disabled:text-[#7d879b]"
        >
          {ttsGeneratingKey === `${script.id}:full` ? (
            <>
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span className="truncate">กำลังสร้างเสียง...</span>
            </>
          ) : !ttsEnabled ? (
            <>
              <Volume2 className="h-4 w-4 shrink-0" />
              <span className="truncate">ปิดสร้างเสียง (กันโทเคนเกิน)</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4 shrink-0" />
              <span className="truncate">สร้างเสียง Gemini TTS</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => onCopy(ttsResult.fullText, "full-tts")}
          aria-label="คัดลอกข้อความ"
          title="คัดลอกข้อความ (Ctrl/Cmd + Shift + C)"
          className="shrink-0 rounded-xl border border-white/10 p-2.5 text-[#c5ccda] transition hover:border-[#e2c275]/50 hover:text-[#e2c275]"
        >
          {copiedKey === "full-tts" ? (
            <Check className="h-4 w-4 text-emerald-400" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadTextFile(`${script.id}_tts.txt`, ttsResult.fullText)
          }
          aria-label="ดาวน์โหลดไฟล์ .txt"
          title="ดาวน์โหลด .txt"
          className="shrink-0 rounded-xl border border-white/10 p-2.5 text-[#c5ccda] transition hover:border-white/25 hover:text-white"
        >
          <Download className="h-4 w-4" />
        </button>
      </div>

      {/* Compact Voice / Model summary row + expandable selectors */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 text-xs">
          <button
            type="button"
            disabled={!ttsEnabled || isVoiceLocked}
            aria-expanded={isSelectorExpanded}
            title={
              isVoiceLocked
                ? "ล็อกตามหน้าตั้งค่าเสียง — กดลิงก์ตั้งค่าเสียงด้านบนเพื่อแก้ไข"
                : undefined
            }
            onClick={onToggleVoiceSelector}
            className="inline-flex min-w-0 items-center gap-1.5 text-left text-[#c5ccda] transition hover:text-[#e2c275] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span className="truncate font-medium text-[#e4e8f0]">
              {activeVoice.label}
            </span>
            <span className="text-[#4e5769]" aria-hidden="true">
              ·
            </span>
            <span className="truncate text-[#9aa3b5]">
              {activeModel.shortLabel}
            </span>
            {isVoiceLocked ? (
              <Lock
                className="h-3 w-3 shrink-0 text-[#8d97ab]"
                aria-hidden="true"
              />
            ) : (
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#8d97ab] transition-transform ${
                  isSelectorExpanded ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            )}
          </button>

          {fullTtsEstimate && fullTtsEstimate.totalEstimatedTokens > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums text-[11px] text-[#8d97ab]">
              <span>
                ~{formatCompactTokens(fullTtsEstimate.totalEstimatedTokens)}{" "}
                โทเคน
              </span>
              {fullTtsEstimate.isHighTtsUsage && (
                <span
                  title="บทพูดยาว — อาจใช้โทเคนสูงในเวอร์ชันฟรี แนะนำสร้างทีละท่อน"
                  aria-label="บทพูดยาว อาจใช้โทเคนสูงในเวอร์ชันฟรี"
                  className="inline-flex cursor-help items-center text-amber-300"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </span>
              )}
            </span>
          )}
        </div>

        {isSelectorExpanded && (
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/[0.08] bg-[#0e1118] p-2.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[11px] text-[#8d97ab]">
              <span>เสียงผู้บรรยาย</span>
              <select
                aria-label="เลือกเสียงผู้บรรยาย"
                value={activeVoiceId}
                onChange={(e) => {
                  const nextVoice = e.target.value as GeminiTtsVoice;
                  onUpdateVoiceProfile(
                    script.lang === "en"
                      ? { enVoice: nextVoice }
                      : { thVoice: nextVoice }
                  );
                }}
                className="w-full rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#e4e8f0] outline-none transition focus:border-[#e2c275]/60"
              >
                {GEMINI_TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#11141c]">
                    เสียง {v.label} ({v.hintTh})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[#8d97ab]">
              <span>โมเดลเสียง</span>
              <select
                aria-label="เลือกโมเดลเสียง"
                value={activeModelId}
                onChange={(e) =>
                  onUpdateVoiceProfile({
                    ttsModel: e.target.value as GeminiTtsModel,
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#e4e8f0] outline-none transition focus:border-[#e2c275]/60"
              >
                {GEMINI_TTS_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#11141c]">
                    {m.shortLabel}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {!ttsEnabled && (
        <p className="text-[11px] text-[#8d97ab]">
          ปิดปุ่มใช้โทเคนไว้ชั่วคราว — คัดลอกและดาวน์โหลด .txt/.md ยังใช้ได้ปกติ
        </p>
      )}

      {/* Inline Error */}
      {ttsError && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          {ttsError}
        </div>
      )}

      {/* Generated Full Audio Player */}
      {fullAudio && (
        <div className="rounded-xl border border-[#e2c275]/25 bg-[#0e1118] p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-[#9aa3b5]">
            <span>
              เสียง{" "}
              <span className="font-medium text-[#f2f4f8]">
                {fullAudio.voice}
              </span>
              {fullAudio.usage && (
                <span className="ml-2 tabular-nums text-[#7d879b]">
                  · {fullAudio.usage.totalTokens.toLocaleString("en-US")} โทเคน
                </span>
              )}
            </span>
            <a
              href={fullAudio.url}
              download={`${script.id}.wav`}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-[#e2c275] underline decoration-[#e2c275]/40 underline-offset-4 transition hover:text-[#ecd291]"
            >
              <Download className="h-3 w-3" />
              ดาวน์โหลด .wav
            </a>
          </div>
          <audio controls src={fullAudio.url} className="h-9 w-full" />
        </div>
      )}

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

        {ttsResult.fullText && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={onToggleExpanded}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                expanded ? "rotate-180" : "-rotate-90"
              }`}
            />
            {expanded ? "ซ่อนเนื้อหา" : "ดูเนื้อหาทั้งหมด"}
          </button>
        )}
      </div>

      {ttsResult.fullText ? (
        expanded ? (
          <div className="overflow-x-hidden whitespace-pre-wrap break-words rounded-xl bg-[#0e1118] p-3.5 text-sm leading-relaxed text-[#f2f4f8] ring-1 ring-white/[0.06] [overflow-wrap:anywhere] sm:p-4 lg:max-h-[52vh] lg:overflow-y-auto">
            {ttsResult.fullText}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onSetExpanded(true)}
            className="block w-full rounded-xl bg-[#0e1118] p-3.5 text-left ring-1 ring-white/[0.06] transition hover:ring-white/[0.14] sm:p-4"
          >
            <p className="line-clamp-3 break-words text-sm leading-relaxed text-[#c5ccda] [overflow-wrap:anywhere]">
              {ttsResult.fullText}
            </p>
            <span className="mt-2 block text-[11px] font-medium text-[#8d97ab]">
              แตะเพื่อขยายเนื้อหาทั้งหมด
            </span>
          </button>
        )
      ) : (
        <div className="rounded-xl bg-[#0e1118] p-3.5 text-sm leading-relaxed text-[#7d879b] ring-1 ring-white/[0.06] sm:p-4">
          เริ่มพิมพ์บทพูดด้านซ้ายเพื่อเตรียมสร้างเสียงด้วย Gemini TTS
        </div>
      )}

      {(ttsResult.detectedTtsTags.length > 0 ||
        ttsResult.appliedTerms.length > 0 ||
        (guardrailCheck && !guardrailCheck.over)) && (
        <div className="border-t border-white/[0.06] pt-3">
          <button
            type="button"
            aria-expanded={showOutputDetails}
            onClick={onToggleOutputDetails}
            className="flex w-full items-center justify-between gap-3 rounded-lg py-0.5 text-left transition hover:text-[#f2f4f8]"
          >
            <div className="min-w-0">
              <span className="block text-xs font-medium text-[#c5ccda]">
                {showOutputDetails
                  ? "ซ่อนรายละเอียดการแปลงเสียง"
                  : "ดูรายละเอียดการแปลงเสียง"}
              </span>
              {!showOutputDetails && (
                <span className="mt-0.5 block truncate text-[11px] tabular-nums text-[#7d879b]">
                  {[
                    ttsResult.appliedTerms.length > 0
                      ? `คำอ่านกิมมิค ${ttsResult.appliedTerms.length} คำ`
                      : null,
                    ttsResult.detectedTtsTags.length > 0
                      ? `แท็ก TTS ${ttsResult.detectedTtsTags.length} ตัว`
                      : null,
                    guardrailCheck && !guardrailCheck.over
                      ? guardrailCheck.label
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#8d97ab] transition-transform ${
                showOutputDetails ? "rotate-180 text-[#e2c275]" : ""
              }`}
            />
          </button>

          {showOutputDetails && (
            <div className="mt-3 flex flex-col gap-3">
              {guardrailCheck && !guardrailCheck.over && (
                <div className="flex items-center justify-between gap-2 text-xs text-[#8d97ab]">
                  <span>{guardrailCheck.label}</span>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="shrink-0 text-[#9aa3b5] underline underline-offset-4 hover:text-[#e2c275]"
                  >
                    แก้เกณฑ์
                  </button>
                </div>
              )}

              {ttsResult.detectedTtsTags.length > 0 && (
                <p className="text-xs leading-relaxed text-[#8d97ab]">
                  <span className="text-[#c5ccda]">
                    แท็ก TTS ({ttsResult.detectedTtsTags.length}):{" "}
                  </span>
                  {keepTtsTags
                    ? ttsResult.detectedTtsTags.join(" · ")
                    : "ตัดออกอัตโนมัติสำหรับโหมด Lite"}
                </p>
              )}

              {ttsResult.appliedTerms.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-medium text-[#9aa3b5]">
                    คำอ่านที่แปลงตามกิมมิค ({ttsResult.appliedTerms.length})
                  </p>
                  <div className="flex max-h-28 flex-wrap gap-x-3 gap-y-1.5 overflow-y-auto text-xs leading-relaxed text-[#8d97ab]">
                    {ttsResult.appliedTerms.map((item) => (
                      <span
                        key={item.source}
                        className="inline-flex items-baseline gap-1 whitespace-nowrap"
                      >
                        <span className="text-[#c5ccda]">{item.source}</span>
                        <span className="text-[#687286]">→</span>
                        <span className="text-[#e2c275]">{item.target}</span>
                        {item.count > 1 && (
                          <span className="tabular-nums text-[#7d879b]">
                            ×{item.count}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
