"use client";

import React, { useState } from "react";
import { Sparkles, X } from "lucide-react";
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
    <div className="mt-2.5 min-w-0 rounded-xl border border-[#283047] bg-[#0a0d14] p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#e2c275]">
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>Eleven v3 Audio Tags (คลิกเพื่อแทรกตรงเคอร์เซอร์)</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-0.5 text-slate-500 hover:bg-white/10 hover:text-white"
            title="Close tag picker"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="no-scrollbar mb-2 flex max-w-full items-center gap-1 overflow-x-auto pb-0.5">
        {ELEVENLABS_V3_TAG_CATEGORIES.map((cat) => {
          const active = cat.key === activeCat;
          return (
            <button
              type="button"
              key={cat.key}
              onClick={() => setActiveCat(cat.key)}
              className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition ${
                active
                  ? "bg-white/15 text-white"
                  : "bg-[#111521] text-slate-400 hover:text-slate-200"
              }`}
            >
              {cat.labelTh} ({cat.tags.length})
            </button>
          );
        })}
      </div>

      {/* Tag Pills */}
      <div className="flex flex-wrap gap-1.5">
        {currentCat.tags.map((item) => (
          <button
            type="button"
            key={item.tag}
            onClick={() => onInsertTag(item.tag)}
            title={item.hintTh}
            className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] transition active:scale-95 ${currentCat.badgeClass}`}
          >
            <span className="font-mono font-semibold">{item.tag}</span>
            <span className="hidden text-[10px] opacity-75 sm:inline">
              {item.hintTh}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
