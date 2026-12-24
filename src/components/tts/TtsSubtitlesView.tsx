"use client";

import React from "react";
import { Check, ChevronDown, Copy, Download } from "lucide-react";
import { downloadTextFile } from "@/lib/download";
import type { SubtitleExportResult } from "@/lib/ttsEngine";
import type { GameScript } from "@/lib/types";

interface TtsSubtitlesViewProps {
  script: GameScript;
  subtitleResult: SubtitleExportResult;
  expanded: boolean;
  onSetExpanded: (value: boolean) => void;
  onToggleExpanded: () => void;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
}

export default function TtsSubtitlesView({
  script,
  subtitleResult,
  expanded,
  onSetExpanded,
  onToggleExpanded,
  copiedKey,
  onCopy,
}: TtsSubtitlesViewProps) {
  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onCopy(subtitleResult.cleanText, "subtitles-clean")}
          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] active:scale-[0.99]"
        >
          {copiedKey === "subtitles-clean" ? (
            <>
              <Check className="h-4 w-4 shrink-0" />
              <span className="truncate">คัดลอกข้อความซับแล้ว</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 shrink-0" />
              <span className="truncate">คัดลอกข้อความซับสะอาด</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadTextFile(`${script.id}.srt`, subtitleResult.srtText)
          }
          aria-label="ดาวน์โหลดไฟล์ .srt"
          title="ดาวน์โหลด .srt"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-white"
        >
          <Download className="h-4 w-4" />
          <span className="font-mono">.srt</span>
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-xs leading-relaxed text-[#8d97ab]">
          คงคำสะกดจริงและตัด{" "}
          <span className="font-mono text-[#c5ccda]">[แท็ก]</span> แล้ว
        </p>

        {subtitleResult.cues.length > 2 && (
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
            {expanded ? "ซ่อนเนื้อหา" : "ดูทั้งหมด"}
          </button>
        )}
      </div>

      <div className="divide-y divide-white/[0.06] overflow-x-hidden rounded-xl bg-[#0e1118] px-3.5 py-1.5 ring-1 ring-white/[0.06] sm:px-4 lg:max-h-[48vh] lg:overflow-y-auto">
        {subtitleResult.cues.length === 0 ? (
          <p className="py-3 text-xs text-[#7d879b]">
            เริ่มพิมพ์บทพูดด้านซ้ายเพื่อสร้างรายการซับไตเติ้ล
          </p>
        ) : (
          <>
            {(expanded
              ? subtitleResult.cues
              : subtitleResult.cues.slice(0, 2)
            ).map((cue) => (
              <div key={cue.index} className="py-2.5 first:pt-2 last:pb-2">
                <div className="mb-0.5 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[#8d97ab]">
                  <span className="text-[#e2c275]">
                    {String(cue.index).padStart(2, "0")}
                  </span>
                  <span>
                    {cue.startLabel.slice(3, 8)} → {cue.endLabel.slice(3, 8)}
                  </span>
                </div>
                <p className="break-words text-sm leading-snug text-[#f2f4f8] [overflow-wrap:anywhere]">
                  {cue.text}
                </p>
              </div>
            ))}
            {!expanded && subtitleResult.cues.length > 2 && (
              <button
                type="button"
                onClick={() => onSetExpanded(true)}
                className="block w-full py-2.5 text-left text-[11px] font-medium text-[#8d97ab] transition hover:text-[#e2c275]"
              >
                แตะเพื่อดูอีก {subtitleResult.cues.length - 2} บรรทัด
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
