"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Clapperboard,
  Download,
  Gauge,
  HardDriveDownload,
  Lock,
  Mic,
  Upload,
} from "lucide-react";
import type { ChannelConfig, GameProject, StudioBackupBundle } from "@/lib/types";

interface Props {
  config: ChannelConfig;
  projects: GameProject[];
  onChangeConfig: (next: ChannelConfig) => void;
  onImportBackup: (bundle: StudioBackupBundle) => void;
  onExportBackup: () => void;
  onExportChannelConfig: () => void;
}

export default function ChannelSettingsTab({
  config,
  projects,
  onChangeConfig,
  onImportBackup,
  onExportBackup,
  onExportChannelConfig,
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
        throw new Error("Invalid backup file: missing projects array.");
      }
      onImportBackup(parsed);
      setImportStatus({
        type: "ok",
        msg: `นำเข้าข้อมูลสำเร็จ (${parsed.projects.length} เกม) พร้อมใช้งานทันที!`,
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
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-5">
      {/* Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e2c275]/30 bg-gradient-to-r from-[#171b26] to-[#11141d] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e2c275]/15 text-[#e2c275]">
            <Lock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="break-words text-base font-semibold text-white">
              Locked Channel DNA & Studio Backup
            </h2>
            <p className="mt-0.5 break-words text-xs text-slate-400">
              ตัวแปรทั้งหมดในหน้านี้จะถูกล็อกเป็นมาตรฐานกลาง ใช้ร่วมกันทุกเกม (เปลี่ยนเกมไม่ต้องตั้งค่าใหม่)
            </p>
          </div>
        </div>
        <button
          onClick={onExportChannelConfig}
          className="flex items-center gap-1.5 rounded-lg border border-[#2c344d] bg-[#0b0d12] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#e2c275]/60 hover:text-white"
        >
          <Download className="h-3.5 w-3.5 text-[#e2c275]" />
          Export channel-config.json
        </button>
      </div>

      {/* Backup & Restore Card */}
      <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HardDriveDownload className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Full Studio Backup / Sync ข้ามเครื่อง (.json)
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            ปัจจุบัน: {projects.length} เกม • {totalScripts} สคริปต์ • {totalTerms} คำศัพท์
          </span>
        </div>
        <p className="mb-4 text-xs text-slate-400">
          ใช้สำรองข้อมูลทั้งหมด (ทุกเกม + ทุกสคริปต์ + สถานะ Pipeline + Glossary + ค่า Channel Lock) เป็นไฟล์เดียว เพื่อเปิดทำงานต่อบนคอมหรือมือถือเครื่องอื่นได้ทันทีโดยไม่ต้องต่อ Database
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onExportBackup}
            className="flex items-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f]"
          >
            <Download className="h-4 w-4" />
            Export Full Studio Backup (.json)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-xl border border-[#2c344d] bg-[#171b26] px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <Upload className="h-4 w-4" />
            Import Studio Backup (.json)
          </button>
        </div>

        {importStatus && (
          <div
            className={`mt-3 flex items-start gap-2 break-words rounded-lg px-3 py-2 text-xs [overflow-wrap:anywhere] ${
              importStatus.type === "ok"
                ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {importStatus.type === "ok" && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{importStatus.msg}</span>
          </div>
        )}
      </div>

      {/* 1. Locked ElevenLabs Voice Profile */}
      <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Mic className="h-4 w-4 text-[#e2c275]" />
          <h3 className="text-sm font-semibold text-white">
            1. Locked ElevenLabs Voice Profile (เสียงประจำช่อง)
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Thai Voice Name (เสียงไทยประจำช่อง)
            </label>
            <input
              type="text"
              value={config.voiceProfile.thVoiceName}
              onChange={(e) => updateVoice("thVoiceName", e.target.value)}
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Thai ElevenLabs Voice ID (เก็บไว้ใช้ตอนต่อ API)
            </label>
            <input
              type="text"
              value={config.voiceProfile.thVoiceId}
              onChange={(e) => updateVoice("thVoiceId", e.target.value)}
              placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white placeholder-slate-600 outline-none focus:border-[#e2c275]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              English Voice Name (เสียงอังกฤษประจำช่อง)
            </label>
            <input
              type="text"
              value={config.voiceProfile.enVoiceName}
              onChange={(e) => updateVoice("enVoiceName", e.target.value)}
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              English ElevenLabs Voice ID
            </label>
            <input
              type="text"
              value={config.voiceProfile.enVoiceId}
              onChange={(e) => updateVoice("enVoiceId", e.target.value)}
              placeholder="e.g. pNInz6obpgDQGcFmaJgB"
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white placeholder-slate-600 outline-none focus:border-[#e2c275]"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="col-span-2 sm:col-span-1">
            <label className="mb-1 block text-[11px] text-slate-400">
              Default Model
            </label>
            <select
              value={config.voiceProfile.defaultModel}
              onChange={(e) =>
                updateVoice(
                  "defaultModel",
                  e.target.value as ChannelConfig["voiceProfile"]["defaultModel"]
                )
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-2.5 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
            >
              <option value="eleven_multilingual_v2">Multilingual v2</option>
              <option value="eleven_v3">Eleven v3</option>
              <option value="eleven_flash_v2_5">Flash v2.5</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Short Speed
            </label>
            <input
              type="number"
              step="0.02"
              min="0.7"
              max="1.3"
              value={config.voiceProfile.shortSpeed}
              onChange={(e) =>
                updateVoice("shortSpeed", parseFloat(e.target.value) || 1.08)
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Short Stability
            </label>
            <input
              type="number"
              step="0.05"
              min="0.1"
              max="1"
              value={config.voiceProfile.shortStability}
              onChange={(e) =>
                updateVoice("shortStability", parseFloat(e.target.value) || 0.4)
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Long Speed
            </label>
            <input
              type="number"
              step="0.02"
              min="0.7"
              max="1.3"
              value={config.voiceProfile.longSpeed}
              onChange={(e) =>
                updateVoice("longSpeed", parseFloat(e.target.value) || 1.04)
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Long Stability
            </label>
            <input
              type="number"
              step="0.05"
              min="0.1"
              max="1"
              value={config.voiceProfile.longStability}
              onChange={(e) =>
                updateVoice("longStability", parseFloat(e.target.value) || 0.5)
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
        </div>
      </div>

      {/* 2. Locked Pacing Guardrails */}
      <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Gauge className="h-4 w-4 text-sky-400" />
          <h3 className="text-sm font-semibold text-white">
            2. Locked Pacing Guardrails (เกณฑ์คุมความยาว & เครดิต)
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Short Max Chars (TH)
            </label>
            <input
              type="number"
              value={config.pacingGuardrails.shortMaxCharsTh}
              onChange={(e) =>
                updateGuardrail(
                  "shortMaxCharsTh",
                  parseInt(e.target.value, 10) || 1000
                )
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Short Max Words (EN)
            </label>
            <input
              type="number"
              value={config.pacingGuardrails.shortMaxWordsEn}
              onChange={(e) =>
                updateGuardrail(
                  "shortMaxWordsEn",
                  parseInt(e.target.value, 10) || 165
                )
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Long Target Chars (TH)
            </label>
            <input
              type="number"
              value={config.pacingGuardrails.longTargetCharsTh}
              onChange={(e) =>
                updateGuardrail(
                  "longTargetCharsTh",
                  parseInt(e.target.value, 10) || 4500
                )
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Long Target Words (EN)
            </label>
            <input
              type="number"
              value={config.pacingGuardrails.longTargetWordsEn}
              onChange={(e) =>
                updateGuardrail(
                  "longTargetWordsEn",
                  parseInt(e.target.value, 10) || 750
                )
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
        </div>
      </div>

      {/* 3. Locked Cardboard AI Editing Specs */}
      <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Clapperboard className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-white">
            3. Locked Cardboard AI Edit Specs (อัปเดต Prompt ตัดต่ออัตโนมัติ)
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Audio Ducking (dB)
            </label>
            <input
              type="number"
              value={config.cardboardSpecs.audioDuckDb}
              onChange={(e) =>
                updateCardboard(
                  "audioDuckDb",
                  parseInt(e.target.value, 10) || -18
                )
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Short Cut Interval
            </label>
            <input
              type="text"
              value={config.cardboardSpecs.shortCutInterval}
              onChange={(e) =>
                updateCardboard("shortCutInterval", e.target.value)
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Long Cut Interval
            </label>
            <input
              type="text"
              value={config.cardboardSpecs.longCutInterval}
              onChange={(e) =>
                updateCardboard("longCutInterval", e.target.value)
              }
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Thai Caption Style
            </label>
            <input
              type="text"
              value={config.cardboardSpecs.captionStyleTh}
              onChange={(e) => updateCardboard("captionStyleTh", e.target.value)}
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              English Caption Style
            </label>
            <input
              type="text"
              value={config.cardboardSpecs.captionStyleEn}
              onChange={(e) => updateCardboard("captionStyleEn", e.target.value)}
              className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
