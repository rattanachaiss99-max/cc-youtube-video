"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { SCRIPT_BLUEPRINTS } from "@/lib/blueprints";
import type { BlueprintId, ScriptLang } from "@/lib/types";

interface BlueprintModalProps {
  gameName: string;
  onCreate: (params: {
    blueprintId: BlueprintId;
    lang: ScriptLang;
    topic: string;
    referenceUrl?: string;
  }) => void;
  onClose: () => void;
}

export default function BlueprintModal({
  gameName,
  onCreate,
  onClose,
}: BlueprintModalProps) {
  const [bpChoice, setBpChoice] = useState<BlueprintId>("3-mistakes-short");
  const [bpLang, setBpLang] = useState<ScriptLang>("th");
  const [bpTopic, setBpTopic] = useState("");
  const [bpRefUrl, setBpRefUrl] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onCreate({
      blueprintId: bpChoice,
      lang: bpLang,
      topic: bpTopic,
      referenceUrl: bpRefUrl.trim() || undefined,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#11141c] p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#f2f4f8]">
              สร้างสคริปต์ใหม่ · {gameName}
            </h3>
            <p className="mt-0.5 text-xs text-[#9aa3b5]">
              เลือกแม่พิมพ์โครงสร้างเพื่อเริ่มเขียนทันที
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1 text-[#7d879b] hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {SCRIPT_BLUEPRINTS.map((bp) => {
            const active = bpChoice === bp.id;
            return (
              <button
                type="button"
                key={bp.id}
                onClick={() => setBpChoice(bp.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-[#e2c275]/70 bg-[#e2c275]/[0.08]"
                    : "border-white/[0.08] bg-[#0e1118] hover:border-white/20"
                }`}
              >
                <div className="mb-1 text-xs text-[#8d97ab]">
                  {bp.format === "short" ? "9:16 สั้น" : "16:9 ยาว"} ·{" "}
                  {bp.targetDuration}
                </div>
                <div className="text-sm font-semibold text-[#f2f4f8]">
                  {bp.nameTh}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#9aa3b5]">
                  {bp.descTh}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs text-[#9aa3b5]">ภาษา</label>
            <select
              value={bpLang}
              onChange={(e) => setBpLang(e.target.value as ScriptLang)}
              className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-sm text-[#f2f4f8] outline-none focus:border-[#e2c275]/70"
            >
              <option value="th">ไทย</option>
              <option value="en">อังกฤษ</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs text-[#9aa3b5]">
              หัวข้อตอน (ไม่บังคับ)
            </label>
            <input
              type="text"
              value={bpTopic}
              onChange={(e) => setBpTopic(e.target.value)}
              placeholder="เช่น 3 ทริคสำคัญสำหรับมือใหม่"
              className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
            />
          </div>
        </div>

        <div className="mb-5">
          <label className="mb-1.5 block text-xs text-[#9aa3b5]">
            ลิงก์อ้างอิง (ไม่บังคับ)
          </label>
          <input
            type="url"
            value={bpRefUrl}
            onChange={(e) => setBpRefUrl(e.target.value)}
            placeholder="https://youtu.be/..."
            className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs text-[#c5ccda] hover:text-white"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291]"
          >
            สร้างสคริปต์
          </button>
        </div>
      </form>
    </div>
  );
}
