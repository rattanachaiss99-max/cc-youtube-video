"use client";

import React from "react";
import { ArrowLeft, Download, Plus, Search, Trash2 } from "lucide-react";
import GameFactsPanel from "@/components/GameFactsPanel";
import { downloadTextFile } from "@/lib/download";
import type { GameProject, GlossaryTerm } from "@/lib/types";

interface KnowledgeHubTabProps {
  project: GameProject;
  lastMainTab: "url" | "studio";
  onBack: () => void;
  subTab: "glossary" | "facts";
  onChangeSubTab: (tab: "glossary" | "facts") => void;
  glossarySearch: string;
  onChangeSearch: (value: string) => void;
  filteredGlossary: GlossaryTerm[];
  showAddTermForm: boolean;
  onToggleAddTermForm: () => void;
  onCloseAddTermForm: () => void;
  newTermSource: string;
  onChangeNewTermSource: (value: string) => void;
  newTermTh: string;
  onChangeNewTermTh: (value: string) => void;
  newTermEn: string;
  onChangeNewTermEn: (value: string) => void;
  onAddGlossaryTerm: (e: React.FormEvent) => void;
  onUpdateGlossaryTerm: (
    idx: number,
    field: "th_tts" | "en_tts",
    value: string
  ) => void;
  onDeleteGlossaryTerm: (source: string) => void;
  onSaveFacts: (nextFacts: string, newTerms?: GlossaryTerm[]) => void;
}

export default function KnowledgeHubTab({
  project,
  lastMainTab,
  onBack,
  subTab,
  onChangeSubTab,
  glossarySearch,
  onChangeSearch,
  filteredGlossary,
  showAddTermForm,
  onToggleAddTermForm,
  onCloseAddTermForm,
  newTermSource,
  onChangeNewTermSource,
  newTermTh,
  onChangeNewTermTh,
  newTermEn,
  onChangeNewTermEn,
  onAddGlossaryTerm,
  onUpdateGlossaryTerm,
  onDeleteGlossaryTerm,
  onSaveFacts,
}: KnowledgeHubTabProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#8d97ab] transition hover:text-[#e2c275]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับไปหน้า{lastMainTab === "studio" ? "สคริปต์ & เสียง" : "สร้างจาก URL"}
        </button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#f2f4f8]">
              คลังเกม · {project.name}
            </h2>
            <p className="mt-1 text-xs text-[#9aa3b5]">
              ข้อมูลจะถูกเชื่อมไปใช้ในหน้าสร้างจาก URL และหน้าสคริปต์อัตโนมัติ
            </p>
          </div>
          <div className="flex items-center gap-5 border-b border-white/[0.08] sm:border-b-0">
            <button
              type="button"
              onClick={() => onChangeSubTab("glossary")}
              className={`relative whitespace-nowrap pb-2 text-sm font-medium transition ${
                subTab === "glossary"
                  ? "text-[#f2f4f8]"
                  : "text-[#8d97ab] hover:text-[#f2f4f8]"
              }`}
            >
              คำอ่าน Glossary
              <span className="ml-1.5 text-xs tabular-nums opacity-70">
                {project.glossary.length}
              </span>
              {subTab === "glossary" && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onChangeSubTab("facts")}
              className={`relative whitespace-nowrap pb-2 text-sm font-medium transition ${
                subTab === "facts"
                  ? "text-[#f2f4f8]"
                  : "text-[#8d97ab] hover:text-[#f2f4f8]"
              }`}
            >
              ข้อมูลเกม Facts
              {subTab === "facts" && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {subTab === "glossary" && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#11141c] p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#7d879b]" />
              <input
                type="text"
                value={glossarySearch}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="ค้นหาคำศัพท์..."
                className="w-full rounded-lg border border-white/10 bg-[#0e1118] py-2 pl-9 pr-3 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
              />
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `${project.slug}_glossary.json`,
                    JSON.stringify(
                      {
                        game: project.name,
                        terms: project.glossary,
                      },
                      null,
                      2
                    ),
                    "application/json;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                ส่งออก .json
              </button>
              <button
                type="button"
                onClick={onToggleAddTermForm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2c275] px-3.5 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291]"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มคำศัพท์
              </button>
            </div>
          </div>

          {showAddTermForm && (
            <form
              onSubmit={onAddGlossaryTerm}
              className="mb-4 grid grid-cols-1 gap-2 border-y border-white/[0.08] py-4 sm:grid-cols-4"
            >
              <input
                type="text"
                value={newTermSource}
                onChange={(e) => onChangeNewTermSource(e.target.value)}
                placeholder="คำต้นฉบับ (เช่น Silvernia)"
                className="rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
                required
              />
              <input
                type="text"
                value={newTermTh}
                onChange={(e) => onChangeNewTermTh(e.target.value)}
                placeholder="คำอ่านไทย (เช่น ซิลเวอร์เนีย)"
                className="rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
              />
              <input
                type="text"
                value={newTermEn}
                onChange={(e) => onChangeNewTermEn(e.target.value)}
                placeholder="คำอ่านอังกฤษ (เช่น Silver-nee-ah)"
                className="rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-[#e2c275] px-3 py-2 text-xs font-semibold text-[#0b0d12] hover:bg-[#ecd291]"
                >
                  บันทึก
                </button>
                <button
                  type="button"
                  onClick={onCloseAddTermForm}
                  className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#9aa3b5] hover:text-white"
                >
                  ปิด
                </button>
              </div>
            </form>
          )}

          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="sticky top-0 border-b border-white/[0.08] bg-[#11141c] text-xs font-medium text-[#8d97ab]">
                <tr>
                  <th className="px-3 py-3">คำต้นฉบับ</th>
                  <th className="px-3 py-3">คำอ่านไทย (TTS)</th>
                  <th className="px-3 py-3">คำอ่านอังกฤษ (TTS)</th>
                  <th className="w-10 px-2 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filteredGlossary.map((term) => {
                  const realIdx = project.glossary.findIndex(
                    (g) => g.source === term.source
                  );
                  return (
                    <tr
                      key={term.source}
                      className="transition hover:bg-white/[0.02]"
                    >
                      <td className="px-3 py-2 font-mono font-medium text-[#f2f4f8]">
                        {term.source}
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          aria-label={`คำอ่านไทยของ ${term.source}`}
                          value={term.th_tts}
                          onChange={(e) =>
                            onUpdateGlossaryTerm(
                              realIdx,
                              "th_tts",
                              e.target.value
                            )
                          }
                          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-[#e2c275] outline-none transition hover:border-white/10 focus:border-[#e2c275]/60 focus:bg-[#0e1118]"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          aria-label={`คำอ่านอังกฤษของ ${term.source}`}
                          value={term.en_tts}
                          onChange={(e) =>
                            onUpdateGlossaryTerm(
                              realIdx,
                              "en_tts",
                              e.target.value
                            )
                          }
                          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-[#c5ccda] outline-none transition hover:border-white/10 focus:border-[#e2c275]/60 focus:bg-[#0e1118]"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteGlossaryTerm(term.source)}
                          aria-label={`ลบ ${term.source}`}
                          className="rounded p-1.5 text-[#7d879b] transition hover:bg-white/5 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredGlossary.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 text-center text-xs text-[#8d97ab]"
                    >
                      ไม่พบคำศัพท์ที่ค้นหา
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === "facts" && (
        <GameFactsPanel
          project={project}
          onSaveFacts={onSaveFacts}
          onExportFacts={() =>
            downloadTextFile(
              `${project.slug}_facts.md`,
              project.factsMarkdown,
              "text/markdown;charset=utf-8"
            )
          }
        />
      )}
    </div>
  );
}
