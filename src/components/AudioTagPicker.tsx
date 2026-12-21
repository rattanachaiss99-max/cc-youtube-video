"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import {
  ELEVENLABS_V3_TAG_CATEGORIES,
  type TagCategoryKey,
} from "@/lib/elevenLabsTags";

interface Props {
  onInsertTag: (tag: string) => void;
  onClose?: () => void;
}

export default function AudioTagPicker({ onInsertTag, onClose }: Props) {
  const [activeCat, setActiveCat] = useState<TagCategoryKey>("emotion");

  const currentCat =
    ELEVENLABS_V3_TAG_CATEGORIES.find((c) => c.key === activeCat) ??
    ELEVENLABS_V3_TAG_CATEGORIES[0];

  return (
    <div className="mt-3 border-t border-white/[0.08] pt-3">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#9aa3b5]">
          แทรกแท็กเสียง Eleven v3 ตรงเคอร์เซอร์
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#7d879b] transition hover:bg-white/5 hover:text-[#f2f4f8]"
            aria-label="ปิดตัวเลือกแท็ก"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="no-scrollbar mb-3 flex items-center gap-4 overflow-x-auto border-b border-white/[0.06]">
        {ELEVENLABS_V3_TAG_CATEGORIES.map((cat) => {
          const active = cat.key === activeCat;
          return (
            <button
              type="button"
              key={cat.key}
              onClick={() => setActiveCat(cat.key)}
              className={`shrink-0 whitespace-nowrap border-b-2 pb-2 text-xs font-medium transition ${
                active
                  ? "border-[#e2c275] text-[#f2f4f8]"
                  : "border-transparent text-[#7d879b] hover:text-[#c5ccda]"
              }`}
            >
              {cat.labelTh}
              <span className="ml-1 tabular-nums opacity-60">
                {cat.tags.length}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {currentCat.tags.map((item) => (
          <button
            type="button"
            key={item.tag}
            onClick={() => onInsertTag(item.tag)}
            title={item.hintTh}
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0e1118] px-2.5 py-1.5 text-left text-xs transition hover:border-[#e2c275]/50 hover:text-[#f2f4f8] active:scale-[0.98]"
          >
            <span className="font-mono text-[#e2c275]">{item.tag}</span>
            <span className="hidden text-[#8d97ab] sm:inline">
              {item.hintTh}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
