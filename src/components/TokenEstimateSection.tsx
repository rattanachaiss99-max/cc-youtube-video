"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Loader2, RotateCcw, Sparkles } from "lucide-react";
import {
  estimateVideoTokens,
  formatCompactTokens,
  formatDurationLabel,
  getDurationFailureMessage,
  parseManualDurationInput,
  type DurationFailureReason,
  type GeminiTokenUsage,
} from "@/lib/tokenUsage";

interface Props {
  hasValidUrl: boolean;
  metaLoading: boolean;
  videoDurationSeconds?: number;
  durationSource: "auto" | "manual";
  durationFailureReason?: DurationFailureReason;
  estimatedTokens?: number;
  isLongVideo: boolean;
  lastUsage?: GeminiTokenUsage;
  confirmUnknownDuration: boolean;
  analyzing: boolean;
  onRetryLookup: () => void;
  onApplyManualDuration: (seconds: number) => void;
  onResetManualDuration: () => void;
  onConfirmProceedUnknown: () => void;
  onCancelConfirmUnknown: () => void;
}

const REF_5_MIN = estimateVideoTokens(5 * 60).totalEstimatedTokens;
const REF_10_MIN = estimateVideoTokens(10 * 60).totalEstimatedTokens;

export default function TokenEstimateSection({
  hasValidUrl,
  metaLoading,
  videoDurationSeconds,
  durationSource,
  durationFailureReason,
  estimatedTokens,
  isLongVideo,
  lastUsage,
  confirmUnknownDuration,
  analyzing,
  onRetryLookup,
  onApplyManualDuration,
  onResetManualDuration,
  onConfirmProceedUnknown,
  onCancelConfirmUnknown,
}: Props) {
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualText, setManualText] = useState("");
  const [showHighTokenTip, setShowHighTokenTip] = useState(false);

  useEffect(() => {
    if (!hasValidUrl) {
      setShowManualInput(false);
      setManualText("");
      setShowHighTokenTip(false);
    }
  }, [hasValidUrl]);

  const parsedSeconds = parseManualDurationInput(manualText);
  const liveManualEstimate = parsedSeconds
    ? estimateVideoTokens(parsedSeconds)
    : null;

  function submitManual() {
    if (!parsedSeconds) return;
    onApplyManualDuration(parsedSeconds);
    setShowManualInput(false);
    setManualText("");
  }

  // 1. After summarize finishes: show actual Gemini token usage
  if (lastUsage) {
    const breakdown = [
      `เข้า ${lastUsage.promptTokens.toLocaleString("en-US")}`,
      `ออก ${lastUsage.outputTokens.toLocaleString("en-US")}`,
    ];
    if (lastUsage.thinkingTokens > 0) {
      breakdown.push(`คิด ${lastUsage.thinkingTokens.toLocaleString("en-US")}`);
    }

    return (
      <section
        aria-label="ข้อมูลการใช้โทเคน"
        className="-mt-2 rounded-xl border border-white/[0.08] bg-[#10131b] px-4 py-3 text-xs tabular-nums"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-[#c5ccda]">
            ใช้จริง{" "}
            <span className="font-semibold text-[#f2f4f8]">
              {lastUsage.totalTokens.toLocaleString("en-US")}
            </span>{" "}
            โทเคน
            <span className="ml-2 text-[#7d879b]">
              ({breakdown.join(" · ")})
            </span>
          </p>
          {typeof videoDurationSeconds === "number" &&
            typeof estimatedTokens === "number" && (
              <p className="text-[11px] text-[#757f94]">
                เวลา {formatDurationLabel(videoDurationSeconds)} · เทียบ ~
                {formatCompactTokens(estimatedTokens)}
              </p>
            )}
        </div>
      </section>
    );
  }

  // 2. Idle state (no valid YouTube URL yet)
  if (!hasValidUrl) {
    return (
      <div className="-mt-3 px-1 text-[11px] leading-relaxed tabular-nums text-[#757f94]">
        <p>
          วิดีโอคิดราว ~18K โทเคน/นาที (เช่น 5 นาที ≈{" "}
          {formatCompactTokens(REF_5_MIN)} · 10 นาที ≈{" "}
          {formatCompactTokens(REF_10_MIN)})
        </p>
      </div>
    );
  }

  // 3. Loading duration
  if (metaLoading) {
    return (
      <section
        aria-label="ข้อมูลการใช้โทเคน"
        className="-mt-2 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#10131b] px-4 py-2.5 text-xs text-[#8d97ab]"
      >
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#e2c275]" />
        <span>กำลังเช็กความยาวคลิปเพื่อประเมินโทเคน...</span>
      </section>
    );
  }

  const inlineManualForm = showManualInput && (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
      <input
        type="text"
        aria-label="ระบุความยาวคลิป"
        value={manualText}
        onChange={(e) => setManualText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submitManual();
          } else if (e.key === "Escape") {
            setShowManualInput(false);
            setManualText("");
          }
        }}
        placeholder="เช่น 4 หรือ 3:30"
        autoFocus
        className="w-32 rounded-lg border border-white/10 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-[#f2f4f8] placeholder-[#687287] outline-none transition focus:border-[#e2c275]/60"
      />
      <button
        type="button"
        disabled={!parsedSeconds}
        onClick={submitManual}
        className="rounded-lg bg-[#e2c275] px-3 py-1.5 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] disabled:cursor-not-allowed disabled:opacity-40"
      >
        ใช้ค่านี้
      </button>
      <button
        type="button"
        onClick={() => {
          setShowManualInput(false);
          setManualText("");
        }}
        className="px-1.5 py-1 text-xs text-[#8d97ab] transition hover:text-[#f2f4f8]"
      >
        ยกเลิก
      </button>
      {liveManualEstimate ? (
        <span className="text-[11px] tabular-nums text-[#9aa3b5]">
          {formatDurationLabel(parsedSeconds!)} ≈{" "}
          {formatCompactTokens(liveManualEstimate.totalEstimatedTokens)} โทเคน
        </span>
      ) : manualText.trim() ? (
        <span className="text-[11px] text-rose-300">
          รูปแบบไม่ถูกต้อง (ลอง 4, 3:30 หรือ 90s)
        </span>
      ) : (
        <span className="text-[11px] text-[#757f94]">
          พิมพ์นาที เช่น 5 หรือ mm:ss
        </span>
      )}
    </div>
  );

  // 4. Duration known (auto-detected or manually entered)
  if (
    typeof videoDurationSeconds === "number" &&
    typeof estimatedTokens === "number"
  ) {
    return (
      <section
        aria-label="ข้อมูลการใช้โทเคน"
        className="-mt-2 rounded-xl border border-white/[0.06] bg-[#10131b] px-4 py-2.5 text-xs tabular-nums"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[#c5ccda]">
            <span>
              {durationSource === "manual" ? "เวลา (ระบุเอง)" : "เวลา"}{" "}
              <span className="font-medium text-[#f2f4f8]">
                {formatDurationLabel(videoDurationSeconds)}
              </span>
            </span>
            <span className="text-[#5c6578]" aria-hidden="true">
              ·
            </span>
            <span>~{formatCompactTokens(estimatedTokens)} โทเคน</span>
            {isLongVideo && (
              <span className="group relative ml-1 inline-flex items-center">
                <button
                  type="button"
                  aria-label="คลิปยาว ใช้โทเคนสูง"
                  aria-expanded={showHighTokenTip}
                  onClick={() => setShowHighTokenTip((prev) => !prev)}
                  onBlur={() => setShowHighTokenTip(false)}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-md text-amber-300 transition hover:bg-amber-400/10 focus:outline-none focus:ring-1 focus:ring-amber-300/50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </button>
                <span
                  role="tooltip"
                  className={`pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-48 -translate-x-1/2 rounded-lg border border-amber-400/25 bg-[#161a24] px-2.5 py-1.5 text-center text-[11px] leading-snug text-amber-100 shadow-xl transition ${
                    showHighTokenTip
                      ? "opacity-100"
                      : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                  }`}
                >
                  คลิปยาวเกิน 15 นาที — ใช้โทเคนสูง
                </span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#8d97ab]">
            <button
              type="button"
              onClick={() => {
                setShowManualInput((prev) => !prev);
                setManualText("");
              }}
              className="whitespace-nowrap underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
            >
              ปรับเวลา
            </button>
            {durationSource === "manual" && (
              <button
                type="button"
                onClick={onResetManualDuration}
                className="whitespace-nowrap underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
              >
                เช็กอัตโนมัติ
              </button>
            )}
          </div>
        </div>
        {inlineManualForm}
      </section>
    );
  }

  // 5. Duration unavailable: explain exact reason + manual override + reference + confirm guard
  return (
    <section
      aria-label="ข้อมูลการใช้โทเคน"
      className="-mt-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.04] px-4 py-3 text-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 space-y-1">
          <p className="flex items-center gap-1.5 font-medium text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{getDurationFailureMessage(durationFailureReason)}</span>
          </p>
          <p className="tabular-nums text-[11px] text-[#9aa3b5]">
            คิดราว ~18K โทเคน/นาที (เช่น 5 นาที ≈{" "}
            {formatCompactTokens(REF_5_MIN)} · 10 นาที ≈{" "}
            {formatCompactTokens(REF_10_MIN)})
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-[11px] text-[#c5ccda]">
          <button
            type="button"
            onClick={() => {
              setShowManualInput((prev) => !prev);
              onCancelConfirmUnknown();
            }}
            className="whitespace-nowrap font-medium text-[#e2c275] underline decoration-[#e2c275]/40 underline-offset-4 transition hover:text-[#ecd291]"
          >
            กรอกความยาวเอง
          </button>
          <button
            type="button"
            onClick={() => {
              onCancelConfirmUnknown();
              onRetryLookup();
            }}
            className="inline-flex items-center gap-1 whitespace-nowrap text-[#9aa3b5] underline decoration-white/15 underline-offset-4 transition hover:text-[#f2f4f8]"
          >
            <RotateCcw className="h-3 w-3" />
            ลองเช็กใหม่
          </button>
        </div>
      </div>

      {inlineManualForm}

      {confirmUnknownDuration && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-amber-400/15 pt-3">
          <p className="text-[11px] text-amber-100">
            ยังไม่ทราบความยาวคลิป — อาจใช้โทเคนสูงหากเป็นคลิปยาว ยืนยันสรุปต่อหรือไม่?
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={analyzing}
              onClick={onConfirmProceedUnknown}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2c275] px-3 py-1.5 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              ยืนยันสรุปต่อ
            </button>
            <button
              type="button"
              onClick={onCancelConfirmUnknown}
              className="px-2 py-1 text-xs text-[#9aa3b5] transition hover:text-[#f2f4f8]"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
