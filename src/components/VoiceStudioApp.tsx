"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Clapperboard,
  Clock,
  Copy,
  Download,
  FileText,
  Gamepad2,
  Languages,
  Loader2,
  Lock,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  SmilePlus,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  X,
  Youtube,
} from "lucide-react";
import AudioTagPicker from "@/components/AudioTagPicker";
import ChannelSettingsTab from "@/components/ChannelSettingsTab";
import GameFactsPanel from "@/components/GameFactsPanel";
import UrlToScriptTab from "@/components/UrlToScriptTab";
import {
  SCRIPT_BLUEPRINTS,
  createScriptFromBlueprint,
} from "@/lib/blueprints";
import {
  buildCardboardEditPrompt,
  buildTtsExport,
  serializeScriptToMarkdown,
} from "@/lib/ttsEngine";
import type {
  BlueprintId,
  ChannelConfig,
  GameProject,
  GameScript,
  GlossaryTerm,
  ScriptBeat,
  ScriptFormat,
  ScriptLang,
  StudioBackupBundle,
} from "@/lib/types";

const PROJECTS_STORAGE_KEY = "game_voice_studio_state_v2";
const CONFIG_STORAGE_KEY = "game_voice_studio_channel_config_v1";
const UI_PREFS_STORAGE_KEY = "game_voice_studio_ui_prefs_v1";

type ActiveTab = "url" | "studio" | "knowledge" | "settings";
type KnowledgeSubTab = "glossary" | "facts";
type OutputSubTab = "full" | "beats" | "cardboard";

interface Props {
  initialProjects: GameProject[];
  initialChannelConfig: ChannelConfig;
}

function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/plain;charset=utf-8"
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function VoiceStudioApp({
  initialProjects,
  initialChannelConfig,
}: Props) {
  const [projects, setProjects] = useState<GameProject[]>(initialProjects);
  const [channelConfig, setChannelConfig] =
    useState<ChannelConfig>(initialChannelConfig);
  const [hydrated, setHydrated] = useState(false);

  const [selectedGameSlug, setSelectedGameSlug] = useState<string>(
    initialProjects[0]?.slug ?? "silver-palace"
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("url");
  const [knowledgeSubTab, setKnowledgeSubTab] =
    useState<KnowledgeSubTab>("glossary");
  const [outputTab, setOutputTab] = useState<OutputSubTab>("full");

  const [langFilter, setLangFilter] = useState<"all" | ScriptLang>("all");
  const [formatFilter, setFormatFilter] = useState<"all" | ScriptFormat>("all");
  const [selectedScriptId, setSelectedScriptId] = useState<string>("");
  const [showLibrary, setShowLibrary] = useState(true);
  const [showSampleScripts, setShowSampleScripts] = useState(false);

  const [keepV3Tags, setKeepV3Tags] = useState(
    initialChannelConfig.voiceProfile.defaultModel === "eleven_v3"
  );
  const [openTagPickerBeatId, setOpenTagPickerBeatId] = useState<string | null>(
    null
  );
  const beatTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>(
    {}
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Glossary state
  const [glossarySearch, setGlossarySearch] = useState("");
  const [newTermSource, setNewTermSource] = useState("");
  const [newTermTh, setNewTermTh] = useState("");
  const [newTermEn, setNewTermEn] = useState("");

  // New Game modal state (URL AI Bootstrap + Manual fallback)
  const [showNewGameForm, setShowNewGameForm] = useState(false);
  const [newGameMode, setNewGameMode] = useState<"url" | "manual">("url");
  const [newGameUrl, setNewGameUrl] = useState("");
  const [newGameName, setNewGameName] = useState("");
  const [newGameSubtitle, setNewGameSubtitle] = useState("");
  const [bootstrappingGame, setBootstrappingGame] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [bootstrapNotice, setBootstrapNotice] = useState<{
    gameName: string;
    glossaryCount: number;
  } | null>(null);

  // Blueprint New Script modal state
  const [showBlueprintModal, setShowBlueprintModal] = useState(false);
  const [bpChoice, setBpChoice] = useState<BlueprintId>("3-mistakes-short");
  const [bpLang, setBpLang] = useState<ScriptLang>("th");
  const [bpTopic, setBpTopic] = useState("");
  const [bpRefUrl, setBpRefUrl] = useState("");

  // Hydrate from localStorage safely
  useEffect(() => {
    try {
      const savedProjects = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (savedProjects) {
        const parsed = JSON.parse(savedProjects) as GameProject[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setProjects(parsed);
          setSelectedGameSlug(parsed[0].slug);
          const firstCustom = parsed[0].scripts.find((s) => s.isCustom);
          setSelectedScriptId(firstCustom?.id ?? "");
        }
      }

      const savedUi = localStorage.getItem(UI_PREFS_STORAGE_KEY);
      if (savedUi) {
        const parsedUi = JSON.parse(savedUi) as {
          showLibrary?: boolean;
          showSampleScripts?: boolean;
        };
        if (typeof parsedUi.showLibrary === "boolean") {
          setShowLibrary(parsedUi.showLibrary);
        }
        if (typeof parsedUi.showSampleScripts === "boolean") {
          setShowSampleScripts(parsedUi.showSampleScripts);
        }
      }

      const savedCfg = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (savedCfg) {
        const parsedCfg = JSON.parse(savedCfg) as ChannelConfig;
        if (parsedCfg?.voiceProfile) {
          setChannelConfig({
            ...initialChannelConfig,
            ...parsedCfg,
            voiceProfile: {
              ...initialChannelConfig.voiceProfile,
              ...parsedCfg.voiceProfile,
            },
            pacingGuardrails: {
              ...initialChannelConfig.pacingGuardrails,
              ...(parsedCfg.pacingGuardrails ?? {}),
            },
            cardboardSpecs: {
              ...initialChannelConfig.cardboardSpecs,
              ...(parsedCfg.cardboardSpecs ?? {}),
            },
          });
        }
      }
    } catch {
      // Ignore corrupt local storage
    } finally {
      setHydrated(true);
    }
  }, [initialChannelConfig]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(channelConfig));
      localStorage.setItem(
        UI_PREFS_STORAGE_KEY,
        JSON.stringify({ showLibrary, showSampleScripts })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [projects, channelConfig, showLibrary, showSampleScripts, hydrated]);

  // Auto-sync Keep v3 [tags] toggle whenever user switches locked model in Channel Lock
  useEffect(() => {
    if (!hydrated) return;
    setKeepV3Tags(channelConfig.voiceProfile.defaultModel === "eleven_v3");
  }, [channelConfig.voiceProfile.defaultModel, hydrated]);

  const currentProject = useMemo(
    () => projects.find((p) => p.slug === selectedGameSlug) ?? projects[0],
    [projects, selectedGameSlug]
  );

  const visibleScriptsForGame = useMemo(() => {
    if (!currentProject) return [];
    if (showSampleScripts) return currentProject.scripts;
    return currentProject.scripts.filter((s) => Boolean(s.isCustom));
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
    if (!currentProject) return null;
    if (visibleScriptsForGame.length === 0) return null;
    return (
      visibleScriptsForGame.find((s) => s.id === selectedScriptId) ??
      filteredScripts[0] ??
      visibleScriptsForGame[0] ??
      null
    );
  }, [currentProject, visibleScriptsForGame, selectedScriptId, filteredScripts]);

  const ttsResult = useMemo(() => {
    if (!currentScript || !currentProject) return null;
    return buildTtsExport(currentScript, currentProject.glossary, keepV3Tags);
  }, [currentScript, currentProject, keepV3Tags]);

  const cardboardPrompt = useMemo(() => {
    if (!currentScript) return "";
    return buildCardboardEditPrompt(currentScript, channelConfig);
  }, [currentScript, channelConfig]);

  const guardrailCheck = useMemo(() => {
    if (!currentScript || !ttsResult) return null;
    const g = channelConfig.pacingGuardrails;
    if (currentScript.format === "short") {
      if (currentScript.lang === "th") {
        const over = ttsResult.stats.chars > g.shortMaxCharsTh;
        return {
          over,
          label: over
            ? `เกินเกณฑ์ Short TH (${ttsResult.stats.chars}/${g.shortMaxCharsTh} chars)`
            : `ผ่านเกณฑ์ Short TH (${ttsResult.stats.chars}/${g.shortMaxCharsTh} chars)`,
        };
      }
      const over = ttsResult.stats.words > g.shortMaxWordsEn;
      return {
        over,
        label: over
          ? `Over Short EN limit (${ttsResult.stats.words}/${g.shortMaxWordsEn} words)`
          : `On-target Short EN (${ttsResult.stats.words}/${g.shortMaxWordsEn} words)`,
      };
    }
    if (currentScript.lang === "th") {
      return {
        over: false,
        label: `Long TH (${ttsResult.stats.chars}/${g.longTargetCharsTh} target chars)`,
      };
    }
    return {
      over: false,
      label: `Long EN (${ttsResult.stats.words}/${g.longTargetWordsEn} target words)`,
    };
  }, [currentScript, ttsResult, channelConfig]);

  const lockedVoiceSummary = useMemo(() => {
    if (!currentScript) return "";
    const vp = channelConfig.voiceProfile;
    const voiceName =
      currentScript.lang === "th" ? vp.thVoiceName : vp.enVoiceName;
    const speed =
      currentScript.format === "short" ? vp.shortSpeed : vp.longSpeed;
    const stability =
      currentScript.format === "short" ? vp.shortStability : vp.longStability;
    return `${voiceName} • ${vp.defaultModel} • Speed ${speed} • Stability ${stability}`;
  }, [currentScript, channelConfig]);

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

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }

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

  function handleInsertTagIntoBeat(beatId: string, currentText: string, tag: string) {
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
      heading: `[${nextNum}] NEW BEAT`,
      visual: "",
      onScreen: "",
      spoken: "",
    };
    updateCurrentScript((script) => ({
      ...script,
      beats: [...script.beats, newBeat],
    }));
  }

  function handleDeleteBeat(beatId: string) {
    if (!currentScript || currentScript.beats.length <= 1) return;
    updateCurrentScript((script) => ({
      ...script,
      beats: script.beats.filter((b) => b.id !== beatId),
    }));
  }

  function handleCreateFromBlueprint(e: React.FormEvent) {
    e.preventDefault();
    if (!currentProject) return;
    const created = createScriptFromBlueprint({
      blueprintId: bpChoice,
      gameSlug: currentProject.slug,
      gameName: currentProject.name,
      lang: bpLang,
      topic: bpTopic,
      referenceUrl: bpRefUrl.trim() || undefined,
      channelConfig,
    });

    updateCurrentProject((proj) => ({
      ...proj,
      scripts: [created, ...proj.scripts],
    }));
    setSelectedScriptId(created.id);
    setLangFilter("all");
    setFormatFilter("all");
    setBpTopic("");
    setBpRefUrl("");
    setShowBlueprintModal(false);
    setActiveTab("studio");
  }

  function handleDeleteScript(scriptId: string) {
    if (!currentProject) return;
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
  }

  function handleDeleteGlossaryTerm(source: string) {
    updateCurrentProject((proj) => ({
      ...proj,
      glossary: proj.glossary.filter((t) => t.source !== source),
    }));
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

  async function handleBootstrapGameFromUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!newGameUrl.trim()) return;
    setBootstrappingGame(true);
    setBootstrapError(null);

    try {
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
          url: newGameUrl.trim(),
          gameNameHint: newGameName.trim() || undefined,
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

      const existingSlugs = new Set(projects.map((p) => p.slug));
      let uniqueSlug = data.game.slug;
      let suffix = 2;
      while (existingSlugs.has(uniqueSlug)) {
        uniqueSlug = `${data.game.slug}-${suffix}`;
        suffix += 1;
      }

      const newProj: GameProject = {
        slug: uniqueSlug,
        name: data.game.name,
        subtitle: data.game.subtitle,
        profileMarkdown: `# Game Profile: ${data.game.name}\n\n- **Genre:** ${data.game.subtitle}\n- **Source:** ${data.game.sourceUrl}`,
        factsMarkdown: data.game.factsMarkdown,
        glossary: data.game.glossary,
        scripts: [],
      };

      setProjects((prev) => [...prev, newProj]);
      setSelectedGameSlug(uniqueSlug);
      setSelectedScriptId("");
      setNewGameUrl("");
      setNewGameName("");
      setNewGameSubtitle("");
      setShowNewGameForm(false);
      setActiveTab("url");
      setBootstrapNotice({
        gameName: newProj.name,
        glossaryCount: newProj.glossary.length,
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

  function handleCreateGame(e: React.FormEvent) {
    e.preventDefault();
    if (!newGameName.trim()) return;
    const baseSlug =
      newGameName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `game-${Date.now()}`;

    const existingSlugs = new Set(projects.map((p) => p.slug));
    let uniqueSlug = baseSlug;
    let suffix = 2;
    while (existingSlugs.has(uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const newProj: GameProject = {
      slug: uniqueSlug,
      name: newGameName.trim(),
      subtitle: newGameSubtitle.trim() || "Custom Game Project",
      profileMarkdown: `# Game Profile: ${newGameName.trim()}\n\n- **Tone:** Fast-paced Gamer Guide`,
      factsMarkdown: `# ${newGameName.trim()} — Facts & Mechanics\n\nเพิ่มข้อมูลจริงของเกม ระบบต่อสู้ ตัวละคร และตารางอัปเดตที่นี่เพื่อใช้อ้างอิงตอนเขียนสคริปต์`,
      glossary: [
        {
          source: newGameName.trim(),
          th_tts: newGameName.trim(),
          en_tts: newGameName.trim(),
        },
      ],
      scripts: [],
    };

    setProjects((prev) => [...prev, newProj]);
    setSelectedGameSlug(uniqueSlug);
    setSelectedScriptId("");
    setNewGameName("");
    setNewGameSubtitle("");
    setShowNewGameForm(false);
    setActiveTab("url");
  }

  function handleExportBackup() {
    const bundle: StudioBackupBundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      channelConfig,
      projects,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `game-voice-studio-backup-${stamp}.json`,
      JSON.stringify(bundle, null, 2),
      "application/json;charset=utf-8"
    );
  }

  function handleImportBackup(bundle: StudioBackupBundle) {
    if (bundle.channelConfig) {
      setChannelConfig({
        ...initialChannelConfig,
        ...bundle.channelConfig,
      });
    }
    if (bundle.projects?.length > 0) {
      setProjects(bundle.projects);
      setSelectedGameSlug(bundle.projects[0].slug);
      setSelectedScriptId(bundle.projects[0].scripts[0]?.id ?? "");
    }
  }

  function handleResetToRepoDefaults() {
    localStorage.removeItem(PROJECTS_STORAGE_KEY);
    localStorage.removeItem(CONFIG_STORAGE_KEY);
    localStorage.removeItem(UI_PREFS_STORAGE_KEY);
    setProjects(initialProjects);
    setChannelConfig(initialChannelConfig);
    setShowLibrary(true);
    setShowSampleScripts(false);
    setSelectedGameSlug(initialProjects[0]?.slug ?? "silver-palace");
    setSelectedScriptId("");
  }

  if (!currentProject) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-slate-400">
        No game projects found in <code className="mx-1 text-amber-300">games/</code>.
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#090b10] text-[#f3f5fa]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[#1d2231] bg-[#090b10]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2.5 px-3 py-2.5 sm:px-4 lg:flex-row lg:items-center lg:justify-between lg:px-6 lg:py-3">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#e2c275]/30 bg-gradient-to-br from-[#e2c275]/20 to-[#e2c275]/5 text-[#e2c275] sm:h-9 sm:w-9">
                <Mic className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h1 className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                    {channelConfig.channelName}
                  </h1>
                  <span className="shrink-0 rounded-full border border-[#e2c275]/30 bg-[#e2c275]/10 px-2 py-0.5 text-[10px] font-medium text-[#e2c275]">
                    Factory L1
                  </span>
                </div>
                <p className="hidden truncate text-xs text-slate-400 md:block">
                  Locked Voice DNA • 4 Blueprints • Multi-Game Cartridge
                </p>
              </div>
            </div>

            {/* Game Switcher + Reset visible right side on mobile */}
            <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
              <div className="flex items-center gap-1 rounded-lg border border-[#222738] bg-[#11141d] px-2 py-1">
                <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-[#e2c275]" />
                <select
                  value={currentProject.slug}
                  onChange={(e) => {
                    const nextSlug = e.target.value;
                    setSelectedGameSlug(nextSlug);
                    const proj = projects.find((p) => p.slug === nextSlug);
                    setSelectedScriptId(proj?.scripts[0]?.id ?? "");
                  }}
                  className="max-w-[115px] truncate bg-transparent text-xs font-medium text-white outline-none sm:max-w-[160px]"
                >
                  {projects.map((p) => (
                    <option
                      key={p.slug}
                      value={p.slug}
                      className="bg-[#11141d] text-white"
                    >
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setShowNewGameForm((v) => !v)}
                  title="Add New Game"
                  className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-[#e2c275]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                onClick={handleResetToRepoDefaults}
                title="Reset local edits"
                className="rounded-lg border border-[#222738] bg-[#11141d] p-1.5 text-slate-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Desktop Game Switcher + Horizontally Scrollable Mobile Tabs */}
          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden shrink-0 items-center gap-1.5 rounded-lg border border-[#222738] bg-[#11141d] px-2.5 py-1.5 lg:flex">
              <Gamepad2 className="h-4 w-4 shrink-0 text-[#e2c275]" />
              <select
                value={currentProject.slug}
                onChange={(e) => {
                  const nextSlug = e.target.value;
                  setSelectedGameSlug(nextSlug);
                  const proj = projects.find((p) => p.slug === nextSlug);
                  setSelectedScriptId(proj?.scripts[0]?.id ?? "");
                }}
                className="max-w-[180px] truncate bg-transparent text-xs font-medium text-white outline-none sm:text-sm"
              >
                {projects.map((p) => (
                  <option
                    key={p.slug}
                    value={p.slug}
                    className="bg-[#11141d] text-white"
                  >
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setShowNewGameForm((v) => !v)}
                title="Swap / Add New Game Cartridge"
                className="ml-1 rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-[#e2c275]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <nav className="no-scrollbar flex max-w-full flex-1 items-center gap-1 overflow-x-auto rounded-lg border border-[#222738] bg-[#11141d] p-1 lg:flex-initial">
              <button
                onClick={() => setActiveTab("url")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  activeTab === "url"
                    ? "bg-[#e2c275] text-[#0b0d12]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Wand2 className="h-3.5 w-3.5" />
                1. สร้างจาก URL
              </button>
              <button
                onClick={() => setActiveTab("studio")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  activeTab === "studio"
                    ? "bg-[#e2c275] text-[#0b0d12]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                2. สคริปต์ & เสียง
              </button>

              <span className="mx-1 h-4 w-px shrink-0 bg-[#262d42]" />

              <button
                onClick={() => setActiveTab("knowledge")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  activeTab === "knowledge"
                    ? "bg-white/15 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                คลังเกม
              </button>
              <button
                onClick={() => setActiveTab("settings")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  activeTab === "settings"
                    ? "bg-white/15 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                ตั้งค่าช่อง
              </button>
            </nav>

            <button
              onClick={handleResetToRepoDefaults}
              title="Reset local edits back to GitHub defaults"
              className="hidden shrink-0 items-center gap-1 rounded-lg border border-[#222738] bg-[#11141d] px-2.5 py-2 text-xs text-slate-400 transition hover:border-slate-600 hover:text-white lg:flex"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

      </header>

      {/* Success Toast Banner after AI Game Bootstrap */}
      {bootstrapNotice && (
        <div className="mx-auto mt-3 w-full max-w-[1600px] px-4 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                สร้างเกม <b className="text-white">{bootstrapNotice.gameName}</b> อัตโนมัติแล้ว! ได้ <b>Facts</b> + คำอ่าน <b>Glossary {bootstrapNotice.glossaryCount} คำ</b> พร้อมทำสคริปต์ทันที
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setKnowledgeSubTab("facts");
                  setActiveTab("knowledge");
                  setBootstrapNotice(null);
                }}
                className="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-medium text-emerald-200 hover:bg-emerald-500/30"
              >
                ดู Facts & Glossary
              </button>
              <button
                type="button"
                onClick={() => setBootstrapNotice(null)}
                className="rounded p-1 text-emerald-300/70 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 lg:p-6">
        {/* Keep URL -> Script mounted while hidden so analyzed story & 4 ideas persist smoothly */}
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
            onAddGlossaryTerms={(newTerms) => {
              updateCurrentProject((proj) => {
                const existingSet = new Set(
                  proj.glossary.map((g) => g.source.toLowerCase())
                );
                const toAdd = newTerms.filter(
                  (t) =>
                    t.source?.trim() &&
                    !existingSet.has(t.source.trim().toLowerCase())
                );
                return {
                  ...proj,
                  glossary: [...toAdd, ...proj.glossary],
                };
              });
            }}
            onUpdateFacts={(nextFacts, newTerms) => {
              updateCurrentProject((proj) => {
                let nextGlossary = proj.glossary;
                if (newTerms && newTerms.length > 0) {
                  const existingSet = new Set(
                    proj.glossary.map((g) => g.source.toLowerCase())
                  );
                  const toAdd = newTerms.filter(
                    (t) =>
                      t.source?.trim() &&
                      !existingSet.has(t.source.trim().toLowerCase())
                  );
                  nextGlossary = [...toAdd, ...proj.glossary];
                }
                return {
                  ...proj,
                  factsMarkdown: nextFacts,
                  glossary: nextGlossary,
                };
              });
            }}
            onScriptGenerated={(newScript) => {
              updateCurrentProject((proj) => ({
                ...proj,
                scripts: [newScript, ...proj.scripts],
              }));
              const hasV3 = newScript.beats.some((b) =>
                /\[[a-zA-Z0-9_\-\s]+\]/.test(b.spoken)
              );
              if (hasV3) setKeepV3Tags(true);
              setSelectedScriptId(newScript.id);
              setLangFilter("all");
              setFormatFilter("all");
              setActiveTab("studio");
            }}
          />
        </div>

        {activeTab === "studio" && (
          <div className="flex flex-col gap-4">
            {/* Compact Studio Toolbar: Open/Close Script Library + Toggle Starter Samples */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1f2433] bg-[#11141d] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLibrary((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    showLibrary
                      ? "border-[#e2c275]/50 bg-[#e2c275]/15 text-[#e2c275]"
                      : "border-[#283045] bg-[#0a0c12] text-slate-300 hover:text-white"
                  }`}
                >
                  {showLibrary ? (
                    <>
                      <PanelLeftClose className="h-3.5 w-3.5" />
                      ซ่อน Script Library
                    </>
                  ) : (
                    <>
                      <PanelLeftOpen className="h-3.5 w-3.5" />
                      เปิด Script Library ({visibleScriptsForGame.length})
                    </>
                  )}
                </button>

                {sampleScriptsCount > 0 && (
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#222738] bg-[#0a0c12] px-2.5 py-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={showSampleScripts}
                      onChange={(e) => setShowSampleScripts(e.target.checked)}
                      className="accent-[#e2c275]"
                    />
                    แสดงสคริปต์ตัวอย่าง ({sampleScriptsCount})
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("url")}
                  className="flex items-center gap-1.5 rounded-lg border border-[#2c3550] bg-[#171c2b] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-[#e2c275]/60 hover:text-white"
                >
                  <Wand2 className="h-3.5 w-3.5 text-[#e2c275]" />
                  สร้างเพิ่มจาก URL
                </button>
                <button
                  type="button"
                  onClick={() => setShowBlueprintModal(true)}
                  className="flex items-center gap-1 rounded-lg bg-[#e2c275] px-3 py-1.5 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  สคริปต์เปล่า
                </button>
              </div>
            </div>

            {!currentScript ? (
              /* Clean Empty State — makes it crystal clear to start from 1. URL -> Script */
              <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center rounded-2xl border border-dashed border-[#2b334b] bg-[#11141d] px-6 py-12 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e2c275]/30 bg-[#e2c275]/10 text-[#e2c275]">
                  <Wand2 className="h-6 w-6" />
                </div>
                <h2 className="text-base font-semibold text-white sm:text-lg">
                  ยังไม่มีสคริปต์ใน Library — เริ่มจากวางลิงก์ YouTube ก่อนครับ
                </h2>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400 sm:text-sm">
                  ไปที่ขั้นตอน <b className="text-[#e2c275]">1. สร้างจาก URL</b> วางลิงก์คลิปตัวอย่าง → ให้ Gemini เรียบเรียงเนื้อเรื่อง → กดสร้างสคริปต์พูด แล้วสคริปต์พร้อมแปลงคำอ่าน ElevenLabs จะเด้งมาที่นี่อัตโนมัติ
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab("url")}
                    className="flex items-center gap-2 rounded-xl bg-[#e2c275] px-5 py-2.5 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f] sm:text-sm"
                  >
                    <Wand2 className="h-4 w-4" />
                    ไปที่ 1. สร้างจาก URL
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBlueprintModal(true)}
                    className="rounded-xl border border-[#2c3550] bg-[#171c2b] px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
                  >
                    + สร้างจากแม่พิมพ์เปล่า
                  </button>
                  {sampleScriptsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowSampleScripts(true)}
                      className="rounded-xl border border-[#222738] bg-[#0a0c12] px-4 py-2.5 text-xs text-slate-400 transition hover:border-[#e2c275]/40 hover:text-[#e2c275]"
                    >
                      เปิดดูสคริปต์ตัวอย่าง ({sampleScriptsCount})
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* LEFT: Collapsible Script Library */}
                {showLibrary && (
                  <aside className="flex min-w-0 flex-col gap-3 lg:col-span-3">
                    <div className="min-w-0 rounded-2xl border border-[#1f2433] bg-[#11141d] p-3.5">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div>
                          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Script Library ({visibleScriptsForGame.length})
                          </h2>
                          <p className="text-[11px] text-slate-500">
                            {currentProject.subtitle}
                          </p>
                        </div>
                        <button
                          onClick={() => setShowLibrary(false)}
                          title="ซ่อน Library"
                          className="rounded-md p-1 text-slate-500 hover:bg-white/10 hover:text-white"
                        >
                          <PanelLeftClose className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Filters */}
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {(["all", "th", "en"] as const).map((l) => (
                          <button
                            key={l}
                            onClick={() => setLangFilter(l)}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium uppercase transition ${
                              langFilter === l
                                ? "bg-white/15 text-white"
                                : "bg-[#0b0d12] text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {l === "all" ? "All Lang" : l}
                          </button>
                        ))}
                        <span className="mx-0.5 text-slate-700">|</span>
                        {(["all", "short", "long"] as const).map((f) => (
                          <button
                            key={f}
                            onClick={() => setFormatFilter(f)}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium uppercase transition ${
                              formatFilter === f
                                ? "bg-white/15 text-white"
                                : "bg-[#0b0d12] text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {f === "all" ? "All" : f}
                          </button>
                        ))}
                      </div>

                      {/* Script List */}
                      <div className="mt-3 flex max-h-[58vh] flex-col gap-2 overflow-y-auto pr-1">
                        {filteredScripts.map((script) => {
                          const isSelected = currentScript?.id === script.id;
                          const previewExport = buildTtsExport(
                            script,
                            currentProject.glossary,
                            false
                          );
                          return (
                            <div
                              key={script.id}
                              onClick={() => setSelectedScriptId(script.id)}
                              className={`group cursor-pointer rounded-xl border p-3 transition ${
                                isSelected
                                  ? "border-[#e2c275]/60 bg-[#171b26] shadow-[0_0_0_1px_rgba(226,194,117,0.18)]"
                                  : "border-[#1d2231] bg-[#0c0e14] hover:border-[#2d354d]"
                              }`}
                            >
                              <div className="mb-1.5 flex items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1">
                                  {!script.isCustom && (
                                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                                      ตัวอย่าง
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
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                      script.format === "short"
                                        ? "bg-amber-500/15 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-300"
                                    }`}
                                  >
                                    {script.format === "short" ? "9:16" : "16:9"}
                                  </span>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteScript(script.id);
                                  }}
                                  title="Delete script"
                                  className="text-slate-500 opacity-0 transition hover:text-rose-400 group-hover:opacity-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <p className="line-clamp-2 break-words text-xs font-medium leading-snug text-slate-100 [overflow-wrap:anywhere]">
                                {script.title}
                              </p>
                              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                                <span>
                                  {previewExport.stats.chars.toLocaleString()} chars
                                </span>
                                <span>{previewExport.stats.formattedRange}</span>
                              </div>
                            </div>
                          );
                        })}
                        {filteredScripts.length === 0 && (
                          <p className="py-6 text-center text-xs text-slate-500">
                            ไม่พบสคริปต์ตามตัวกรองนี้
                          </p>
                        )}
                      </div>
                    </div>
                  </aside>
                )}

                {/* CENTER: Interactive Script Beat Editor */}
                <section
                  className={`flex min-w-0 flex-col gap-4 ${
                    showLibrary ? "lg:col-span-5" : "lg:col-span-7"
                  }`}
                >
                  {/* Script Header Metadata Card */}
                  <div className="min-w-0 rounded-2xl border border-[#1f2433] bg-[#11141d] p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={currentScript.lang}
                          onChange={(e) =>
                            updateCurrentScript((s) => ({
                              ...s,
                              lang: e.target.value as ScriptLang,
                            }))
                          }
                          className="rounded-lg border border-[#283045] bg-[#090b10] px-2.5 py-1 text-xs font-semibold uppercase text-sky-300 outline-none"
                        >
                          <option value="th">TH (ไทย)</option>
                          <option value="en">EN (English)</option>
                        </select>
                        <select
                          value={currentScript.format}
                          onChange={(e) =>
                            updateCurrentScript((s) => ({
                              ...s,
                              format: e.target.value as ScriptFormat,
                            }))
                          }
                          className="rounded-lg border border-[#283045] bg-[#090b10] px-2.5 py-1 text-xs font-semibold uppercase text-amber-300 outline-none"
                        >
                          <option value="short">9:16 Short</option>
                          <option value="long">16:9 Long</option>
                        </select>
                      </div>

                      <button
                        onClick={() =>
                          downloadTextFile(
                            `${currentScript.id}.md`,
                            serializeScriptToMarkdown(currentScript),
                            "text/markdown;charset=utf-8"
                          )
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-[#283045] bg-[#171b26] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Export .md
                      </button>
                    </div>

                    <input
                      type="text"
                      value={currentScript.title}
                      onChange={(e) =>
                        updateCurrentScript((s) => ({
                          ...s,
                          title: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-transparent bg-transparent px-1 py-1 text-base font-semibold text-white outline-none transition focus:border-[#283045] focus:bg-[#090b10]"
                    />
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 px-1 text-[11px] text-slate-400">
                      <span className="inline-flex items-start gap-1 break-words text-[#e2c275] [overflow-wrap:anywhere]">
                        <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{lockedVoiceSummary}</span>
                      </span>
                    </div>
                  </div>

                  {/* Beats Editor */}
                  <div className="flex min-w-0 flex-col gap-3">
                    {currentScript.beats.map((beat, idx) => {
                      const convertedBeat = ttsResult?.beats[idx];
                      return (
                        <div
                          key={beat.id}
                          className="min-w-0 rounded-2xl border border-[#1f2433] bg-[#11141d] p-3.5 transition focus-within:border-[#e2c275]/40 sm:p-4"
                        >
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                            <input
                              type="text"
                              value={beat.heading}
                              onChange={(e) =>
                                handleUpdateBeat(
                                  beat.id,
                                  "heading",
                                  e.target.value
                                )
                              }
                              className="min-w-[140px] flex-1 bg-transparent text-xs font-semibold uppercase tracking-wide text-[#e2c275] outline-none"
                            />
                            <div className="flex shrink-0 items-center gap-1.5">
                              {convertedBeat && (
                                <span className="text-[11px] text-slate-500">
                                  {convertedBeat.stats.chars} ch •{" "}
                                  {convertedBeat.stats.formattedRange}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenTagPickerBeatId((prev) =>
                                    prev === beat.id ? null : beat.id
                                  )
                                }
                                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition ${
                                  openTagPickerBeatId === beat.id
                                    ? "border-[#e2c275] bg-[#e2c275]/20 text-[#e2c275]"
                                    : "border-[#283045] bg-[#171b26] text-slate-300 hover:border-[#e2c275]/50 hover:text-white"
                                }`}
                                title="Insert Eleven v3 Emotion / SFX Tag"
                              >
                                <SmilePlus className="h-3 w-3" />
                                v3 Tags
                              </button>
                              {convertedBeat && (
                                <button
                                  onClick={() =>
                                    handleCopy(
                                      convertedBeat.text,
                                      `beat-${beat.id}`
                                    )
                                  }
                                  className="flex items-center gap-1 rounded-md border border-[#283045] bg-[#171b26] px-2 py-1 text-[11px] text-slate-300 transition hover:border-[#e2c275]/50 hover:text-white"
                                >
                                  {copiedKey === `beat-${beat.id}` ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-400" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      Copy TTS
                                    </>
                                  )}
                                </button>
                              )}
                              {currentScript.beats.length > 1 && (
                                <button
                                  onClick={() => handleDeleteBeat(beat.id)}
                                  className="p-1 text-slate-600 transition hover:text-rose-400"
                                  title="Delete beat"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <textarea
                            ref={(el) => {
                              beatTextareaRefs.current[beat.id] = el;
                            }}
                            rows={Math.max(
                              3,
                              Math.ceil(beat.spoken.length / 75)
                            )}
                            value={beat.spoken}
                            onChange={(e) =>
                              handleUpdateBeat(beat.id, "spoken", e.target.value)
                            }
                            placeholder="เขียนบทพูดสำหรับท่อนนี้... ใช้ ... เพื่อเว้นจังหวะ หรือกด v3 Tags เพื่อแทรกอารมณ์/SFX"
                            className="w-full resize-y rounded-xl border border-[#222738] bg-[#090b10] p-3 text-sm leading-relaxed text-slate-100 placeholder-slate-600 outline-none transition focus:border-[#e2c275]/60"
                          />

                          {openTagPickerBeatId === beat.id && (
                            <AudioTagPicker
                              onInsertTag={(tag) =>
                                handleInsertTagIntoBeat(beat.id, beat.spoken, tag)
                              }
                              onClose={() => setOpenTagPickerBeatId(null)}
                            />
                          )}

                          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={beat.visual}
                              onChange={(e) =>
                                handleUpdateBeat(
                                  beat.id,
                                  "visual",
                                  e.target.value
                                )
                              }
                              placeholder="Visual cue (ภาพเกมที่ควรใส่)"
                              className="rounded-lg border border-[#1d2231] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-300 placeholder-slate-600 outline-none focus:border-[#2e3650]"
                            />
                            <input
                              type="text"
                              value={beat.onScreen}
                              onChange={(e) =>
                                handleUpdateBeat(
                                  beat.id,
                                  "onScreen",
                                  e.target.value
                                )
                              }
                              placeholder="On-screen text (ข้อความสั้นขึ้นจอ)"
                              className="rounded-lg border border-[#1d2231] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-300 placeholder-slate-600 outline-none focus:border-[#2e3650]"
                            />
                          </div>
                        </div>
                      );
                    })}

                    <button
                      onClick={handleAddBeat}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#2a3147] py-3 text-xs font-medium text-slate-400 transition hover:border-[#e2c275]/50 hover:bg-[#11141d] hover:text-[#e2c275]"
                    >
                      <Plus className="h-4 w-4" />
                      Add Beat / Chapter
                    </button>
                  </div>
                </section>

                {/* RIGHT: Live ElevenLabs & Cardboard Export Panel */}
                <aside
                  className={`min-w-0 ${
                    showLibrary ? "lg:col-span-4" : "lg:col-span-5"
                  }`}
                >
              {currentScript && ttsResult && (
                <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#1f2433] bg-[#11141d] p-4 lg:sticky lg:top-[74px]">
                  {/* Live Stats Strip */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="min-w-0 rounded-xl border border-[#1f2536] bg-[#0a0c12] p-2 sm:p-2.5">
                      <div className="flex items-center gap-1 text-[10px] font-medium uppercase text-slate-400">
                        <Sparkles className="h-3 w-3 shrink-0 text-[#e2c275]" />
                        <span className="truncate">Credits</span>
                      </div>
                      <div className="mt-1 truncate font-mono text-sm font-bold text-white sm:text-base">
                        {ttsResult.stats.chars.toLocaleString()}
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        characters
                      </div>
                    </div>
                    <div className="min-w-0 rounded-xl border border-[#1f2536] bg-[#0a0c12] p-2 sm:p-2.5">
                      <div className="flex items-center gap-1 text-[10px] font-medium uppercase text-slate-400">
                        <Clock className="h-3 w-3 shrink-0 text-sky-400" />
                        <span className="truncate">Duration</span>
                      </div>
                      <div className="mt-1 truncate font-mono text-sm font-bold text-white sm:text-base">
                        {ttsResult.stats.formattedRange}
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        {currentScript.lang === "th"
                          ? "TH guide pace"
                          : `${ttsResult.stats.words} words`}
                      </div>
                    </div>
                    <div className="min-w-0 rounded-xl border border-[#1f2536] bg-[#0a0c12] p-2 sm:p-2.5">
                      <div className="flex items-center gap-1 text-[10px] font-medium uppercase text-slate-400">
                        <Volume2 className="h-3 w-3 shrink-0 text-emerald-400" />
                        <span className="truncate">Glossary</span>
                      </div>
                      <div className="mt-1 truncate font-mono text-sm font-bold text-white sm:text-base">
                        {ttsResult.appliedTerms.length}
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        terms mapped
                      </div>
                    </div>
                  </div>

                  {/* Guardrail Status Pill */}
                  {guardrailCheck && (
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium ${
                        guardrailCheck.over
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5 break-words">
                        {guardrailCheck.over ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Check className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{guardrailCheck.label}</span>
                      </span>
                      <button
                        onClick={() => setActiveTab("settings")}
                        className="shrink-0 underline opacity-75 hover:opacity-100"
                      >
                        Lock Rules
                      </button>
                    </div>
                  )}

                  {/* Output Mode Tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d2231] pb-2.5">
                    <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-[#090b10] p-1">
                      <button
                        onClick={() => setOutputTab("full")}
                        className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
                          outputTab === "full"
                            ? "bg-[#1e2436] text-white"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        ElevenLabs Full
                      </button>
                      <button
                        onClick={() => setOutputTab("beats")}
                        className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
                          outputTab === "beats"
                            ? "bg-[#1e2436] text-white"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        By Beat
                      </button>
                      <button
                        onClick={() => setOutputTab("cardboard")}
                        className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
                          outputTab === "cardboard"
                            ? "bg-[#1e2436] text-white"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <Clapperboard className="h-3 w-3" />
                        Cardboard
                      </button>
                    </div>

                    {outputTab !== "cardboard" && (
                      <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] text-slate-400">
                        <input
                          type="checkbox"
                          checked={keepV3Tags}
                          onChange={(e) => setKeepV3Tags(e.target.checked)}
                          className="accent-[#e2c275]"
                        />
                        Keep v3 [tags]
                      </label>
                    )}
                  </div>

                  {/* Output Body */}
                  {outputTab === "full" && (
                    <>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            handleCopy(ttsResult.fullText, "full-tts")
                          }
                          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-3 py-2.5 text-center text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f] active:scale-[0.99] sm:px-4 sm:text-sm"
                        >
                          {copiedKey === "full-tts" ? (
                            <>
                              <Check className="h-4 w-4 shrink-0" />
                              <span className="truncate">Copied! กด Ctrl+V ใน ElevenLabs</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4 shrink-0" />
                              <span className="truncate">1-Click Copy for ElevenLabs</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={() =>
                            downloadTextFile(
                              `${currentScript.id}_elevenlabs.txt`,
                              ttsResult.fullText
                            )
                          }
                          title="Download .txt"
                          className="shrink-0 rounded-xl border border-[#283045] bg-[#171b26] p-2.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="max-h-[34vh] overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words rounded-xl border border-[#222738] bg-[#090b10] p-3.5 text-sm leading-relaxed text-slate-100 [overflow-wrap:anywhere]">
                        {ttsResult.fullText || (
                          <span className="text-slate-500">
                            เริ่มพิมพ์บทพูดด้านซ้ายเพื่อดูข้อความพร้อมวางบน ElevenLabs
                          </span>
                        )}
                      </div>

                      {ttsResult.detectedV3Tags.length > 0 && (
                        <div className="min-w-0 rounded-xl border border-[#22283c] bg-[#0b0e16] px-3 py-2 text-[11px]">
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                            <span className="font-medium text-slate-300">
                              Eleven v3 Tags ในสคริปต์ ({ttsResult.detectedV3Tags.length})
                            </span>
                            <span
                              className={
                                keepV3Tags
                                  ? "font-semibold text-[#e2c275]"
                                  : "text-slate-500"
                              }
                            >
                              {keepV3Tags
                                ? "เปิดใช้ (สำหรับ Eleven v3)"
                                : "ตัดออกอัตโนมัติ (ปลอดภัยสำหรับ v2/Flash)"}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {ttsResult.detectedV3Tags.map((t) => (
                              <span
                                key={t}
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                  keepV3Tags
                                    ? "bg-[#e2c275]/15 text-[#e2c275]"
                                    : "bg-white/5 text-slate-500 line-through"
                                }`}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {ttsResult.appliedTerms.length > 0 && (
                        <div className="min-w-0">
                          <p className="mb-1.5 text-[11px] font-medium text-slate-400">
                            คำทับศัพท์ที่แปลงอัตโนมัติตาม Glossary (
                            {ttsResult.appliedTerms.length}):
                          </p>
                          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                            {ttsResult.appliedTerms.map((item) => (
                              <span
                                key={item.source}
                                className="inline-flex max-w-full flex-wrap items-center gap-1 break-words rounded-md border border-[#252c40] bg-[#0c0f17] px-2 py-0.5 text-[11px] [overflow-wrap:anywhere]"
                              >
                                <span className="text-slate-400">
                                  {item.source}
                                </span>
                                <span className="text-slate-600">→</span>
                                <span className="font-medium text-[#e2c275]">
                                  {item.target}
                                </span>
                                {item.count > 1 && (
                                  <span className="text-[10px] text-slate-500">
                                    ×{item.count}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {outputTab === "beats" && (
                    <div className="flex max-h-[50vh] flex-col gap-2.5 overflow-y-auto pr-1">
                      <p className="text-xs text-slate-400">
                        เจนเสียงทีละท่อนใน ElevenLabs Studio เพื่อคุมจังหวะและประหยัดเครดิต:
                      </p>
                      {ttsResult.beats.map((b) => (
                        <div
                          key={b.id}
                          className="min-w-0 rounded-xl border border-[#222738] bg-[#090b10] p-3"
                        >
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                            <span className="min-w-0 break-words text-[11px] font-semibold text-[#e2c275]">
                              {b.heading}
                            </span>
                            <button
                              onClick={() =>
                                handleCopy(b.text, `panel-${b.id}`)
                              }
                              className="flex shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-medium text-white transition hover:bg-[#e2c275] hover:text-[#0b0d12]"
                            >
                              {copiedKey === `panel-${b.id}` ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy ({b.stats.chars})
                                </>
                              )}
                            </button>
                          </div>
                          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-200 [overflow-wrap:anywhere]">
                            {b.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {outputTab === "cardboard" && (
                    <>
                      <button
                        onClick={() =>
                          handleCopy(cardboardPrompt, "cardboard-prompt")
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-center text-xs font-semibold text-[#06111d] transition hover:bg-sky-400 sm:text-sm"
                      >
                        {copiedKey === "cardboard-prompt" ? (
                          <>
                            <Check className="h-4 w-4 shrink-0" />
                            <span>Copied! วางในแชท Cardboard AI ได้เลย</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 shrink-0" />
                            <span>1-Click Copy Cardboard AI Edit Prompt</span>
                          </>
                        )}
                      </button>
                      <pre className="max-h-[44vh] overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words rounded-xl border border-[#222738] bg-[#090b10] p-3.5 font-mono text-xs leading-relaxed text-slate-200 [overflow-wrap:anywhere]">
                        {cardboardPrompt}
                      </pre>
                    </>
                  )}
                </div>
              )}
                </aside>
              </div>
            )}
          </div>
        )}

        {/* GAME KNOWLEDGE HUB (Glossary + Facts combined) */}
        {activeTab === "knowledge" && (
          <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4">
            {/* Sub-tab switcher */}
            <div className="flex flex-col gap-3 rounded-2xl border border-[#1f2433] bg-[#11141d] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-white">
                  คลังข้อมูลเกม — {currentProject.name}
                </h2>
                <p className="text-xs text-slate-400">
                  ข้อมูลในหน้านี้ถูกดึงไปใช้ใน <b>1. สร้างจาก URL</b> (กัน AI มั่ว) และ <b>2. สคริปต์ & เสียง</b> (แปลงคำอ่าน ElevenLabs) อัตโนมัติ
                </p>
              </div>
              <div className="flex shrink-0 rounded-xl border border-[#222738] bg-[#090b10] p-1">
                <button
                  onClick={() => setKnowledgeSubTab("glossary")}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    knowledgeSubTab === "glossary"
                      ? "bg-[#e2c275] text-[#0b0d12]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Languages className="h-3.5 w-3.5" />
                  คำอ่าน Glossary ({currentProject.glossary.length})
                </button>
                <button
                  onClick={() => setKnowledgeSubTab("facts")}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    knowledgeSubTab === "facts"
                      ? "bg-[#e2c275] text-[#0b0d12]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  ข้อมูลเกม Facts
                </button>
              </div>
            </div>

            {knowledgeSubTab === "glossary" && (
              <div className="rounded-2xl border border-[#1f2433] bg-[#11141d] p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      พจนานุกรมคำอ่าน (Pronunciation Glossary)
                    </h3>
                    <p className="text-xs text-slate-400">
                      แปลงชื่อเฉพาะในสคริปต์เป็นคำอ่านภาษาไทย/อังกฤษให้ ElevenLabs ออกเสียงเป๊ะ
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      downloadTextFile(
                        `${currentProject.slug}_glossary.json`,
                        JSON.stringify(
                          {
                            game: currentProject.name,
                            terms: currentProject.glossary,
                          },
                          null,
                          2
                        ),
                        "application/json;charset=utf-8"
                      )
                    }
                    className="flex items-center gap-1.5 rounded-lg border border-[#283045] bg-[#171b26] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export glossary.json
                  </button>
                </div>

                <form
                  onSubmit={handleAddGlossaryTerm}
                  className="mb-4 grid grid-cols-1 gap-2 rounded-xl border border-[#222738] bg-[#0a0c12] p-3 sm:grid-cols-4"
                >
                  <input
                    type="text"
                    value={newTermSource}
                    onChange={(e) => setNewTermSource(e.target.value)}
                    placeholder="Original Term (e.g. Silvernia)"
                    className="rounded-lg border border-[#283045] bg-[#11141d] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
                    required
                  />
                  <input
                    type="text"
                    value={newTermTh}
                    onChange={(e) => setNewTermTh(e.target.value)}
                    placeholder="Thai TTS (เช่น ซิลเวอร์เนีย)"
                    className="rounded-lg border border-[#283045] bg-[#11141d] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
                  />
                  <input
                    type="text"
                    value={newTermEn}
                    onChange={(e) => setNewTermEn(e.target.value)}
                    placeholder="English TTS (e.g. Silver-nee-ah)"
                    className="rounded-lg border border-[#283045] bg-[#11141d] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
                  />
                  <button
                    type="submit"
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[#e2c275] px-3 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Term
                  </button>
                </form>

                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={glossarySearch}
                    onChange={(e) => setGlossarySearch(e.target.value)}
                    placeholder="ค้นหาคำศัพท์..."
                    className="w-full rounded-lg border border-[#222738] bg-[#090b10] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
                  />
                </div>

                <div className="max-h-[55vh] overflow-auto rounded-xl border border-[#222738]">
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead className="sticky top-0 bg-[#171b26] text-[11px] uppercase text-slate-400">
                      <tr>
                        <th className="px-3 py-2.5">Source Term</th>
                        <th className="px-3 py-2.5">Thai TTS (TH)</th>
                        <th className="px-3 py-2.5">English TTS (EN)</th>
                        <th className="w-10 px-2 py-2.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1d2231] bg-[#0b0d12]">
                      {filteredGlossary.map((term) => {
                        const realIdx = currentProject.glossary.findIndex(
                          (g) => g.source === term.source
                        );
                        return (
                          <tr key={term.source} className="hover:bg-[#111521]">
                            <td className="px-3 py-2 font-mono font-medium text-white">
                              {term.source}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={term.th_tts}
                                onChange={(e) =>
                                  handleUpdateGlossaryTerm(
                                    realIdx,
                                    "th_tts",
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[#e2c275] outline-none focus:border-[#283045] focus:bg-[#090b10]"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={term.en_tts}
                                onChange={(e) =>
                                  handleUpdateGlossaryTerm(
                                    realIdx,
                                    "en_tts",
                                    e.target.value
                                  )
                                }
                                className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-slate-300 outline-none focus:border-[#283045] focus:bg-[#090b10]"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <button
                                onClick={() =>
                                  handleDeleteGlossaryTerm(term.source)
                                }
                                className="p-1 text-slate-600 hover:text-rose-400"
                                title="Remove term"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {knowledgeSubTab === "facts" && (
              <GameFactsPanel
                project={currentProject}
                onSaveFacts={(nextFacts, newTerms) => {
                  updateCurrentProject((proj) => {
                    let nextGlossary = proj.glossary;
                    if (newTerms && newTerms.length > 0) {
                      const existingSet = new Set(
                        proj.glossary.map((g) => g.source.toLowerCase())
                      );
                      const toAdd = newTerms.filter(
                        (t) =>
                          t.source?.trim() &&
                          !existingSet.has(t.source.trim().toLowerCase())
                      );
                      nextGlossary = [...toAdd, ...proj.glossary];
                    }
                    return {
                      ...proj,
                      factsMarkdown: nextFacts,
                      glossary: nextGlossary,
                    };
                  });
                }}
                onExportFacts={() =>
                  downloadTextFile(
                    `${currentProject.slug}_facts.md`,
                    currentProject.factsMarkdown,
                    "text/markdown;charset=utf-8"
                  )
                }
              />
            )}
          </div>
        )}

        {/* CHANNEL LOCK SETTINGS TAB */}
        {activeTab === "settings" && (
          <ChannelSettingsTab
            config={channelConfig}
            projects={projects}
            onChangeConfig={setChannelConfig}
            onImportBackup={handleImportBackup}
            onExportBackup={handleExportBackup}
            onExportChannelConfig={() =>
              downloadTextFile(
                "channel-config.json",
                JSON.stringify(channelConfig, null, 2),
                "application/json;charset=utf-8"
              )
            }
          />
        )}
      </main>

      {/* Add New Game Modal (1-Link AI Bootstrap or Manual) */}
      {showNewGameForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#283045] bg-[#11141d] p-4 shadow-2xl sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-white">
                  เพิ่มเกมใหม่เข้า Studio
                </h3>
                <p className="text-xs text-slate-400">
                  วางลิงก์ YouTube ของเกมแค่ลิงก์เดียว ให้ AI สร้าง Facts + Glossary ให้อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                disabled={bootstrappingGame}
                onClick={() => {
                  setShowNewGameForm(false);
                  setBootstrapError(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode Switch */}
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-[#222738] bg-[#090b10] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setNewGameMode("url");
                  setBootstrapError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition ${
                  newGameMode === "url"
                    ? "bg-[#e2c275] text-[#0b0d12]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                สร้างจากลิงก์ (AI อัตโนมัติ)
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewGameMode("manual");
                  setBootstrapError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition ${
                  newGameMode === "manual"
                    ? "bg-white/15 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                กรอกชื่อเกมเอง
              </button>
            </div>

            {newGameMode === "url" ? (
              <form onSubmit={handleBootstrapGameFromUrl} className="flex flex-col gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    ลิงก์ YouTube ของเกม (Trailer / Gameplay / ไกด์แนะนำเกม)
                  </label>
                  <div className="relative">
                    <Youtube className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-rose-400" />
                    <input
                      type="text"
                      value={newGameUrl}
                      onChange={(e) => setNewGameUrl(e.target.value)}
                      placeholder="https://youtu.be/... หรือลิงก์ YouTube สาธารณะ"
                      className="w-full rounded-xl border border-[#283045] bg-[#090b10] py-2.5 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    ชื่อเกม (ไม่บังคับ — ปล่อยว่างให้ AI จับชื่อจากคลิปเอง)
                  </label>
                  <input
                    type="text"
                    value={newGameName}
                    onChange={(e) => setNewGameName(e.target.value)}
                    placeholder="เช่น Arknights: Endfield, GTA 6, Wuthering Waves"
                    className="w-full rounded-xl border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white placeholder-slate-600 outline-none focus:border-[#e2c275]"
                  />
                </div>

                {bootstrapError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 break-words [overflow-wrap:anywhere]">
                    {bootstrapError}
                  </div>
                )}

                <div className="mt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={bootstrappingGame}
                    onClick={() => setShowNewGameForm(false)}
                    className="rounded-xl border border-[#283045] px-4 py-2 text-xs text-slate-300 hover:text-white disabled:opacity-40"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={bootstrappingGame || !newGameUrl.trim()}
                    className="flex items-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2.5 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f] disabled:opacity-50"
                  >
                    {bootstrappingGame ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        กำลังดูคลิป & สร้าง Facts + Glossary...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        วิเคราะห์ & สร้างเกมเลย
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCreateGame} className="flex flex-col gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    ชื่อเกม
                  </label>
                  <input
                    type="text"
                    value={newGameName}
                    onChange={(e) => setNewGameName(e.target.value)}
                    placeholder="เช่น GTA 6, Wuthering Waves"
                    className="w-full rounded-xl border border-[#283045] bg-[#090b10] px-3 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-[#e2c275]"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    แนวเกม / คำอธิบายสั้น ๆ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={newGameSubtitle}
                    onChange={(e) => setNewGameSubtitle(e.target.value)}
                    placeholder="เช่น Open-World Action RPG"
                    className="w-full rounded-xl border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white placeholder-slate-600 outline-none focus:border-[#e2c275]"
                  />
                </div>
                <div className="mt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewGameForm(false)}
                    className="rounded-xl border border-[#283045] px-4 py-2 text-xs text-slate-300 hover:text-white"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f]"
                  >
                    สร้างเกมเปล่า
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Blueprint Creator Modal */}
      {showBlueprintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4">
          <form
            onSubmit={handleCreateFromBlueprint}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#283045] bg-[#11141d] p-4 shadow-2xl sm:p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">
                  สร้างสคริปต์ใหม่จากแม่พิมพ์ ({currentProject.name})
                </h3>
                <p className="text-xs text-slate-400">
                  เลือก 1 ใน 4 สูตรมาตรฐานของช่อง ระบบจะขึ้น Beat Map และค่า ElevenLabs ที่ล็อกไว้ให้ทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBlueprintModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SCRIPT_BLUEPRINTS.map((bp) => {
                const active = bpChoice === bp.id;
                return (
                  <button
                    type="button"
                    key={bp.id}
                    onClick={() => setBpChoice(bp.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[#e2c275] bg-[#e2c275]/10"
                        : "border-[#222738] bg-[#0a0c12] hover:border-[#343e59]"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          bp.format === "short"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {bp.format === "short" ? "9:16 Short" : "16:9 Long"}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {bp.targetDuration}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white">
                      {bp.nameTh}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">
                      {bp.descTh}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  ภาษา (Language)
                </label>
                <select
                  value={bpLang}
                  onChange={(e) => setBpLang(e.target.value as ScriptLang)}
                  className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-[#e2c275]"
                >
                  <option value="th">TH (ไทย)</option>
                  <option value="en">EN (English)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-400">
                  หัวข้อตอน (ไม่บังคับ — เว้นว่างใช้ชื่อแม่พิมพ์)
                </label>
                <input
                  type="text"
                  value={bpTopic}
                  onChange={(e) => setBpTopic(e.target.value)}
                  placeholder="เช่น ความจริงสุดดาร์กของ Cinderella"
                  className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white placeholder-slate-600 outline-none focus:border-[#e2c275]"
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="mb-1 block text-[11px] text-slate-400">
                Reference URL (ไม่บังคับ — เก็บไว้ตามแหล่งอ้างอิง)
              </label>
              <input
                type="url"
                value={bpRefUrl}
                onChange={(e) => setBpRefUrl(e.target.value)}
                placeholder="https://youtu.be/..."
                className="w-full rounded-lg border border-[#222738] bg-[#090b10] px-3 py-2 text-xs text-white placeholder-slate-600 outline-none focus:border-[#e2c275]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBlueprintModal(false)}
                className="rounded-lg border border-[#283045] px-4 py-2 text-xs text-slate-300 hover:text-white"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#e2c275] px-4 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#edd28f]"
              >
                สร้างสคริปต์เลย
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
