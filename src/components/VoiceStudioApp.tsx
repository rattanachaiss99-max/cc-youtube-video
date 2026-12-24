"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  X,
} from "lucide-react";
import BlueprintModal from "@/components/BlueprintModal";
import ChannelSettingsTab from "@/components/ChannelSettingsTab";
import ConfirmDialog from "@/components/ConfirmDialog";
import KnowledgeHubTab from "@/components/KnowledgeHubTab";
import NewGameModal from "@/components/NewGameModal";
import ScriptEditorPanel from "@/components/ScriptEditorPanel";
import ScriptLibraryPanel from "@/components/ScriptLibraryPanel";
import StudioHeader, { type ActiveTab } from "@/components/StudioHeader";
import TtsOutputPanel, { type OutputSubTab } from "@/components/TtsOutputPanel";
import UrlToScriptTab from "@/components/UrlToScriptTab";
import { useStudioPersistence } from "@/hooks/useStudioPersistence";
import { useTtsAudio } from "@/hooks/useTtsAudio";
import { createScriptFromBlueprint } from "@/lib/blueprints";
import { downloadTextFile } from "@/lib/download";
import { buildSubtitleExport, buildTtsExport } from "@/lib/ttsEngine";
import { estimateTtsTokens } from "@/lib/tokenUsage";
import type {
  BlueprintId,
  ChannelConfig,
  GameProject,
  GameScript,
  GlossaryTerm,
  ScriptBeat,
  ScriptFormat,
  ScriptLang,
} from "@/lib/types";

type KnowledgeSubTab = "glossary" | "facts";

interface UndoAction {
  message: string;
  onUndo: () => void;
}

interface Props {
  initialProjects: GameProject[];
  initialChannelConfig: ChannelConfig;
}

export default function VoiceStudioApp({
  initialProjects,
  initialChannelConfig,
}: Props) {
  const {
    projects,
    setProjects,
    channelConfig,
    setChannelConfig,
    hydrated,
    storageError,
    dismissStorageError,
    selectedGameSlug,
    setSelectedGameSlug,
    selectedScriptId,
    setSelectedScriptId,
    showLibrary,
    setShowLibrary,
    showSampleScripts,
    setShowSampleScripts,
    ttsEnabled,
    setTtsEnabled,
    exportBackup,
    importBackup,
    resetToRepoDefaults,
  } = useStudioPersistence({
    initialProjects,
    initialChannelConfig,
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>("url");
  const [knowledgeSubTab, setKnowledgeSubTab] =
    useState<KnowledgeSubTab>("glossary");
  const [outputTab, setOutputTab] = useState<OutputSubTab>("full");

  const [langFilter, setLangFilter] = useState<"all" | ScriptLang>("all");
  const [formatFilter, setFormatFilter] = useState<"all" | ScriptFormat>("all");
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);

  const [keepTtsTags, setKeepTtsTags] = useState(
    (initialChannelConfig.voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts") ===
      "gemini-3.8-flash-tts"
  );
  const [openTagPickerBeatId, setOpenTagPickerBeatId] = useState<string | null>(
    null
  );
  const [expandedBeatIds, setExpandedBeatIds] = useState<
    Record<string, boolean>
  >({});
  const [expandedBeatCueIds, setExpandedBeatCueIds] = useState<
    Record<string, boolean>
  >({});
  const [showOutputDetails, setShowOutputDetails] = useState(false);
  const [expandedOutputBeatIds, setExpandedOutputBeatIds] = useState<
    Record<string, boolean>
  >({});
  const [expandedOutputContent, setExpandedOutputContent] = useState<
    Record<"full" | "subtitles", boolean>
  >({
    full: false,
    subtitles: false,
  });
  const [mobileStudioPane, setMobileStudioPane] = useState<"editor" | "output">(
    "editor"
  );
  const beatTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>(
    {}
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Glossary UI state
  const [glossarySearch, setGlossarySearch] = useState("");
  const [showAddTermForm, setShowAddTermForm] = useState(false);
  const [newTermSource, setNewTermSource] = useState("");
  const [newTermTh, setNewTermTh] = useState("");
  const [newTermEn, setNewTermEn] = useState("");

  // Modals & notice state
  const [showNewGameForm, setShowNewGameForm] = useState(false);
  const [bootstrapNotice, setBootstrapNotice] = useState<{
    gameName: string;
    glossaryCount: number;
  } | null>(null);
  const [showBlueprintModal, setShowBlueprintModal] = useState(false);

  // Secondary menu & safety/feedback state
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [lastMainTab, setLastMainTab] = useState<"url" | "studio">("url");
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [undoToast, setUndoToast] = useState<UndoAction | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (activeTab === "url" || activeTab === "studio") {
      setLastMainTab(activeTab);
    }
  }, [activeTab]);

  useEffect(() => {
    if (!showMoreMenu) return;
    function onDocClick(e: MouseEvent) {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setShowMoreMenu(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setShowMoreMenu(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [showMoreMenu]);

  const showUndo = useCallback((message: string, onUndo: () => void) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoToast({ message, onUndo });
    undoTimerRef.current = setTimeout(() => {
      setUndoToast(null);
    }, 6000);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setKeepTtsTags(
      (channelConfig.voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts") ===
        "gemini-3.8-flash-tts"
    );
  }, [channelConfig.voiceProfile.ttsModel, hydrated]);

  const currentProject = useMemo(
    () => projects.find((p) => p.slug === selectedGameSlug) ?? projects[0],
    [projects, selectedGameSlug]
  );

  const visibleScriptsForGame = useMemo(() => {
    if (!currentProject) return [];
    return showSampleScripts
      ? currentProject.scripts
      : currentProject.scripts.filter((s) => Boolean(s.isCustom));
  }, [currentProject, showSampleScripts]);

  const sampleScriptsCount = useMemo(() => {
    if (!currentProject) return 0;
    return currentProject.scripts.filter((s) => !s.isCustom).length;
  }, [currentProject]);

  const filteredScripts = useMemo(() => {
    return visibleScriptsForGame.filter((s) => {
      if (langFilter !== "all" && s.lang !== langFilter) return false;
      if (formatFilter !== "all" && s.format !== formatFilter) return false;
      return true;
    });
  }, [visibleScriptsForGame, langFilter, formatFilter]);

  const currentScript = useMemo(() => {
    if (!filteredScripts.length) return null;
    return (
      filteredScripts.find((s) => s.id === selectedScriptId) ??
      filteredScripts.find((s) => s.lang === "th") ??
      filteredScripts[0]
    );
  }, [filteredScripts, selectedScriptId]);

  const ttsResult = useMemo(() => {
    if (!currentScript || !currentProject) return null;
    return buildTtsExport(currentScript, currentProject.glossary, keepTtsTags);
  }, [currentScript, currentProject, keepTtsTags]);

  const libraryPreviewStats = useMemo(() => {
    const statsById = new Map<
      string,
      { chars: number; formattedRange: string }
    >();
    if (!showLibrary || !currentProject) return statsById;
    for (const script of filteredScripts) {
      const preview = buildTtsExport(script, currentProject.glossary, false);
      statsById.set(script.id, {
        chars: preview.stats.chars,
        formattedRange: preview.stats.formattedRange,
      });
    }
    return statsById;
  }, [showLibrary, filteredScripts, currentProject]);

  const fullTtsEstimate = useMemo(() => {
    if (!ttsResult || !currentScript) return null;
    return estimateTtsTokens(ttsResult.fullText, currentScript.lang);
  }, [ttsResult, currentScript]);

  const subtitleResult = useMemo(() => {
    if (!currentScript) return null;
    return buildSubtitleExport(currentScript);
  }, [currentScript]);

  const guardrailCheck = useMemo(() => {
    if (!currentScript || !ttsResult) return null;
    const g = channelConfig.pacingGuardrails;
    if (currentScript.format === "short") {
      if (currentScript.lang === "th") {
        const over = ttsResult.stats.chars > g.shortMaxCharsTh;
        return {
          over,
          label: over
            ? `เกินเกณฑ์คลิปสั้นไทย (${ttsResult.stats.chars}/${g.shortMaxCharsTh} ตัวอักษร)`
            : `คลิปสั้นไทย ${ttsResult.stats.chars}/${g.shortMaxCharsTh} ตัวอักษร`,
        };
      }
      const over = ttsResult.stats.words > g.shortMaxWordsEn;
      return {
        over,
        label: over
          ? `เกินเกณฑ์คลิปสั้นอังกฤษ (${ttsResult.stats.words}/${g.shortMaxWordsEn} คำ)`
          : `คลิปสั้นอังกฤษ ${ttsResult.stats.words}/${g.shortMaxWordsEn} คำ`,
      };
    }
    return {
      over: false,
      label:
        currentScript.lang === "th"
          ? "คลิปยาวไทย"
          : "คลิปยาวอังกฤษ",
    };
  }, [currentScript, ttsResult, channelConfig.pacingGuardrails]);

  const filteredGlossary = useMemo(() => {
    if (!currentProject) return [];
    const q = glossarySearch.trim().toLowerCase();
    if (!q) return currentProject.glossary;
    return currentProject.glossary.filter(
      (t) =>
        t.source.toLowerCase().includes(q) ||
        t.th_tts.toLowerCase().includes(q) ||
        t.en_tts.toLowerCase().includes(q)
    );
  }, [currentProject, glossarySearch]);

  const {
    ttsGeneratingKey,
    ttsError,
    setTtsError,
    ttsAudioMap,
    generateTts,
  } = useTtsAudio({
    ttsEnabled,
    currentScript,
    voiceProfile: channelConfig.voiceProfile,
    keepTtsTags,
  });

  const handleCopy = useCallback(async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }, []);

  // Keyboard shortcut: Ctrl/Cmd + Shift + C copies full TTS script
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "c" &&
        activeTab === "studio" &&
        ttsResult?.fullText
      ) {
        e.preventDefault();
        handleCopy(ttsResult.fullText, "full-tts");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, ttsResult, handleCopy]);

  function updateCurrentProject(updater: (proj: GameProject) => GameProject) {
    if (!currentProject) return;
    setProjects((prev) =>
      prev.map((p) => (p.slug === currentProject.slug ? updater(p) : p))
    );
  }

  function updateCurrentScript(updater: (script: GameScript) => GameScript) {
    if (!currentScript) return;
    updateCurrentProject((proj) => ({
      ...proj,
      scripts: proj.scripts.map((s) =>
        s.id === currentScript.id ? updater(s) : s
      ),
    }));
  }

  function handleUpdateBeat(
    beatId: string,
    field: keyof ScriptBeat,
    value: string
  ) {
    updateCurrentScript((script) => ({
      ...script,
      beats: script.beats.map((b) =>
        b.id === beatId ? { ...b, [field]: value } : b
      ),
    }));
  }

  function handleInsertTagIntoBeat(
    beatId: string,
    currentText: string,
    tag: string
  ) {
    const el = beatTextareaRefs.current[beatId];
    const insertStr = `${tag} `;
    if (el) {
      const start = el.selectionStart ?? currentText.length;
      const end = el.selectionEnd ?? start;
      const before = currentText.slice(0, start);
      const after = currentText.slice(end);
      const needsLeadingSpace = before.length > 0 && !/[\s\n]$/.test(before);
      const nextText = `${before}${needsLeadingSpace ? " " : ""}${insertStr}${after}`;
      handleUpdateBeat(beatId, "spoken", nextText);
      const nextCursor =
        before.length + (needsLeadingSpace ? 1 : 0) + insertStr.length;
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      });
    } else {
      const nextText = currentText
        ? `${currentText.trimEnd()} ${insertStr}`
        : insertStr;
      handleUpdateBeat(beatId, "spoken", nextText);
    }
  }

  function handleAddBeat() {
    if (!currentScript) return;
    const nextNum = String(currentScript.beats.length + 1).padStart(2, "0");
    const newBeat: ScriptBeat = {
      id: `beat_${nextNum}_${Date.now()}`,
      heading: `[${nextNum}] ท่อนใหม่`,
      visual: "",
      onScreen: "",
      spoken: "",
    };
    updateCurrentScript((script) => ({
      ...script,
      beats: [...script.beats, newBeat],
    }));
    setExpandedBeatIds((prev) => ({ ...prev, [newBeat.id]: true }));
  }

  function handleDeleteBeat(beatId: string) {
    if (!currentScript || currentScript.beats.length <= 1) return;
    updateCurrentScript((script) => ({
      ...script,
      beats: script.beats.filter((b) => b.id !== beatId),
    }));
  }

  function handleCreateFromBlueprint(params: {
    blueprintId: BlueprintId;
    lang: ScriptLang;
    topic: string;
    referenceUrl?: string;
  }) {
    if (!currentProject) return;
    const created = createScriptFromBlueprint({
      blueprintId: params.blueprintId,
      gameSlug: currentProject.slug,
      gameName: currentProject.name,
      lang: params.lang,
      topic: params.topic,
      referenceUrl: params.referenceUrl,
      channelConfig,
    });

    updateCurrentProject((proj) => ({
      ...proj,
      scripts: [created, ...proj.scripts],
    }));
    setSelectedScriptId(created.id);
    setLangFilter("all");
    setFormatFilter("all");
    setShowBlueprintModal(false);
    setActiveTab("studio");
  }

  function handleDeleteScript(scriptId: string) {
    if (!currentProject) return;
    const targetSlug = currentProject.slug;
    const removedIdx = currentProject.scripts.findIndex(
      (s) => s.id === scriptId
    );
    const removedScript = currentProject.scripts[removedIdx];
    if (!removedScript) return;

    const remaining = currentProject.scripts.filter((s) => s.id !== scriptId);
    updateCurrentProject((proj) => ({
      ...proj,
      scripts: remaining,
    }));
    if (selectedScriptId === scriptId) {
      const nextVisible = showSampleScripts
        ? remaining
        : remaining.filter((s) => Boolean(s.isCustom));
      setSelectedScriptId(nextVisible[0]?.id ?? "");
    }

    showUndo(`ลบสคริปต์ "${removedScript.title}" แล้ว`, () => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.slug !== targetSlug) return p;
          const next = [...p.scripts];
          next.splice(Math.min(removedIdx, next.length), 0, removedScript);
          return { ...p, scripts: next };
        })
      );
      setSelectedScriptId(removedScript.id);
    });
  }

  function handleAddGlossaryTerm(e: React.FormEvent) {
    e.preventDefault();
    if (!newTermSource.trim()) return;
    const entry: GlossaryTerm = {
      source: newTermSource.trim(),
      th_tts: newTermTh.trim() || newTermSource.trim(),
      en_tts: newTermEn.trim() || newTermSource.trim(),
    };
    updateCurrentProject((proj) => ({
      ...proj,
      glossary: [entry, ...proj.glossary],
    }));
    setNewTermSource("");
    setNewTermTh("");
    setNewTermEn("");
    setShowAddTermForm(false);
  }

  function handleDeleteGlossaryTerm(source: string) {
    if (!currentProject) return;
    const targetSlug = currentProject.slug;
    const removedIdx = currentProject.glossary.findIndex(
      (t) => t.source === source
    );
    const removedTerm = currentProject.glossary[removedIdx];
    if (!removedTerm) return;

    updateCurrentProject((proj) => ({
      ...proj,
      glossary: proj.glossary.filter((t) => t.source !== source),
    }));

    showUndo(`ลบคำศัพท์ "${removedTerm.source}" แล้ว`, () => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.slug !== targetSlug) return p;
          const next = [...p.glossary];
          next.splice(Math.min(removedIdx, next.length), 0, removedTerm);
          return { ...p, glossary: next };
        })
      );
    });
  }

  function handleUpdateGlossaryTerm(
    index: number,
    field: keyof GlossaryTerm,
    value: string
  ) {
    updateCurrentProject((proj) => {
      const next = [...proj.glossary];
      next[index] = { ...next[index], [field]: value };
      return { ...proj, glossary: next };
    });
  }

  function mergeUniqueGlossary(
    existing: GlossaryTerm[],
    newTerms?: GlossaryTerm[]
  ) {
    if (!newTerms || newTerms.length === 0) return existing;
    const existingSet = new Set(existing.map((g) => g.source.toLowerCase()));
    const toAdd = newTerms.filter(
      (t) =>
        t.source?.trim() && !existingSet.has(t.source.trim().toLowerCase())
    );
    return [...toAdd, ...existing];
  }

  function makeUniqueSlug(base: string) {
    const existingSlugs = new Set(projects.map((p) => p.slug));
    let uniqueSlug = base;
    let suffix = 2;
    while (existingSlugs.has(uniqueSlug)) {
      uniqueSlug = `${base}-${suffix}`;
      suffix += 1;
    }
    return uniqueSlug;
  }

  async function handleBootstrapGameFromUrl(params: {
    url: string;
    nameHint?: string;
  }) {
    let clientKey: string | undefined;
    try {
      clientKey =
        localStorage.getItem("game_voice_studio_gemini_key_v1") || undefined;
    } catch {
      // ignore
    }

    const res = await fetch("/api/bootstrap-game", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: params.url,
        gameNameHint: params.nameHint,
        apiKey: clientKey,
      }),
    });

    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      game?: {
        name: string;
        slug: string;
        subtitle: string;
        factsMarkdown: string;
        glossary: GlossaryTerm[];
        sourceUrl: string;
      };
    };

    if (!res.ok || data.error || !data.game) {
      throw new Error(data.error || "วิเคราะห์ลิงก์เพื่อสร้างเกมไม่สำเร็จ");
    }

    const uniqueSlug = makeUniqueSlug(data.game.slug);
    const newProj: GameProject = {
      slug: uniqueSlug,
      name: data.game.name,
      subtitle: data.game.subtitle,
      profileMarkdown: `# Game Profile: ${data.game.name}\n\n- **Genre:** ${data.game.subtitle}\n- **Source:** ${data.game.sourceUrl}`,
      factsMarkdown: data.game.factsMarkdown,
      glossary: data.game.glossary,
      scripts: [],
      updatedAt: new Date().toISOString(),
    };

    setProjects((prev) => [...prev, newProj]);
    setSelectedGameSlug(uniqueSlug);
    setSelectedScriptId("");
    setShowNewGameForm(false);
    setActiveTab("url");
    setBootstrapNotice({
      gameName: newProj.name,
      glossaryCount: newProj.glossary.length,
    });
  }

  function handleCreateManualGame(params: { name: string; subtitle: string }) {
    const baseSlug =
      params.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `game-${Date.now()}`;
    const uniqueSlug = makeUniqueSlug(baseSlug);

    const newProj: GameProject = {
      slug: uniqueSlug,
      name: params.name,
      subtitle: params.subtitle || "Custom Game Project",
      profileMarkdown: `# Game Profile: ${params.name}\n\n- **Tone:** Fast-paced Gamer Guide`,
      factsMarkdown: `# ${params.name} — Facts & Mechanics\n\nเพิ่มข้อมูลจริงของเกม ระบบต่อสู้ ตัวละคร และตารางอัปเดตที่นี่`,
      glossary: [
        {
          source: params.name,
          th_tts: params.name,
          en_tts: params.name,
        },
      ],
      scripts: [],
      updatedAt: new Date().toISOString(),
    };

    setProjects((prev) => [...prev, newProj]);
    setSelectedGameSlug(uniqueSlug);
    setSelectedScriptId("");
    setShowNewGameForm(false);
    setActiveTab("url");
  }

  if (!currentProject) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-sm text-[#8d97ab]">
        ไม่พบโปรเจกต์เกมในโฟลเดอร์ <code className="mx-1 text-[#e2c275]">games/</code>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#0b0d12] text-[#f2f4f8]">
      <StudioHeader
        channelName={channelConfig.channelName}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        projects={projects}
        currentProject={currentProject}
        onChangeGame={(nextSlug) => {
          setSelectedGameSlug(nextSlug);
          const proj = projects.find((p) => p.slug === nextSlug);
          setSelectedScriptId(
            proj?.scripts.find((s) => s.isCustom)?.id ?? ""
          );
        }}
        onOpenNewGame={() => setShowNewGameForm(true)}
        showMoreMenu={showMoreMenu}
        onToggleMoreMenu={() => setShowMoreMenu((prev) => !prev)}
        onCloseMoreMenu={() => setShowMoreMenu(false)}
        moreMenuRef={moreMenuRef}
      />

      {/* Quiet Storage / Import Error Notice */}
      {storageError && (
        <div className="mx-auto mt-4 w-full max-w-[1440px] px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{storageError}</span>
            </span>
            <button
              type="button"
              onClick={dismissStorageError}
              aria-label="ปิดการแจ้งเตือน"
              className="text-amber-300/70 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bootstrap Success Notice */}
      {bootstrapNotice && (
        <div className="mx-auto mt-4 w-full max-w-[1440px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              สร้างเกม <strong className="text-white">{bootstrapNotice.gameName}</strong>{" "}
              เรียบร้อย พร้อม Facts และคำศัพท์{" "}
              <span className="tabular-nums">{bootstrapNotice.glossaryCount}</span> คำ
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setKnowledgeSubTab("facts");
                  setActiveTab("knowledge");
                  setBootstrapNotice(null);
                }}
                className="font-medium text-emerald-200 underline-offset-4 hover:underline"
              >
                เปิดดูข้อมูลเกม
              </button>
              <button
                type="button"
                onClick={() => setBootstrapNotice(null)}
                aria-label="ปิดการแจ้งเตือน"
                className="text-emerald-300/70 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* TAB 1: URL -> SCRIPT (kept mounted to preserve draft analysis) */}
        <div className={activeTab === "url" ? "block" : "hidden"}>
          <UrlToScriptTab
            project={currentProject}
            channelConfig={channelConfig}
            onNavigate={(target) => {
              if (target === "settings") {
                setActiveTab("settings");
              } else {
                setKnowledgeSubTab(target);
                setActiveTab("knowledge");
              }
            }}
            onAddGlossaryTerms={(newTerms) =>
              updateCurrentProject((proj) => ({
                ...proj,
                glossary: mergeUniqueGlossary(proj.glossary, newTerms),
              }))
            }
            onUpdateFacts={(nextFacts, newTerms) =>
              updateCurrentProject((proj) => ({
                ...proj,
                factsMarkdown: nextFacts,
                glossary: mergeUniqueGlossary(proj.glossary, newTerms),
              }))
            }
            onScriptGenerated={(newScript) => {
              updateCurrentProject((proj) => ({
                ...proj,
                scripts: [newScript, ...proj.scripts],
              }));
              const hasTags = newScript.beats.some((b) =>
                /\[[a-zA-Z0-9_\-\s]+\]|<[a-z]+>|\|[a-z]+\|/i.test(b.spoken)
              );
              if (typeof newScript.includeTtsTags === "boolean") {
                setKeepTtsTags(newScript.includeTtsTags);
              } else if (hasTags) {
                setKeepTtsTags(true);
              }
              setSelectedScriptId(newScript.id);
              setLangFilter("all");
              setFormatFilter("all");
              setActiveTab("studio");
            }}
          />
        </div>

        {/* TAB 2: SCRIPT & VOICE STUDIO */}
        {activeTab === "studio" && (
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#f2f4f8]">
                สคริปต์ &amp; เสียง
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#9aa3b5]">
                {currentScript && (
                  <button
                    type="button"
                    onClick={() => setShowLibrary((v) => !v)}
                    className="whitespace-nowrap tabular-nums underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
                  >
                    {showLibrary
                      ? "ซ่อนรายการ"
                      : `รายการสคริปต์ (${visibleScriptsForGame.length})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowBlueprintModal(true)}
                  className="whitespace-nowrap underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
                >
                  สร้างใหม่
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  title={
                    guardrailCheck?.over
                      ? `${guardrailCheck.label} — แตะเพื่อแก้เกณฑ์`
                      : undefined
                  }
                  aria-label={
                    guardrailCheck?.over
                      ? `ตั้งค่าเสียง (${guardrailCheck.label})`
                      : "ตั้งค่าเสียง"
                  }
                  className={`inline-flex items-center gap-1 whitespace-nowrap underline underline-offset-4 transition ${
                    guardrailCheck?.over
                      ? "text-amber-300 decoration-amber-300/40 hover:text-amber-200 hover:decoration-amber-200/70"
                      : "decoration-white/15 hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
                  }`}
                >
                  <span>ตั้งค่าเสียง</span>
                  {guardrailCheck?.over && (
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>
            </div>

            {!currentScript ? (
              <div className="mx-auto my-8 flex w-full max-w-lg flex-col items-center px-6 py-14 text-center">
                <h3 className="text-lg font-semibold tracking-tight text-[#f2f4f8]">
                  ยังไม่มีสคริปต์ในโปรเจกต์นี้
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9aa3b5]">
                  วางลิงก์ YouTube เพื่อสร้างสคริปต์ชุดแรก หรือกดสร้างใหม่ด้านบนเพื่อเริ่มจากแม่พิมพ์เปล่า
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("url")}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#e2c275] px-5 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291]"
                  >
                    ไปสร้างจาก URL
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                {sampleScriptsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowSampleScripts(true)}
                    className="mt-5 text-xs text-[#8d97ab] underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
                  >
                    ดูสคริปต์ตัวอย่าง ({sampleScriptsCount})
                  </button>
                )}
              </div>
            ) : (
              <>
                <div
                  role="tablist"
                  aria-label="สลับมุมมองสคริปต์"
                  className="grid grid-cols-2 gap-1 rounded-xl bg-[#11141c] p-1 ring-1 ring-white/[0.08] lg:hidden"
                >
                  {(
                    [
                      { id: "editor", label: "แก้ไขบท" },
                      { id: "output", label: "ผลลัพธ์ & คัดลอก" },
                    ] as const
                  ).map((pane) => {
                    const active = mobileStudioPane === pane.id;
                    return (
                      <button
                        key={pane.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setMobileStudioPane(pane.id)}
                        className={`whitespace-nowrap rounded-lg py-2 text-xs font-medium transition ${
                          active
                            ? "bg-[#1b2030] text-[#f2f4f8] shadow-sm"
                            : "text-[#8d97ab] hover:text-[#c5ccda]"
                        }`}
                      >
                        {pane.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                  {showLibrary && (
                    <ScriptLibraryPanel
                      scripts={filteredScripts}
                      selectedScriptId={currentScript?.id}
                      previewStats={libraryPreviewStats}
                      langFilter={langFilter}
                      onChangeLangFilter={setLangFilter}
                      formatFilter={formatFilter}
                      onChangeFormatFilter={setFormatFilter}
                      sampleScriptsCount={sampleScriptsCount}
                      showSampleScripts={showSampleScripts}
                      onToggleSampleScripts={(checked) => {
                        setShowSampleScripts(checked);
                        if (
                          !checked &&
                          currentProject &&
                          !currentProject.scripts.some((s) => s.isCustom)
                        ) {
                          setShowLibrary(false);
                        }
                      }}
                      onSelectScript={setSelectedScriptId}
                      onDeleteScript={handleDeleteScript}
                    />
                  )}

                  <ScriptEditorPanel
                    script={currentScript}
                    ttsResult={ttsResult}
                    mobileVisible={mobileStudioPane === "editor"}
                    showLibrary={showLibrary}
                    expandedBeatIds={expandedBeatIds}
                    onChangeExpandedBeatIds={setExpandedBeatIds}
                    expandedBeatCueIds={expandedBeatCueIds}
                    onChangeExpandedBeatCueIds={setExpandedBeatCueIds}
                    openTagPickerBeatId={openTagPickerBeatId}
                    onChangeOpenTagPickerBeatId={setOpenTagPickerBeatId}
                    beatTextareaRefs={beatTextareaRefs}
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                    onUpdateTitle={(title) =>
                      updateCurrentScript((s) => ({ ...s, title }))
                    }
                    onUpdateBeat={handleUpdateBeat}
                    onInsertTagIntoBeat={handleInsertTagIntoBeat}
                    onAddBeat={handleAddBeat}
                    onDeleteBeat={handleDeleteBeat}
                  />

                  <TtsOutputPanel
                    script={currentScript}
                    ttsResult={ttsResult}
                    subtitleResult={subtitleResult}
                    fullTtsEstimate={fullTtsEstimate}
                    guardrailCheck={guardrailCheck}
                    channelConfig={channelConfig}
                    onUpdateVoiceProfile={(patch) =>
                      setChannelConfig((prev) => ({
                        ...prev,
                        voiceProfile: {
                          ...prev.voiceProfile,
                          ...patch,
                        },
                      }))
                    }
                    mobileVisible={mobileStudioPane === "output"}
                    showLibrary={showLibrary}
                    outputTab={outputTab}
                    onChangeOutputTab={setOutputTab}
                    ttsEnabled={ttsEnabled}
                    onToggleTtsEnabled={() => {
                      setTtsEnabled((prev) => !prev);
                      setTtsError(null);
                    }}
                    showVoiceSelector={showVoiceSelector}
                    onToggleVoiceSelector={() =>
                      setShowVoiceSelector((prev) => !prev)
                    }
                    keepTtsTags={keepTtsTags}
                    onChangeKeepTtsTags={setKeepTtsTags}
                    showOutputDetails={showOutputDetails}
                    onToggleOutputDetails={() =>
                      setShowOutputDetails((prev) => !prev)
                    }
                    expandedOutputContent={expandedOutputContent}
                    onChangeExpandedOutputContent={setExpandedOutputContent}
                    expandedOutputBeatIds={expandedOutputBeatIds}
                    onChangeExpandedOutputBeatIds={setExpandedOutputBeatIds}
                    ttsGeneratingKey={ttsGeneratingKey}
                    ttsError={ttsError}
                    ttsAudioMap={ttsAudioMap}
                    onGenerateTts={generateTts}
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                    onOpenSettings={() => setActiveTab("settings")}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: GAME KNOWLEDGE HUB */}
        {activeTab === "knowledge" && (
          <KnowledgeHubTab
            project={currentProject}
            lastMainTab={lastMainTab}
            onBack={() => setActiveTab(lastMainTab)}
            subTab={knowledgeSubTab}
            onChangeSubTab={setKnowledgeSubTab}
            glossarySearch={glossarySearch}
            onChangeSearch={setGlossarySearch}
            filteredGlossary={filteredGlossary}
            showAddTermForm={showAddTermForm}
            onToggleAddTermForm={() => setShowAddTermForm((v) => !v)}
            onCloseAddTermForm={() => setShowAddTermForm(false)}
            newTermSource={newTermSource}
            onChangeNewTermSource={setNewTermSource}
            newTermTh={newTermTh}
            onChangeNewTermTh={setNewTermTh}
            newTermEn={newTermEn}
            onChangeNewTermEn={setNewTermEn}
            onAddGlossaryTerm={handleAddGlossaryTerm}
            onUpdateGlossaryTerm={handleUpdateGlossaryTerm}
            onDeleteGlossaryTerm={handleDeleteGlossaryTerm}
            onSaveFacts={(nextFacts, newTerms) =>
              updateCurrentProject((proj) => ({
                ...proj,
                factsMarkdown: nextFacts,
                glossary: mergeUniqueGlossary(proj.glossary, newTerms),
              }))
            }
          />
        )}

        {/* TAB 4: CHANNEL SETTINGS */}
        {activeTab === "settings" && (
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
            <button
              type="button"
              onClick={() => setActiveTab(lastMainTab)}
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#8d97ab] transition hover:text-[#e2c275]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              กลับไปหน้า{lastMainTab === "studio" ? "สคริปต์ & เสียง" : "สร้างจาก URL"}
            </button>
            <ChannelSettingsTab
              config={channelConfig}
              projects={projects}
              onChangeConfig={setChannelConfig}
              onImportBackup={importBackup}
              onExportBackup={exportBackup}
              onExportChannelConfig={() =>
                downloadTextFile(
                  "channel-config.json",
                  JSON.stringify(channelConfig, null, 2),
                  "application/json;charset=utf-8"
                )
              }
              onRequestReset={() => setShowResetConfirm(true)}
            />
          </div>
        )}
      </main>

      {/* Undo Toast */}
      {undoToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-4 rounded-xl border border-white/15 bg-[#171b26] px-4 py-3 text-xs text-[#f2f4f8] shadow-2xl"
        >
          <span>{undoToast.message}</span>
          <button
            type="button"
            onClick={() => {
              undoToast.onUndo();
              setUndoToast(null);
            }}
            className="font-semibold text-[#e2c275] transition hover:text-[#ecd291]"
          >
            เลิกทำ
          </button>
          <button
            type="button"
            onClick={() => setUndoToast(null)}
            aria-label="ปิด"
            className="text-[#7d879b] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Reset Confirm Dialog */}
      <ConfirmDialog
        open={showResetConfirm}
        title="รีเซ็ตข้อมูลกลับค่าเริ่มต้น?"
        description="การแก้ไขสคริปต์ คำศัพท์ Facts และการตั้งค่าช่องที่เก็บไว้ในเบราว์เซอร์นี้จะถูกล้างทั้งหมด และไม่สามารถย้อนกลับได้"
        confirmLabel="รีเซ็ตทั้งหมด"
        destructive
        onConfirm={() => {
          resetToRepoDefaults();
          setShowResetConfirm(false);
        }}
        onCancel={() => setShowResetConfirm(false)}
      />

      {/* Add New Game Modal */}
      {showNewGameForm && (
        <NewGameModal
          onCreateBootstrapGame={handleBootstrapGameFromUrl}
          onCreateManualGame={handleCreateManualGame}
          onClose={() => setShowNewGameForm(false)}
        />
      )}

      {/* Blueprint Creator Modal */}
      {showBlueprintModal && (
        <BlueprintModal
          gameName={currentProject.name}
          onCreate={handleCreateFromBlueprint}
          onClose={() => setShowBlueprintModal(false)}
        />
      )}
    </div>
  );
}
