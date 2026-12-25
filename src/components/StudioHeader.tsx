"use client";

import React from "react";
import {
  BookOpen,
  Gamepad2,
  Mic,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
} from "lucide-react";
import type { GameProject } from "@/lib/types";

export type ActiveTab = "url" | "studio" | "knowledge" | "settings";

const NAV_ITEMS: Array<{
  id: "url" | "studio";
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
}> = [
  { id: "url", label: "ค้นหา", icon: Search },
  { id: "studio", label: "บทพูด" },
];

interface StudioHeaderProps {
  channelName: string;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  projects: GameProject[];
  currentProject: GameProject;
  onChangeGame: (slug: string) => void;
  onOpenNewGame: () => void;
  showMoreMenu: boolean;
  onToggleMoreMenu: () => void;
  onCloseMoreMenu: () => void;
  moreMenuRef: React.RefObject<HTMLDivElement | null>;
}

export default function StudioHeader({
  channelName,
  activeTab,
  onSelectTab,
  projects,
  currentProject,
  onChangeGame,
  onOpenNewGame,
  showMoreMenu,
  onToggleMoreMenu,
  onCloseMoreMenu,
  moreMenuRef,
}: StudioHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0b0d12]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 px-4 sm:px-6">
        {/* Zone 1: Clean Brand Wordmark (Desktop/Tablet only) */}
        <button
          type="button"
          onClick={() => onSelectTab("url")}
          className="hidden h-14 shrink-0 items-center gap-2.5 whitespace-nowrap text-left md:flex"
        >
          <Mic className="h-4 w-4 text-[#e2c275]" />
          <span className="text-[15px] font-semibold tracking-tight text-[#f2f4f8]">
            {channelName}
          </span>
        </button>

        {/* Zone 2: Underline Navigation Tabs */}
        <nav
          aria-label="เมนูหลัก"
          className="no-scrollbar order-3 -mx-4 flex w-[calc(100%+2rem)] items-center gap-6 overflow-x-auto border-t border-white/[0.06] px-4 md:order-2 md:mx-0 md:w-auto md:border-t-0 md:px-0"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-3 text-sm font-medium transition md:h-14 md:py-0 ${
                  active
                    ? "text-[#f2f4f8]"
                    : "text-[#8d97ab] hover:text-[#f2f4f8]"
                }`}
              >
                {Icon && (
                  <Icon
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 shrink-0 transition ${
                      active ? "text-[#e2c275]" : "text-[#8d97ab]"
                    }`}
                  />
                )}
                <span>{item.label}</span>
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact Game Selector */}
        <div className="order-2 flex w-full shrink-0 items-center justify-between gap-1.5 py-2.5 md:order-3 md:w-auto md:justify-end md:py-0">
          <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5">
            <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-[#8d97ab]" />
            <select
              aria-label="เลือกเกม"
              value={currentProject.slug}
              onChange={(e) => onChangeGame(e.target.value)}
              className="max-w-[180px] truncate bg-transparent text-xs font-medium text-[#f2f4f8] outline-none sm:max-w-[200px]"
            >
              {projects.map((p) => (
                <option
                  key={p.slug}
                  value={p.slug}
                  className="bg-[#11141c] text-[#f2f4f8]"
                >
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenNewGame}
              aria-label="เพิ่มเกมใหม่"
              title="เพิ่มเกมใหม่"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#11141c] text-[#9aa3b5] transition hover:border-[#e2c275]/50 hover:text-[#e2c275]"
            >
              <Plus className="h-4 w-4" />
            </button>
            {/* Overflow menu for less-frequent sections */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={onToggleMoreMenu}
                aria-label="คลังเกมและตั้งค่า"
                aria-haspopup="menu"
                aria-expanded={showMoreMenu}
                title="คลังเกมและตั้งค่า"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
                  showMoreMenu ||
                  activeTab === "knowledge" ||
                  activeTab === "settings"
                    ? "border-[#e2c275]/45 bg-[#e2c275]/10 text-[#e2c275]"
                    : "border-white/10 bg-[#11141c] text-[#9aa3b5] hover:border-white/20 hover:text-[#f2f4f8]"
                }`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {showMoreMenu && (
                <div
                  role="menu"
                  aria-label="เมนูเพิ่มเติม"
                  className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-white/10 bg-[#11141c] p-1.5 shadow-2xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectTab("knowledge");
                      onCloseMoreMenu();
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition ${
                      activeTab === "knowledge"
                        ? "bg-[#e2c275]/10 text-[#f2f4f8]"
                        : "text-[#d5dbe7] hover:bg-white/[0.05] hover:text-[#f2f4f8]"
                    }`}
                  >
                    <BookOpen
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        activeTab === "knowledge"
                          ? "text-[#e2c275]"
                          : "text-[#8d97ab]"
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">คลังเกม</span>
                      <span className="block truncate text-[11px] text-[#8d97ab]">
                        {currentProject.name} ·{" "}
                        <span className="tabular-nums">
                          {currentProject.glossary.length}
                        </span>{" "}
                        คำศัพท์
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectTab("settings");
                      onCloseMoreMenu();
                    }}
                    className={`mt-0.5 flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition ${
                      activeTab === "settings"
                        ? "bg-[#e2c275]/10 text-[#f2f4f8]"
                        : "text-[#d5dbe7] hover:bg-white/[0.05] hover:text-[#f2f4f8]"
                    }`}
                  >
                    <Settings2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        activeTab === "settings"
                          ? "text-[#e2c275]"
                          : "text-[#8d97ab]"
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        ตั้งค่าช่อง
                      </span>
                      <span className="block truncate text-[11px] text-[#8d97ab]">
                        เสียง เกณฑ์ และสำรองข้อมูล
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
