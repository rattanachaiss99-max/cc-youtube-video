"use client";

import React, { useState } from "react";
import { Loader2, X, Youtube } from "lucide-react";

interface NewGameModalProps {
  onCreateBootstrapGame: (params: {
    url: string;
    nameHint?: string;
  }) => Promise<void>;
  onCreateManualGame: (params: { name: string; subtitle: string }) => void;
  onClose: () => void;
}

export default function NewGameModal({
  onCreateBootstrapGame,
  onCreateManualGame,
  onClose,
}: NewGameModalProps) {
  const [mode, setMode] = useState<"url" | "manual">("url");
  const [newGameUrl, setNewGameUrl] = useState("");
  const [newGameName, setNewGameName] = useState("");
  const [newGameSubtitle, setNewGameSubtitle] = useState("");
  const [bootstrappingGame, setBootstrappingGame] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  async function handleBootstrapSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newGameUrl.trim()) return;
    setBootstrappingGame(true);
    setBootstrapError(null);
    try {
      await onCreateBootstrapGame({
        url: newGameUrl.trim(),
        nameHint: newGameName.trim() || undefined,
      });
    } catch (err) {
      setBootstrapError(
        err instanceof Error
          ? err.message
          : "วิเคราะห์ลิงก์เพื่อสร้างเกมไม่สำเร็จ"
      );
    } finally {
      setBootstrappingGame(false);
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newGameName.trim()) return;
    onCreateManualGame({
      name: newGameName.trim(),
      subtitle: newGameSubtitle.trim(),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!bootstrappingGame) onClose();
      }}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#11141c] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#f2f4f8]">
              เพิ่มเกมใหม่
            </h3>
            <p className="mt-0.5 text-xs text-[#9aa3b5]">
              วางลิงก์ YouTube เพื่อให้ AI สร้าง Facts และ Glossary ให้อัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            disabled={bootstrappingGame}
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1 text-[#7d879b] hover:bg-white/5 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 flex items-center gap-5 border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              setMode("url");
              setBootstrapError(null);
            }}
            className={`relative pb-2.5 text-xs font-medium transition ${
              mode === "url"
                ? "text-[#f2f4f8]"
                : "text-[#8d97ab] hover:text-white"
            }`}
          >
            สร้างจากลิงก์ YouTube
            {mode === "url" && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("manual");
              setBootstrapError(null);
            }}
            className={`relative pb-2.5 text-xs font-medium transition ${
              mode === "manual"
                ? "text-[#f2f4f8]"
                : "text-[#8d97ab] hover:text-white"
            }`}
          >
            กรอกชื่อเกมเอง
            {mode === "manual" && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
            )}
          </button>
        </div>

        {mode === "url" ? (
          <form onSubmit={handleBootstrapSubmit} className="flex flex-col gap-4">
            <div>
              <label className="mb-1.5 block text-xs text-[#9aa3b5]">
                ลิงก์ YouTube ของเกม
              </label>
              <div className="relative">
                <Youtube className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8d97ab]" />
                <input
                  type="text"
                  value={newGameUrl}
                  onChange={(e) => setNewGameUrl(e.target.value)}
                  placeholder="https://youtu.be/..."
                  className="w-full rounded-lg border border-white/10 bg-[#0e1118] py-2.5 pl-9 pr-3 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[#9aa3b5]">
                ชื่อเกม (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={newGameName}
                onChange={(e) => setNewGameName(e.target.value)}
                placeholder="เช่น Arknights: Endfield, Wuthering Waves"
                className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2.5 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
              />
            </div>

            {bootstrapError && (
              <p className="break-words text-xs text-rose-300 [overflow-wrap:anywhere]">
                {bootstrapError}
              </p>
            )}

            <div className="mt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={bootstrappingGame}
                onClick={onClose}
                className="rounded-lg border border-white/10 px-4 py-2 text-xs text-[#c5ccda] hover:text-white disabled:opacity-40"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={bootstrappingGame || !newGameUrl.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] disabled:opacity-45"
              >
                {bootstrappingGame ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    กำลังสร้างข้อมูลเกม...
                  </>
                ) : (
                  "สร้างเกม"
                )}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleManualSubmit} className="flex flex-col gap-4">
            <div>
              <label className="mb-1.5 block text-xs text-[#9aa3b5]">
                ชื่อเกม
              </label>
              <input
                type="text"
                value={newGameName}
                onChange={(e) => setNewGameName(e.target.value)}
                placeholder="เช่น GTA 6, Wuthering Waves"
                className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2.5 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#9aa3b5]">
                แนวเกม (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={newGameSubtitle}
                onChange={(e) => setNewGameSubtitle(e.target.value)}
                placeholder="เช่น Open-World Action RPG"
                className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2.5 text-sm text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
              />
            </div>
            <div className="mt-2 flex items-center justify-end gap-2.5">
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
                สร้างเกมเปล่า
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
