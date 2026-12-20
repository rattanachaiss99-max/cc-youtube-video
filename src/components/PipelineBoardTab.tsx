"use client";

import React, { useState } from "react";
import { ArrowRight, ExternalLink, Plus } from "lucide-react";
import type { GameProject, GameScript, ProductionStatus } from "@/lib/types";

export const STATUS_META: Record<
  ProductionStatus,
  { label: string; labelTh: string; pillClass: string; dotClass: string }
> = {
  idea: {
    label: "Idea",
    labelTh: "ไอเดีย",
    pillClass: "border-slate-600/50 bg-slate-500/15 text-slate-300",
    dotClass: "bg-slate-400",
  },
  scripting: {
    label: "Scripting",
    labelTh: "เขียนสคริปต์",
    pillClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
  },
  voice_ready: {
    label: "Voice Ready",
    labelTh: "เจนเสียงแล้ว",
    pillClass: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
  },
  editing: {
    label: "Editing",
    labelTh: "ตัดต่อ Cardboard",
    pillClass: "border-violet-500/40 bg-violet-500/15 text-violet-300",
    dotClass: "bg-violet-400",
  },
  published: {
    label: "Published",
    labelTh: "ลงช่องแล้ว",
    pillClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
};

export const STATUS_ORDER: ProductionStatus[] = [
  "idea",
  "scripting",
  "voice_ready",
  "editing",
  "published",
];

interface Props {
  projects: GameProject[];
  activeGameSlug: string;
  onSelectScript: (gameSlug: string, scriptId: string) => void;
  onChangeStatus: (
    gameSlug: string,
    scriptId: string,
    nextStatus: ProductionStatus
  ) => void;
  onOpenNewScript: () => void;
}

export default function PipelineBoardTab({
  projects,
  activeGameSlug,
  onSelectScript,
  onChangeStatus,
  onOpenNewScript,
}: Props) {
  const [scope, setScope] = useState<"current" | "all">("current");

  const items: Array<{ game: GameProject; script: GameScript }> = [];
  for (const proj of projects) {
    if (scope === "current" && proj.slug !== activeGameSlug) continue;
    for (const s of proj.scripts) {
      items.push({ game: proj, script: s });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1f2433] bg-[#11141d] px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Production Pipeline Board
          </h2>
          <p className="text-xs text-slate-400">
            ติดตามสถานะทุกตอนตั้งแต่ไอเดีย → เขียนสคริปต์ → เจนเสียง ElevenLabs → ตัดต่อ Cardboard → ลงช่อง
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-[#222738] bg-[#090b10] p-1 text-xs">
            <button
              onClick={() => setScope("current")}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                scope === "current"
                  ? "bg-[#1e2436] text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              This Game
            </button>
            <button
              onClick={() => setScope("all")}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                scope === "all"
                  ? "bg-[#1e2436] text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              All Games ({projects.length})
            </button>
          </div>
          <button
            onClick={onOpenNewScript}
            className="flex items-center gap-1.5 rounded-lg bg-[#e2c275] px-3 py-1.5 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f]"
          >
            <Plus className="h-3.5 w-3.5" />
            New from Blueprint
          </button>
        </div>
      </div>

      {/* 5-Column Pipeline */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        {STATUS_ORDER.map((statusKey, colIdx) => {
          const meta = STATUS_META[statusKey];
          const colItems = items.filter(
            (x) => (x.script.status ?? "scripting") === statusKey
          );
          const nextStatus =
            colIdx < STATUS_ORDER.length - 1 ? STATUS_ORDER[colIdx + 1] : null;

          return (
            <div
              key={statusKey}
              className="flex min-w-0 flex-col rounded-2xl border border-[#1f2433] bg-[#11141d] p-3"
            >
              <div className="mb-3 flex items-center justify-between border-b border-[#1d2231] pb-2">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                  <span className="text-xs font-semibold text-white">
                    {meta.labelTh}
                  </span>
                </div>
                <span className="rounded-md bg-[#090b10] px-2 py-0.5 font-mono text-[11px] text-slate-400">
                  {colItems.length}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2.5">
                {colItems.map(({ game, script }) => (
                  <div
                    key={`${game.slug}-${script.id}`}
                    className="min-w-0 rounded-xl border border-[#222738] bg-[#0a0c12] p-3 transition hover:border-[#343d58]"
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      {scope === "all" && (
                        <span className="max-w-full truncate rounded bg-[#e2c275]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#e2c275]">
                          {game.name}
                        </span>
                      )}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          script.lang === "th"
                            ? "bg-sky-500/15 text-sky-300"
                            : "bg-violet-500/15 text-violet-300"
                        }`}
                      >
                        {script.lang}
                      </span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                        {script.format}
                      </span>
                    </div>

                    <button
                      onClick={() => onSelectScript(game.slug, script.id)}
                      className="w-full break-words text-left text-xs font-medium leading-snug text-slate-100 [overflow-wrap:anywhere] hover:text-[#e2c275]"
                    >
                      {script.title}
                    </button>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#181c28] pt-2">
                      <button
                        onClick={() => onSelectScript(game.slug, script.id)}
                        className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Open
                      </button>
                      {nextStatus && (
                        <button
                          onClick={() =>
                            onChangeStatus(game.slug, script.id, nextStatus)
                          }
                          className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-medium text-slate-200 transition hover:bg-[#e2c275] hover:text-[#0b0d12]"
                        >
                          {STATUS_META[nextStatus].labelTh}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {colItems.length === 0 && (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#1d2231] py-8 text-[11px] text-slate-600">
                    ว่างอยู่
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
