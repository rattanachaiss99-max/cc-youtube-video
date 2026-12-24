"use client";

import React from "react";
import { getRecommendedTagsForTone } from "@/lib/ttsTags";

export const CUSTOM_TONE_VALUE = "__custom__";

export const TONE_OPTIONS = [
  {
    label: "เกมเมอร์สายไกด์ — กระชับ ฉับไว",
    shortLabel: "เกมเมอร์",
    value:
      "เกมเมอร์สายไกด์ กระชับ ฉับไว เข้าประเด็นเร็ว (Fast-paced Gamer Guide)",
  },
  {
    label: "นักสืบเล่าเรื่อง — ลึกลับ น่าติดตาม",
    shortLabel: "นักสืบ",
    value: "นักสืบเล่าเรื่อง โทนลึกลับ น่าติดตาม (Detective Mystery Storytelling)",
  },
  {
    label: "เล่าข่าว / รีวิว — สนุก เป็นกันเอง",
    shortLabel: "เล่าข่าว",
    value:
      "เล่าข่าว/รีวิว สนุก เป็นกันเอง เหมือนเพื่อนเล่าให้ฟัง (Casual Fun Gamer)",
  },
  {
    label: "กำหนดโทนเอง...",
    shortLabel: "กำหนดเอง",
    value: CUSTOM_TONE_VALUE,
  },
];

interface UrlToneDrawerProps {
  toneStyle: string;
  customTone: string;
  onChangeToneStyle: (value: string) => void;
  onChangeCustomTone: (value: string) => void;
  onClose: () => void;
}

export default function UrlToneDrawer({
  toneStyle,
  customTone,
  onChangeToneStyle,
  onChangeCustomTone,
  onClose,
}: UrlToneDrawerProps) {
  const effectiveToneStyle =
    toneStyle === CUSTOM_TONE_VALUE
      ? customTone.trim() || TONE_OPTIONS[0].value
      : toneStyle;
  const recommendedToneTags = getRecommendedTagsForTone(effectiveToneStyle);

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#11141c] p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#e4e8f0]">
          การเล่า &amp; แท็ก TTS
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-[#8d97ab] transition hover:text-[#f2f4f8]"
        >
          ปิด
        </button>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <label
            htmlFor="tone-select"
            className="shrink-0 text-xs text-[#8d97ab]"
          >
            สไตล์การเล่า
          </label>
          <select
            id="tone-select"
            value={toneStyle}
            onChange={(e) => onChangeToneStyle(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] outline-none transition focus:border-[#e2c275]/70 sm:max-w-[320px]"
          >
            {TONE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value} className="bg-[#11141c]">
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {toneStyle === CUSTOM_TONE_VALUE && (
          <input
            type="text"
            aria-label="ระบุโทนสคริปต์เอง"
            value={customTone}
            onChange={(e) => onChangeCustomTone(e.target.value)}
            placeholder="เช่น กวนๆ เป็นกันเอง เหมือนสตรีมเมอร์ หรือ ดราม่าจริงจัง"
            className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none transition focus:border-[#e2c275]/70 sm:max-w-[440px]"
          />
        )}

        <p className="text-xs leading-relaxed text-[#7d879b]">
          แท็กอารมณ์ที่จับคู่กับโทนนี้:{" "}
          <span className="font-mono text-[#c5ccda]">
            {recommendedToneTags.slice(0, 5).join(" · ")}
          </span>
        </p>
      </div>
    </div>
  );
}
