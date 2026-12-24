"use client";

import React, { useRef, useState } from "react";
import { Check, Download, RotateCcw, Upload } from "lucide-react";
import AutoResizeTextarea from "@/components/AutoResizeTextarea";
import {
  GEMINI_TTS_MODELS,
  GEMINI_TTS_VOICES,
  type GeminiTtsModel,
  type GeminiTtsVoice,
} from "@/lib/ttsTags";
import type { ChannelConfig, GameProject, StudioBackupBundle } from "@/lib/types";

interface Props {
  config: ChannelConfig;
  projects: GameProject[];
  onChangeConfig: (next: ChannelConfig) => void;
  onImportBackup: (bundle: StudioBackupBundle) => void;
  onExportBackup: () => void;
  onExportChannelConfig: () => void;
  onRequestReset: () => void;
}

const inputCls =
  "w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none transition focus:border-[#e2c275]/70";
const numInputCls = `${inputCls} font-mono tabular-nums`;
const labelCls = "mb-1.5 block text-xs text-[#9aa3b5]";

export default function ChannelSettingsTab({
  config,
  projects,
  onChangeConfig,
  onImportBackup,
  onExportBackup,
  onExportChannelConfig,
  onRequestReset,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<{
    type: "ok" | "err";
    msg: string;
  } | null>(null);

  const totalScripts = projects.reduce((acc, p) => acc + p.scripts.length, 0);
  const totalTerms = projects.reduce((acc, p) => acc + p.glossary.length, 0);

  function updateVoice<K extends keyof ChannelConfig["voiceProfile"]>(
    key: K,
    value: ChannelConfig["voiceProfile"][K]
  ) {
    onChangeConfig({
      ...config,
      voiceProfile: { ...config.voiceProfile, [key]: value },
    });
  }

  function updateGuardrail<K extends keyof ChannelConfig["pacingGuardrails"]>(
    key: K,
    value: ChannelConfig["pacingGuardrails"][K]
  ) {
    onChangeConfig({
      ...config,
      pacingGuardrails: { ...config.pacingGuardrails, [key]: value },
    });
  }

  function updateCardboard<K extends keyof ChannelConfig["cardboardSpecs"]>(
    key: K,
    value: ChannelConfig["cardboardSpecs"][K]
  ) {
    onChangeConfig({
      ...config,
      cardboardSpecs: { ...config.cardboardSpecs, [key]: value },
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudioBackupBundle;
      if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
        throw new Error("ไฟล์ Backup ไม่มีข้อมูลโปรเจกต์เกม");
      }
      onImportBackup(parsed);
      setImportStatus({
        type: "ok",
        msg: `นำเข้าข้อมูลสำเร็จ (${parsed.projects.length} เกม)`,
      });
    } catch (err) {
      setImportStatus({
        type: "err",
        msg:
          err instanceof Error
            ? `นำเข้าไม่สำเร็จ: ${err.message}`
            : "ไฟล์ Backup JSON ไม่ถูกต้อง",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6">
      {/* Page Title */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#f2f4f8]">
            ตั้งค่าช่อง &amp; สำรองข้อมูล
          </h2>
          <p className="mt-1 text-xs text-[#9aa3b5]">
            ค่ามาตรฐานกลางที่ใช้ร่วมกันทุกเกมในสตูดิโอ
          </p>
        </div>
        <button
          type="button"
          onClick={onExportChannelConfig}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-white/10 px-3.5 py-2 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-white sm:self-auto"
        >
          <Download className="h-3.5 w-3.5 text-[#e2c275]" />
          ส่งออก channel-config.json
        </button>
      </div>

      {/* Main Single-Elevation Settings Panel */}
      <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#11141c] px-5 sm:px-6">
        {/* 1. Gemini TTS Voice Profile */}
        <section className="py-6">
          <h3 className="text-sm font-semibold text-[#f2f4f8]">
            01. โปรไฟล์เสียง Gemini TTS ประจำช่อง
          </h3>
          <p className="mt-1 text-xs text-[#8d97ab]">
            เลือกเสียงผู้บรรยาย โมเดลสร้างเสียง และโทนการพูดหลักสำหรับสร้างไฟล์ .wav
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>เสียงภาษาไทย (TH)</label>
              <select
                value={config.voiceProfile.thVoice ?? "Kore"}
                onChange={(e) =>
                  updateVoice("thVoice", e.target.value as GeminiTtsVoice)
                }
                className={inputCls}
              >
                {GEMINI_TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#11141c]">
                    {v.label} — {v.hintTh}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>เสียงภาษาอังกฤษ (EN)</label>
              <select
                value={config.voiceProfile.enVoice ?? "Kore"}
                onChange={(e) =>
                  updateVoice("enVoice", e.target.value as GeminiTtsVoice)
                }
                className={inputCls}
              >
                {GEMINI_TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#11141c]">
                    {v.label} — {v.hintTh}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>โมเดล Gemini TTS</label>
              <select
                value={
                  config.voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts"
                }
                onChange={(e) =>
                  updateVoice("ttsModel", e.target.value as GeminiTtsModel)
                }
                className={inputCls}
              >
                {GEMINI_TTS_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#11141c]">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label className={labelCls}>
              สไตล์การพูดสำรอง (ใช้เมื่อสคริปต์ไม่ระบุการเล่า)
            </label>
            <input
              type="text"
              value={config.voiceProfile.defaultStyle ?? ""}
              onChange={(e) => updateVoice("defaultStyle", e.target.value)}
              placeholder="เช่น Clear, energetic gaming guide narrator, friendly and crisp pacing"
              className={inputCls}
            />
          </div>

          <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0e1118] px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#e4e8f0]">
                ล็อกค่าเสียงตามหน้าตั้งค่ากลาง
              </p>
              <p className="mt-0.5 text-[11px] text-[#8d97ab]">
                ตั้งค่าครั้งเดียว แล้วปิดตัวเลือกเสียง/โมเดล และแท็ก TTS ในหน้าสคริปต์ &amp; เสียง
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(config.voiceProfile.lockVoiceSettings)}
              aria-label="ล็อกค่าเสียงตามหน้าตั้งค่ากลาง"
              onClick={() =>
                updateVoice(
                  "lockVoiceSettings",
                  !config.voiceProfile.lockVoiceSettings
                )
              }
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                config.voiceProfile.lockVoiceSettings
                  ? "border-[#e2c275]/60 bg-[#e2c275]/25"
                  : "border-white/15 bg-white/[0.06]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
                  config.voiceProfile.lockVoiceSettings
                    ? "translate-x-4 bg-[#e2c275]"
                    : "translate-x-0.5 bg-[#7d879b]"
                }`}
              />
            </button>
          </div>
        </section>

        {/* 2. Pacing Guardrails */}
        <section className="py-6">
          <h3 className="text-sm font-semibold text-[#f2f4f8]">
            02. เกณฑ์คุมความยาว &amp; เครดิต
          </h3>
          <p className="mt-1 text-xs text-[#8d97ab]">
            ใช้เตือนในหน้าสคริปต์เมื่อบทพูดเกินความยาวเป้าหมาย
          </p>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>คลิปสั้นไทย (ตัวอักษรสูงสุด)</label>
              <input
                type="number"
                value={config.pacingGuardrails.shortMaxCharsTh}
                onChange={(e) =>
                  updateGuardrail(
                    "shortMaxCharsTh",
                    parseInt(e.target.value, 10) || 1000
                  )
                }
                className={numInputCls}
              />
            </div>
            <div>
              <label className={labelCls}>คลิปสั้นอังกฤษ (คำสูงสุด)</label>
              <input
                type="number"
                value={config.pacingGuardrails.shortMaxWordsEn}
                onChange={(e) =>
                  updateGuardrail(
                    "shortMaxWordsEn",
                    parseInt(e.target.value, 10) || 165
                  )
                }
                className={numInputCls}
              />
            </div>
            <div>
              <label className={labelCls}>คลิปยาวไทย (ตัวอักษรเป้าหมาย)</label>
              <input
                type="number"
                value={config.pacingGuardrails.longTargetCharsTh}
                onChange={(e) =>
                  updateGuardrail(
                    "longTargetCharsTh",
                    parseInt(e.target.value, 10) || 4500
                  )
                }
                className={numInputCls}
              />
            </div>
            <div>
              <label className={labelCls}>คลิปยาวอังกฤษ (คำเป้าหมาย)</label>
              <input
                type="number"
                value={config.pacingGuardrails.longTargetWordsEn}
                onChange={(e) =>
                  updateGuardrail(
                    "longTargetWordsEn",
                    parseInt(e.target.value, 10) || 750
                  )
                }
                className={numInputCls}
              />
            </div>
          </div>
        </section>

        {/* 3. Cardboard Specs */}
        <section className="py-6">
          <h3 className="text-sm font-semibold text-[#f2f4f8]">
            03. มาตรฐานตัดต่อ Cardboard
          </h3>
          <p className="mt-1 text-xs text-[#8d97ab]">
            ค่าเหล่านี้จะถูกใส่ใน Edit Prompt อัตโนมัติ
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>ลดเสียงพื้นหลัง (dB)</label>
              <input
                type="number"
                value={config.cardboardSpecs.audioDuckDb}
                onChange={(e) =>
                  updateCardboard(
                    "audioDuckDb",
                    parseInt(e.target.value, 10) || -18
                  )
                }
                className={numInputCls}
              />
            </div>
            <div>
              <label className={labelCls}>จังหวะตัดคลิปสั้น</label>
              <input
                type="text"
                value={config.cardboardSpecs.shortCutInterval}
                onChange={(e) =>
                  updateCardboard("shortCutInterval", e.target.value)
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>จังหวะตัดคลิปยาว</label>
              <input
                type="text"
                value={config.cardboardSpecs.longCutInterval}
                onChange={(e) =>
                  updateCardboard("longCutInterval", e.target.value)
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>สไตล์ซับภาษาไทย</label>
              <AutoResizeTextarea
                minRows={2}
                value={config.cardboardSpecs.captionStyleTh}
                onChange={(e) =>
                  updateCardboard("captionStyleTh", e.target.value)
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>สไตล์ซับภาษาอังกฤษ</label>
              <AutoResizeTextarea
                minRows={2}
                value={config.cardboardSpecs.captionStyleEn}
                onChange={(e) =>
                  updateCardboard("captionStyleEn", e.target.value)
                }
                className={inputCls}
              />
            </div>
          </div>
        </section>

        {/* 4. Backup & Restore */}
        <section className="py-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#f2f4f8]">
              04. สำรอง &amp; กู้คืนข้อมูล
            </h3>
            <span className="text-xs tabular-nums text-[#8d97ab]">
              {projects.length} เกม · {totalScripts} สคริปต์ · {totalTerms} คำศัพท์
            </span>
          </div>
          <p className="mt-1 text-xs text-[#8d97ab]">
            ส่งออกข้อมูลทั้งหมดเป็นไฟล์ .json เดียว เพื่อย้ายไปทำงานต่อบนเครื่องอื่นได้ทันที
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-2 rounded-lg bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291]"
            >
              <Download className="h-3.5 w-3.5" />
              ส่งออก Backup (.json)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              นำเข้า Backup (.json)
            </button>
          </div>

          {importStatus && (
            <p
              className={`mt-3 flex items-center gap-1.5 text-xs ${
                importStatus.type === "ok"
                  ? "text-emerald-300"
                  : "text-rose-300"
              }`}
            >
              {importStatus.type === "ok" && <Check className="h-3.5 w-3.5" />}
              <span>{importStatus.msg}</span>
            </p>
          )}
        </section>

        {/* Danger Zone: Reset */}
        <section className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-medium text-[#f2f4f8]">
              รีเซ็ตข้อมูลในเบราว์เซอร์
            </h3>
            <p className="mt-0.5 text-xs text-[#8d97ab]">
              ล้างการแก้ไขทั้งหมดในเครื่องนี้และกลับไปใช้ข้อมูลเริ่มต้นจากโปรเจกต์
            </p>
          </div>
          <button
            type="button"
            onClick={onRequestReset}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-rose-500/30 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10 sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            รีเซ็ตค่าเริ่มต้น
          </button>
        </section>
      </div>
    </div>
  );
}
