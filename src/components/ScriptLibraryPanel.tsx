"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import type { GameScript, ScriptFormat, ScriptLang } from "@/lib/types";

interface ScriptLibraryPanelProps {
  scripts: GameScript[];
  selectedScriptId?: string;
  previewStats: Map<string, { chars: number; formattedRange: string }>;
  langFilter: "all" | ScriptLang;
  onChangeLangFilter: (value: "all" | ScriptLang) => void;
  formatFilter: "all" | ScriptFormat;
  onChangeFormatFilter: (value: "all" | ScriptFormat) => void;
  sampleScriptsCount: number;
  showSampleScripts: boolean;
  onToggleSampleScripts: (checked: boolean) => void;
  onSelectScript: (scriptId: string) => void;
  onDeleteScript: (scriptId: string) => void;
}

export default function ScriptLibraryPanel({
  scripts,
  selectedScriptId,
  previewStats,
  langFilter,
  onChangeLangFilter,
  formatFilter,
  onChangeFormatFilter,
  sampleScriptsCount,
  showSampleScripts,
  onToggleSampleScripts,
  onSelectScript,
  onDeleteScript,
}: ScriptLibraryPanelProps) {
  return (
    <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-[76px] lg:col-span-3">
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="กรองตามภาษา"
          value={langFilter}
          onChange={(e) =>
            onChangeLangFilter(e.target.value as "all" | ScriptLang)
          }
          className="rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#c5ccda] outline-none focus:border-[#e2c275]/60"
        >
          <option value="all">ทุกภาษา</option>
          <option value="th">ไทย</option>
          <option value="en">อังกฤษ</option>
        </select>
        <select
          aria-label="กรองตามรูปแบบ"
          value={formatFilter}
          onChange={(e) =>
            onChangeFormatFilter(e.target.value as "all" | ScriptFormat)
          }
          className="rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#c5ccda] outline-none focus:border-[#e2c275]/60"
        >
          <option value="all">ทุกรูปแบบ</option>
          <option value="short">9:16 สั้น</option>
          <option value="long">16:9 ยาว</option>
        </select>
      </div>

      {sampleScriptsCount > 0 && (
        <label className="flex cursor-pointer items-center gap-2 px-1 text-xs text-[#8d97ab] transition hover:text-[#c5ccda]">
          <input
            type="checkbox"
            checked={showSampleScripts}
            onChange={(e) => onToggleSampleScripts(e.target.checked)}
            className="accent-[#e2c275]"
          />
          <span className="tabular-nums">
            รวมสคริปต์ตัวอย่าง ({sampleScriptsCount})
          </span>
        </label>
      )}

      <div className="flex max-h-[68vh] flex-col divide-y divide-white/[0.06] overflow-y-auto pr-1">
        {scripts.map((script) => {
          const isSelected = selectedScriptId === script.id;
          const stats = previewStats.get(script.id);
          return (
            <div
              key={script.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectScript(script.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectScript(script.id);
                }
              }}
              className={`cursor-pointer px-3 py-3 transition first:pt-2 ${
                isSelected
                  ? "rounded-xl bg-[#161a26]"
                  : "hover:bg-white/[0.03]"
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-xs text-[#8d97ab]">
                <span className="truncate">
                  {script.lang.toUpperCase()} ·{" "}
                  {script.format === "short" ? "9:16" : "16:9"}
                  <span className="mx-1.5 text-[#4e5769]" aria-hidden="true">
                    ·
                  </span>
                  {script.isCustom ? (
                    <span className="text-[#e2c275]">สร้างเอง</span>
                  ) : (
                    <span className="text-[#8d97ab]">ตัวอย่าง</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteScript(script.id);
                  }}
                  aria-label="ลบสคริปต์"
                  className="shrink-0 rounded p-1 text-[#7d879b] opacity-60 transition hover:bg-white/5 hover:text-rose-400 hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p
                className={`line-clamp-2 break-words text-xs leading-relaxed [overflow-wrap:anywhere] ${
                  isSelected
                    ? "font-semibold text-[#e2c275]"
                    : "font-medium text-[#e4e8f0]"
                }`}
              >
                {script.title}
              </p>
              {stats && (
                <div className="mt-1.5 flex items-center gap-2 text-xs tabular-nums text-[#7d879b]">
                  <span>{stats.chars.toLocaleString()} ตัวอักษร</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.formattedRange}</span>
                </div>
              )}
            </div>
          );
        })}
        {scripts.length === 0 && (
          <p className="py-8 text-center text-xs text-[#8d97ab]">
            ไม่พบสคริปต์ตามตัวกรองที่เลือก
          </p>
        )}
      </div>
    </aside>
  );
}
