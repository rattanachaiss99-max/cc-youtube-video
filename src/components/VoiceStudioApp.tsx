"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Download,
  Gamepad2,
  Languages,
  Loader2,
  Mic,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  SmilePlus,
  Trash2,
  Volume2,
  X,
  Youtube,
} from "lucide-react";
import AudioTagPicker from "@/components/AudioTagPicker";
import AutoResizeTextarea from "@/components/AutoResizeTextarea";
import ChannelSettingsTab from "@/components/ChannelSettingsTab";
import ConfirmDialog from "@/components/ConfirmDialog";
import GameFactsPanel from "@/components/GameFactsPanel";
import UrlToScriptTab from "@/components/UrlToScriptTab";
import {
  SCRIPT_BLUEPRINTS,
  createScriptFromBlueprint,
} from "@/lib/blueprints";
import {
  buildCardboardEditPrompt,
  buildSubtitleExport,
  buildTtsExport,
  serializeScriptToMarkdown,
} from "@/lib/ttsEngine";
import {
  GEMINI_TTS_MODELS,
  GEMINI_TTS_VOICES,
  type GeminiTtsModel,
  type GeminiTtsVoice,
} from "@/lib/ttsTags";
import {
  estimateTtsTokens,
  formatCompactTokens,
  type GeminiTokenUsage,
} from "@/lib/tokenUsage";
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
type OutputSubTab = "full" | "beats" | "subtitles" | "cardboard";

interface UndoAction {
  message: string;
  onUndo: () => void;
}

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

const NAV_ITEMS: Array<{ id: "url" | "studio"; label: string }> = [
  { id: "url", label: "สร้างจาก URL" },
  { id: "studio", label: "สคริปต์ & เสียง" },
];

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
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSampleScripts, setShowSampleScripts] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);

  const [keepV3Tags, setKeepV3Tags] = useState(
    (initialChannelConfig.voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts") ===
      "gemini-3.8-flash-tts"
  );
  const [ttsGeneratingKey, setTtsGeneratingKey] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [ttsAudioMap, setTtsAudioMap] = useState<
    Record<
      string,
      {
        url: string;
        mimeType: string;
        voice: GeminiTtsVoice;
        model: GeminiTtsModel;
        usage?: GeminiTokenUsage;
      }
    >
  >({});
  const ttsAudioUrlsRef = useRef<string[]>([]);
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
    Record<"full" | "subtitles" | "cardboard", boolean>
  >({
    full: false,
    subtitles: false,
    cardboard: false,
  });
  const [mobileStudioPane, setMobileStudioPane] = useState<"editor" | "output">(
    "editor"
  );
  const beatTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>(
    {}
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Glossary state
  const [glossarySearch, setGlossarySearch] = useState("");
  const [showAddTermForm, setShowAddTermForm] = useState(false);
  const [newTermSource, setNewTermSource] = useState("");
  const [newTermTh, setNewTermTh] = useState("");
  const [newTermEn, setNewTermEn] = useState("");

  // New Game modal state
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
    function handlePointerDown(e: MouseEvent) {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setShowMoreMenu(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowMoreMenu(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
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

  // Hydrate from localStorage safely
  useEffect(() => {
    try {
      const savedProjects = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (savedProjects) {
        const parsed = JSON.parse(savedProjects) as GameProject[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.map((proj) => ({
            ...proj,
            scripts: Array.isArray(proj.scripts)
              ? proj.scripts.map((s) => ({
                  ...s,
                  title: String(s.title || "")
                    .replace(/^\[(SHORT|LONG)\]\s*/i, "")
                    .trim(),
                }))
              : [],
          }));
          setProjects(cleaned);
          setSelectedGameSlug(cleaned[0].slug);
          const firstCustom = cleaned[0].scripts.find((s) => s.isCustom);
          setSelectedScriptId(firstCustom?.id ?? "");
        }
      }

      const savedUi = localStorage.getItem(UI_PREFS_STORAGE_KEY);
      if (savedUi) {
        const parsedUi = JSON.parse(savedUi) as {
          showLibrary?: boolean;
          showSampleScripts?: boolean;
          ttsEnabled?: boolean;
        };
        if (typeof parsedUi.showLibrary === "boolean") {
          setShowLibrary(parsedUi.showLibrary);
        }
        if (typeof parsedUi.showSampleScripts === "boolean") {
          setShowSampleScripts(parsedUi.showSampleScripts);
        }
        if (typeof parsedUi.ttsEnabled === "boolean") {
          setTtsEnabled(parsedUi.ttsEnabled);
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
        JSON.stringify({ showLibrary, showSampleScripts, ttsEnabled })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [projects, channelConfig, showLibrary, showSampleScripts, ttsEnabled, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    setKeepV3Tags(
      (channelConfig.voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts") ===
        "gemini-3.8-flash-tts"
    );
  }, [channelConfig.voiceProfile.ttsModel, hydrated]);

  useEffect(() => {
    const urls = ttsAudioUrlsRef.current;
    return () => {
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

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
    if (!currentProject || visibleScriptsForGame.length === 0) return null;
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

  const fullTtsEstimate = useMemo(() => {
    if (!currentScript || !ttsResult) return null;
    return estimateTtsTokens(ttsResult.fullText, currentScript.lang);
  }, [currentScript, ttsResult]);

  const subtitleResult = useMemo(() => {
    if (!currentScript) return null;
    return buildSubtitleExport(currentScript);
  }, [currentScript]);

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
          label: over ? "เกินเกณฑ์คลิปสั้นไทย" : "พอดีเกณฑ์คลิปสั้นไทย",
        };
      }
      const over = ttsResult.stats.words > g.shortMaxWordsEn;
      return {
        over,
        label: over ? "เกินเกณฑ์คลิปสั้นอังกฤษ" : "พอดีเกณฑ์คลิปสั้นอังกฤษ",
      };
    }
    if (currentScript.lang === "th") {
      return {
        over: false,
        label: "คลิปยาวไทย",
      };
    }
    return {
      over: false,
      label: "คลิปยาวอังกฤษ",
    };
  }, [currentScript, ttsResult, channelConfig]);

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

  const handleCopy = useCallback(async (text: string, key: string) => {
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
  }, []);

  const handleGenerateTts = useCallback(
    async (text: string, audioKey: string) => {
      if (!ttsEnabled || !currentScript || !text.trim()) return;
      setTtsGeneratingKey(audioKey);
      setTtsError(null);
      try {
        let clientKey = "";
        try {
          clientKey =
            localStorage.getItem("game_voice_studio_gemini_key_v1") ?? "";
        } catch {
          // ignore
        }
        const voice: GeminiTtsVoice =
          currentScript.lang === "en"
            ? channelConfig.voiceProfile.enVoice ?? "Kore"
            : channelConfig.voiceProfile.thVoice ?? "Kore";
        const model: GeminiTtsModel =
          channelConfig.voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts";

        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            lang: currentScript.lang,
            voice,
            model,
            style: channelConfig.voiceProfile.defaultStyle || currentScript.tone,
            keepVocalTags: keepV3Tags,
            apiKey: clientKey || undefined,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          audioBase64?: string;
          mimeType?: string;
          voice?: GeminiTtsVoice;
          model?: GeminiTtsModel;
          usage?: GeminiTokenUsage;
          error?: string;
        };
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || "สร้างเสียงไม่สำเร็จ กรุณาลองใหม่ครับ");
        }

        const byteStr = atob(data.audioBase64);
        const bytes = new Uint8Array(byteStr.length);
        for (let i = 0; i < byteStr.length; i++) {
          bytes[i] = byteStr.charCodeAt(i);
        }
        const mimeType = data.mimeType || "audio/wav";
        const blob = new Blob([bytes], { type: mimeType });
        const objectUrl = URL.createObjectURL(blob);
        ttsAudioUrlsRef.current.push(objectUrl);

        setTtsAudioMap((prev) => {
          const old = prev[audioKey];
          if (old?.url) URL.revokeObjectURL(old.url);
          return {
            ...prev,
            [audioKey]: {
              url: objectUrl,
              mimeType,
              voice: data.voice ?? voice,
              model: data.model ?? model,
              usage: data.usage,
            },
          };
        });
      } catch (err) {
        setTtsError(
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดระหว่างสร้างเสียงด้วย Gemini TTS"
        );
      } finally {
        setTtsGeneratingKey(null);
      }
    },
    [ttsEnabled, currentScript, channelConfig.voiceProfile, keepV3Tags]
  );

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
      factsMarkdown: `# ${newGameName.trim()} — Facts & Mechanics\n\nเพิ่มข้อมูลจริงของเกม ระบบต่อสู้ ตัวละคร และตารางอัปเดตที่นี่`,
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
    setShowLibrary(false);
    setShowSampleScripts(false);
    setTtsEnabled(true);
    setSelectedGameSlug(initialProjects[0]?.slug ?? "silver-palace");
    setSelectedScriptId("");
    setShowResetConfirm(false);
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
      {/* Minimal 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0b0d12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 px-4 sm:px-6">
          {/* Zone 1: Clean Brand Wordmark (Desktop/Tablet only) */}
          <button
            type="button"
            onClick={() => setActiveTab("url")}
            className="hidden h-14 shrink-0 items-center gap-2.5 whitespace-nowrap text-left md:flex"
          >
            <Mic className="h-4 w-4 text-[#e2c275]" />
            <span className="text-[15px] font-semibold tracking-tight text-[#f2f4f8]">
              {channelConfig.channelName}
            </span>
          </button>

          {/* Zone 2: Underline Navigation Tabs */}
          <nav
            aria-label="เมนูหลัก"
            className="no-scrollbar order-3 -mx-4 flex w-[calc(100%+2rem)] items-center gap-6 overflow-x-auto border-t border-white/[0.06] px-4 md:order-2 md:mx-0 md:w-auto md:border-t-0 md:px-0"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative shrink-0 whitespace-nowrap py-3 text-sm font-medium transition md:h-14 md:py-0 ${
                    active
                      ? "text-[#f2f4f8]"
                      : "text-[#8d97ab] hover:text-[#f2f4f8]"
                  }`}
                >
                  {item.label}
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
                onChange={(e) => {
                  const nextSlug = e.target.value;
                  setSelectedGameSlug(nextSlug);
                  const proj = projects.find((p) => p.slug === nextSlug);
                  setSelectedScriptId(
                    proj?.scripts.find((s) => s.isCustom)?.id ?? ""
                  );
                }}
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
              onClick={() => setShowNewGameForm(true)}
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
                onClick={() => setShowMoreMenu((prev) => !prev)}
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
                      setActiveTab("knowledge");
                      setShowMoreMenu(false);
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
                      setActiveTab("settings");
                      setShowMoreMenu(false);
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

        {/* TAB 2: SCRIPT & VOICE STUDIO */}
        {activeTab === "studio" && (
          <div className="flex flex-col gap-5">
            {/* Shared Page Heading + Plain Underlined Links (matches URL page) */}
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
              /* Focused Empty State — single primary CTA */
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
                {/* Mobile-only pane switcher so users jump straight to copy/export without long scroll */}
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

                {/* 2- or 3-Column Studio Workspace */}
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                  {/* LEFT: Collapsible Script Library */}
                  {showLibrary && (
                    <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-[76px] lg:col-span-3">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label="กรองตามภาษา"
                          value={langFilter}
                          onChange={(e) =>
                            setLangFilter(e.target.value as "all" | ScriptLang)
                          }
                          className="rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#c5ccda] outline-none focus:border-[#e2c275]/60"
                        >
                          <option value="all">ทุกภาษา</option>
                          <option value="th">ไทย (TH)</option>
                          <option value="en">อังกฤษ (EN)</option>
                        </select>
                        <select
                          aria-label="กรองตามรูปแบบ"
                          value={formatFilter}
                          onChange={(e) =>
                            setFormatFilter(
                              e.target.value as "all" | ScriptFormat
                            )
                          }
                          className="rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#c5ccda] outline-none focus:border-[#e2c275]/60"
                        >
                          <option value="all">ทุกรูปแบบ</option>
                          <option value="short">9:16 สั้น</option>
                          <option value="long">16:9 ยาว</option>
                        </select>
                      </div>

                      {sampleScriptsCount > 0 && (
                        <label className="flex cursor-pointer items-center gap-2 px-1 text-xs text-[#8d97ab] transition hover:text-[#c5ccda]">
                          <input
                            type="checkbox"
                            checked={showSampleScripts}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setShowSampleScripts(checked);
                              if (
                                !checked &&
                                currentProject &&
                                !currentProject.scripts.some((s) => s.isCustom)
                              ) {
                                setShowLibrary(false);
                              }
                            }}
                            className="accent-[#e2c275]"
                          />
                          <span className="tabular-nums">
                            รวมสคริปต์ตัวอย่าง ({sampleScriptsCount})
                          </span>
                        </label>
                      )}

                      <div className="flex max-h-[68vh] flex-col divide-y divide-white/[0.06] overflow-y-auto pr-1">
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
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedScriptId(script.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedScriptId(script.id);
                                }
                              }}
                              className={`cursor-pointer px-3 py-3 transition first:pt-2 ${
                                isSelected
                                  ? "rounded-xl bg-[#161a26]"
                                  : "hover:bg-white/[0.03]"
                              }`}
                            >
                              <div className="mb-1 flex items-center justify-between gap-2 text-xs text-[#8d97ab]">
                                <span className="truncate">
                                  {script.lang.toUpperCase()} ·{" "}
                                  {script.format === "short" ? "9:16" : "16:9"}
                                  <span className="mx-1.5 text-[#4e5769]" aria-hidden="true">
                                    ·
                                  </span>
                                  {script.isCustom ? (
                                    <span className="text-[#e2c275]">สร้างเอง</span>
                                  ) : (
                                    <span className="text-[#8d97ab]">ตัวอย่าง</span>
                                  )}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteScript(script.id);
                                  }}
                                  aria-label="ลบสคริปต์"
                                  className="shrink-0 rounded p-1 text-[#7d879b] opacity-60 transition hover:bg-white/5 hover:text-rose-400 hover:opacity-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <p
                                className={`line-clamp-2 break-words text-xs leading-relaxed [overflow-wrap:anywhere] ${
                                  isSelected
                                    ? "font-semibold text-[#e2c275]"
                                    : "font-medium text-[#e4e8f0]"
                                }`}
                              >
                                {script.title}
                              </p>
                              <div className="mt-1.5 flex items-center gap-2 text-xs tabular-nums text-[#7d879b]">
                                <span>
                                  {previewExport.stats.chars.toLocaleString()}{" "}
                                  ตัวอักษร
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{previewExport.stats.formattedRange}</span>
                              </div>
                            </div>
                          );
                        })}
                        {filteredScripts.length === 0 && (
                          <p className="py-8 text-center text-xs text-[#8d97ab]">
                            ไม่พบสคริปต์ตามตัวกรองที่เลือก
                          </p>
                        )}
                      </div>
                    </aside>
                  )}

                  {/* CENTER: Script Beat Editor */}
                  <section
                    className={`${
                      mobileStudioPane === "editor" ? "flex" : "hidden"
                    } min-w-0 flex-col gap-4 lg:flex ${
                      showLibrary ? "lg:col-span-5" : "lg:col-span-7"
                    }`}
                  >
                    {/* Script Title & Quiet Meta/Controls Header */}
                    <div className="border-b border-white/[0.08] pb-3.5">
                      <p
                        className={`mb-1 text-xs font-medium ${
                          currentScript.isCustom
                            ? "text-[#e2c275]"
                            : "text-[#8d97ab]"
                        }`}
                      >
                        {currentScript.isCustom ? "สร้างเอง" : "ตัวอย่าง"}
                      </p>
                      <AutoResizeTextarea
                        minRows={1}
                        aria-label="ชื่อสคริปต์"
                        value={currentScript.title}
                        onChange={(e) =>
                          updateCurrentScript((s) => ({
                            ...s,
                            title: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-transparent bg-transparent py-0.5 text-lg font-semibold leading-snug text-[#f2f4f8] outline-none transition hover:border-white/10 focus:border-[#e2c275]/50 focus:bg-[#11141c] focus:px-2"
                      />

                      <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#9aa3b5]">
                          <Languages className="h-3.5 w-3.5 shrink-0 text-[#8d97ab]" />
                          <span>
                            {currentScript.lang === "th" ? "ไทย" : "อังกฤษ"}
                          </span>
                        </span>

                        {currentScript.beats.length > 1 && (() => {
                          const allExpanded = currentScript.beats.every(
                            (b) => expandedBeatIds[b.id]
                          );
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                const next: Record<string, boolean> = {};
                                if (!allExpanded) {
                                  for (const b of currentScript.beats) {
                                    next[b.id] = true;
                                  }
                                }
                                setExpandedBeatIds(next);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
                            >
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform ${
                                  allExpanded ? "rotate-180" : "-rotate-90"
                                }`}
                              />
                              {allExpanded ? "ยุบทุกท่อน" : "ขยายทุกท่อน"}
                            </button>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Beats List */}
                    <div className="flex min-w-0 flex-col gap-3">
                      {currentScript.beats.map((beat, idx) => {
                        const convertedBeat = ttsResult?.beats[idx];
                        const isCollapsed = !expandedBeatIds[beat.id];
                        const isCueExpanded = Boolean(
                          expandedBeatCueIds[beat.id]
                        );
                        const hasVisual = Boolean(beat.visual.trim());
                        const hasOnScreen = Boolean(beat.onScreen.trim());
                        const cueCount =
                          (hasVisual ? 1 : 0) + (hasOnScreen ? 1 : 0);

                        if (isCollapsed) {
                          return (
                            <button
                              key={beat.id}
                              type="button"
                              aria-expanded={false}
                              onClick={() =>
                                setExpandedBeatIds((prev) => ({
                                  ...prev,
                                  [beat.id]: true,
                                }))
                              }
                              className="flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#11141c] px-4 py-3 text-left transition hover:border-white/15 hover:bg-[#151925]"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-[#e2c275]">
                                  {beat.heading}
                                </span>
                                {convertedBeat && (
                                  <span className="mt-0.5 block tabular-nums text-xs text-[#8d97ab]">
                                    {convertedBeat.stats.chars.toLocaleString()}{" "}
                                    ตัวอักษร · {convertedBeat.stats.formattedRange}
                                  </span>
                                )}
                              </div>
                              <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 text-[#8d97ab]" />
                            </button>
                          );
                        }

                        return (
                          <div
                            key={beat.id}
                            className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#11141c] p-4 transition focus-within:border-[#e2c275]/45"
                          >
                            {/* Beat Header Row */}
                            <div className="flex items-start justify-between gap-2">
                              <input
                                type="text"
                                aria-label="ชื่อท่อน"
                                value={beat.heading}
                                onChange={(e) =>
                                  handleUpdateBeat(
                                    beat.id,
                                    "heading",
                                    e.target.value
                                  )
                                }
                                className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-[#e2c275] outline-none"
                              />
                              <button
                                type="button"
                                aria-expanded={true}
                                aria-label={`ยุบท่อน ${beat.heading}`}
                                onClick={() =>
                                  setExpandedBeatIds((prev) => ({
                                    ...prev,
                                    [beat.id]: false,
                                  }))
                                }
                                className="shrink-0 rounded-md p-1 text-[#8d97ab] transition hover:bg-white/[0.05] hover:text-[#e2c275]"
                              >
                                <ChevronDown className="h-4 w-4 transition-transform" />
                              </button>
                            </div>

                            {/* Quiet metadata & actions row */}
                            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8d97ab]">
                              <span className="tabular-nums">
                                {convertedBeat
                                  ? `${convertedBeat.stats.chars.toLocaleString()} ตัวอักษร · ${convertedBeat.stats.formattedRange}`
                                  : ""}
                              </span>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenTagPickerBeatId((prev) =>
                                      prev === beat.id ? null : beat.id
                                    )
                                  }
                                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition ${
                                    openTagPickerBeatId === beat.id
                                      ? "font-medium text-[#e2c275]"
                                      : "hover:text-[#f2f4f8]"
                                  }`}
                                >
                                  <SmilePlus className="h-3.5 w-3.5" />
                                  แท็ก TTS
                                </button>
                                {convertedBeat && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(
                                        convertedBeat.text,
                                        `beat-${beat.id}`
                                      )
                                    }
                                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition hover:text-[#f2f4f8]"
                                  >
                                    {copiedKey === `beat-${beat.id}` ? (
                                      <>
                                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                                        <span className="text-emerald-300">
                                          คัดลอกแล้ว
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" />
                                        คัดลอกท่อนนี้
                                      </>
                                    )}
                                  </button>
                                )}
                                {currentScript.beats.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteBeat(beat.id)}
                                    aria-label="ลบท่อนนี้"
                                    className="shrink-0 transition hover:text-rose-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <>
                                <AutoResizeTextarea
                                  ref={(el) => {
                                    beatTextareaRefs.current[beat.id] = el;
                                  }}
                                  minRows={3}
                                  value={beat.spoken}
                                  onChange={(e) =>
                                    handleUpdateBeat(
                                      beat.id,
                                      "spoken",
                                      e.target.value
                                    )
                                  }
                                  placeholder="เขียนบทพูดสำหรับท่อนนี้... ใช้ ... เพื่อเว้นจังหวะ หรือกดแท็ก TTS"
                                  className="mt-3 w-full rounded-xl bg-[#0e1118]/90 p-3.5 text-sm leading-relaxed text-[#f2f4f8] placeholder-[#687286] outline-none ring-1 ring-white/[0.04] transition focus:ring-[#e2c275]/55"
                                />

                                {openTagPickerBeatId === beat.id && (
                                  <AudioTagPicker
                                    onInsertTag={(tag) =>
                                      handleInsertTagIntoBeat(
                                        beat.id,
                                        beat.spoken,
                                        tag
                                      )
                                    }
                                    onClose={() =>
                                      setOpenTagPickerBeatId(null)
                                    }
                                  />
                                )}

                                {/* Collapsible secondary cues matching main-page disclosure pattern */}
                                <div className="mt-3 border-t border-white/[0.06] pt-2.5">
                                  <button
                                    type="button"
                                    aria-expanded={isCueExpanded}
                                    onClick={() =>
                                      setExpandedBeatCueIds((prev) => ({
                                        ...prev,
                                        [beat.id]: !prev[beat.id],
                                      }))
                                    }
                                    className="flex w-full items-center justify-between gap-3 rounded-lg py-0.5 text-left transition hover:text-[#f2f4f8]"
                                  >
                                    <div className="min-w-0">
                                      <span className="block text-xs font-medium text-[#9aa3b5]">
                                        {isCueExpanded
                                          ? "ซ่อนโน้ตตัดต่อ"
                                          : "ดูโน้ตตัดต่อเพิ่มเติม"}
                                      </span>
                                      {!isCueExpanded && (
                                        <span className="mt-0.5 block truncate text-[11px] tabular-nums text-[#6f798d]">
                                          {cueCount > 0
                                            ? [
                                                hasVisual
                                                  ? `ภาพ: ${beat.visual.trim()}`
                                                  : null,
                                                hasOnScreen
                                                  ? `ข้อความขึ้นจอ: ${beat.onScreen.trim()}`
                                                  : null,
                                              ]
                                                .filter(Boolean)
                                                .join(" · ")
                                            : "ยังไม่ได้ใส่ภาพประกอบ / ข้อความขึ้นจอ"}
                                        </span>
                                      )}
                                    </div>
                                    <ChevronDown
                                      className={`h-3.5 w-3.5 shrink-0 text-[#7d879b] transition-transform ${
                                        isCueExpanded
                                          ? "rotate-180 text-[#e2c275]"
                                          : ""
                                      }`}
                                    />
                                  </button>

                                  {isCueExpanded && (
                                    <div className="mt-2.5 flex flex-col gap-2.5">
                                      <label className="block">
                                        <span className="mb-1 block text-[11px] text-[#7d879b]">
                                          ภาพประกอบ (Visual cue)
                                        </span>
                                        <AutoResizeTextarea
                                          minRows={1}
                                          value={beat.visual}
                                          onChange={(e) =>
                                            handleUpdateBeat(
                                              beat.id,
                                              "visual",
                                              e.target.value
                                            )
                                          }
                                          placeholder="อธิบายภาพหรือช็อตที่ใช้คู่กับท่อนนี้"
                                          className="w-full rounded-lg bg-[#0e1118]/90 px-2.5 py-2 text-xs leading-relaxed text-[#e4e8f0] placeholder-[#5e687c] outline-none ring-1 ring-white/[0.05] transition focus:ring-[#e2c275]/50"
                                        />
                                      </label>
                                      <label className="block">
                                        <span className="mb-1 block text-[11px] text-[#7d879b]">
                                          ข้อความขึ้นจอ (On-screen text)
                                        </span>
                                        <AutoResizeTextarea
                                          minRows={1}
                                          value={beat.onScreen}
                                          onChange={(e) =>
                                            handleUpdateBeat(
                                              beat.id,
                                              "onScreen",
                                              e.target.value
                                            )
                                          }
                                          placeholder="คำสั้นๆ หรือหัวข้อที่ขึ้นบนหน้าจอ"
                                          className="w-full rounded-lg bg-[#0e1118]/90 px-2.5 py-2 text-xs leading-relaxed text-[#e4e8f0] placeholder-[#5e687c] outline-none ring-1 ring-white/[0.05] transition focus:ring-[#e2c275]/50"
                                        />
                                      </label>
                                    </div>
                                  )}
                                </div>
                              </>
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={handleAddBeat}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 py-3 text-xs font-medium text-[#9aa3b5] transition hover:border-[#e2c275]/50 hover:text-[#e2c275]"
                      >
                        <Plus className="h-4 w-4" />
                        เพิ่มท่อนใหม่
                      </button>

                      <div className="flex justify-center pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              `${currentScript.id}.md`,
                              serializeScriptToMarkdown(currentScript),
                              "text/markdown;charset=utf-8"
                            )
                          }
                          className="inline-flex items-center gap-1.5 text-xs text-[#8d97ab] underline decoration-white/15 underline-offset-4 transition hover:text-[#e2c275] hover:decoration-[#e2c275]/60"
                        >
                          <Download className="h-3.5 w-3.5" />
                          ดาวน์โหลดทั้งเรื่อง (.md)
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* RIGHT: Live Gemini TTS & Cardboard Output Panel */}
                  <aside
                    className={`${
                      mobileStudioPane === "output" ? "block" : "hidden"
                    } min-w-0 lg:sticky lg:top-[76px] lg:block ${
                      showLibrary ? "lg:col-span-4" : "lg:col-span-5"
                    }`}
                  >
                    {ttsResult && (
                      <div className="flex min-w-0 flex-col gap-4 lg:rounded-2xl lg:border lg:border-white/[0.08] lg:bg-[#11141c] lg:p-5">
                        {/* Single-Line Compact Stats */}
                        <div className="flex items-center justify-between gap-2 text-sm tabular-nums">
                          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                            {outputTab === "subtitles" && subtitleResult ? (
                              <>
                                <span className="font-semibold text-[#f2f4f8]">
                                  {subtitleResult.cues.length}{" "}
                                  <span className="text-xs font-normal text-[#8d97ab]">
                                    บรรทัด
                                  </span>
                                </span>
                                <span
                                  className="text-[#4e5769]"
                                  aria-hidden="true"
                                >
                                  ·
                                </span>
                                <span className="font-medium text-[#e4e8f0]">
                                  {ttsResult.stats.formattedRange}
                                </span>
                              </>
                            ) : outputTab === "cardboard" ? (
                              <>
                                <span className="font-semibold text-[#f2f4f8]">
                                  Prompt ตัดต่อ
                                </span>
                                <span
                                  className="text-[#4e5769]"
                                  aria-hidden="true"
                                >
                                  ·
                                </span>
                                <span className="font-medium text-[#e4e8f0]">
                                  {ttsResult.stats.formattedRange}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="font-semibold text-[#f2f4f8]">
                                  {ttsResult.stats.chars.toLocaleString()}{" "}
                                  <span className="text-xs font-normal text-[#8d97ab]">
                                    ตัวอักษร
                                  </span>
                                </span>
                                <span
                                  className="text-[#4e5769]"
                                  aria-hidden="true"
                                >
                                  ·
                                </span>
                                <span className="font-medium text-[#e4e8f0]">
                                  {ttsResult.stats.formattedRange}
                                </span>
                              </>
                            )}
                          </div>

                          {(outputTab === "full" ||
                            outputTab === "beats") && (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={ttsEnabled}
                              aria-label={
                                ttsEnabled
                                  ? "ปิดปุ่มสร้างเสียง AI เพื่อกันโทเคนเกิน"
                                  : "เปิดปุ่มสร้างเสียง AI"
                              }
                              title={
                                ttsEnabled
                                  ? "คลิกเพื่อปิดปุ่มที่ใช้โทเคน AI ชั่วคราว"
                                  : "คลิกเพื่อเปิดใช้งานปุ่มสร้างเสียง AI อีกครั้ง"
                              }
                              onClick={() => {
                                setTtsEnabled((prev) => !prev);
                                setTtsError(null);
                              }}
                              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[11px] font-medium text-[#c5ccda] transition hover:text-[#f2f4f8]"
                            >
                                <span
                                  className={
                                    ttsEnabled
                                      ? "text-[#e2c275]"
                                      : "text-[#8d97ab]"
                                  }
                                >
                                  {ttsEnabled
                                    ? "สร้างเสียง AI"
                                    : "ปิดใช้โทเคน"}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition ${
                                    ttsEnabled
                                      ? "border-[#e2c275]/60 bg-[#e2c275]/25"
                                      : "border-white/15 bg-white/[0.06]"
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-2.5 w-2.5 rounded-full transition-transform ${
                                      ttsEnabled
                                        ? "translate-x-3.5 bg-[#e2c275]"
                                        : "translate-x-0.5 bg-[#7d879b]"
                                    }`}
                                  />
                              </span>
                            </button>
                          )}
                        </div>

                        {/* Output Mode Underline Tabs (Always Single Row) */}
                        <div className="flex items-center gap-5 overflow-x-auto border-b border-white/[0.08]">
                          {(
                            [
                              { id: "full", label: "เต็มเรื่อง" },
                              { id: "beats", label: "ทีละท่อน" },
                              { id: "subtitles", label: "ซับไตเติ้ล" },
                              { id: "cardboard", label: "Cardboard" },
                            ] as const
                          ).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setOutputTab(t.id)}
                              className={`relative shrink-0 whitespace-nowrap pb-2.5 text-xs font-medium transition ${
                                outputTab === t.id
                                  ? "text-[#f2f4f8]"
                                  : "text-[#8d97ab] hover:text-[#c5ccda]"
                              }`}
                            >
                              {t.label}
                              {outputTab === t.id && (
                                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
                              )}
                            </button>
                          ))}
                        </div>

                        {/* Output: Full Gemini TTS */}
                        {outputTab === "full" && (
                          <>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  !ttsEnabled ||
                                  !ttsResult.fullText ||
                                  ttsGeneratingKey === `${currentScript.id}:full`
                                }
                                title={
                                  !ttsEnabled
                                    ? "ปิดใช้งานชั่วคราว (เปิดสวิตช์สร้างเสียง AI ด้านบนเพื่อใช้งาน)"
                                    : "สร้างเสียง Gemini TTS เต็มเรื่อง"
                                }
                                onClick={() =>
                                  handleGenerateTts(
                                    ttsResult.fullText,
                                    `${currentScript.id}:full`
                                  )
                                }
                                className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/[0.08] disabled:text-[#7d879b]"
                              >
                                {ttsGeneratingKey ===
                                `${currentScript.id}:full` ? (
                                  <>
                                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                                    <span className="truncate">
                                      กำลังสร้างเสียง...
                                    </span>
                                  </>
                                ) : !ttsEnabled ? (
                                  <>
                                    <Volume2 className="h-4 w-4 shrink-0" />
                                    <span className="truncate">
                                      ปิดสร้างเสียง (กันโทเคนเกิน)
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-4 w-4 shrink-0" />
                                    <span className="truncate">
                                      สร้างเสียง Gemini TTS
                                    </span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(ttsResult.fullText, "full-tts")
                                }
                                aria-label="คัดลอกข้อความ"
                                title="คัดลอกข้อความ (Ctrl/Cmd + Shift + C)"
                                className="shrink-0 rounded-xl border border-white/10 p-2.5 text-[#c5ccda] transition hover:border-[#e2c275]/50 hover:text-[#e2c275]"
                              >
                                {copiedKey === "full-tts" ? (
                                  <Check className="h-4 w-4 text-emerald-400" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadTextFile(
                                    `${currentScript.id}_tts.txt`,
                                    ttsResult.fullText
                                  )
                                }
                                aria-label="ดาวน์โหลดไฟล์ .txt"
                                title="ดาวน์โหลด .txt"
                                className="shrink-0 rounded-xl border border-white/10 p-2.5 text-[#c5ccda] transition hover:border-white/25 hover:text-white"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                            </div>

                            {/* Compact Voice / Model summary row + expandable selectors */}
                            {(() => {
                              const activeVoiceId =
                                currentScript.lang === "en"
                                  ? channelConfig.voiceProfile.enVoice ?? "Kore"
                                  : channelConfig.voiceProfile.thVoice ?? "Kore";
                              const activeModelId =
                                channelConfig.voiceProfile.ttsModel ??
                                "gemini-3.8-flash-lite-tts";
                              const activeVoice =
                                GEMINI_TTS_VOICES.find(
                                  (v) => v.id === activeVoiceId
                                ) ?? GEMINI_TTS_VOICES[0];
                              const activeModel =
                                GEMINI_TTS_MODELS.find(
                                  (m) => m.id === activeModelId
                                ) ?? GEMINI_TTS_MODELS[0];
                              const isExpanded =
                                showVoiceSelector && ttsEnabled;

                              return (
                                <div className="flex flex-col gap-2">
                                  <div className="flex items-center justify-between gap-3 text-xs">
                                    <button
                                      type="button"
                                      disabled={!ttsEnabled}
                                      aria-expanded={isExpanded}
                                      onClick={() =>
                                        setShowVoiceSelector((prev) => !prev)
                                      }
                                      className="inline-flex min-w-0 items-center gap-1.5 text-left text-[#c5ccda] transition hover:text-[#e2c275] disabled:cursor-not-allowed disabled:opacity-45"
                                    >
                                      <span className="truncate font-medium text-[#e4e8f0]">
                                        {activeVoice.label}
                                      </span>
                                      <span
                                        className="text-[#4e5769]"
                                        aria-hidden="true"
                                      >
                                        ·
                                      </span>
                                      <span className="truncate text-[#9aa3b5]">
                                        {activeModel.shortLabel}
                                      </span>
                                      <ChevronDown
                                        className={`h-3.5 w-3.5 shrink-0 text-[#8d97ab] transition-transform ${
                                          isExpanded ? "rotate-180" : ""
                                        }`}
                                        aria-hidden="true"
                                      />
                                    </button>

                                    {fullTtsEstimate &&
                                      fullTtsEstimate.totalEstimatedTokens >
                                        0 && (
                                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums text-[11px] text-[#8d97ab]">
                                          <span>
                                            ~
                                            {formatCompactTokens(
                                              fullTtsEstimate.totalEstimatedTokens
                                            )}{" "}
                                            โทเคน
                                          </span>
                                          {fullTtsEstimate.isHighTtsUsage && (
                                            <span
                                              title="บทพูดยาว — อาจใช้โทเคนสูงในเวอร์ชันฟรี แนะนำสร้างทีละท่อน"
                                              aria-label="บทพูดยาว อาจใช้โทเคนสูงในเวอร์ชันฟรี"
                                              className="inline-flex cursor-help items-center text-amber-300"
                                            >
                                              <AlertTriangle className="h-3.5 w-3.5" />
                                            </span>
                                          )}
                                        </span>
                                      )}
                                  </div>

                                  {isExpanded && (
                                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/[0.08] bg-[#0e1118] p-2.5 sm:grid-cols-2">
                                      <label className="flex flex-col gap-1 text-[11px] text-[#8d97ab]">
                                        <span>เสียงผู้บรรยาย</span>
                                        <select
                                          aria-label="เลือกเสียงผู้บรรยาย"
                                          value={activeVoiceId}
                                          onChange={(e) => {
                                            const nextVoice = e.target
                                              .value as GeminiTtsVoice;
                                            setChannelConfig((prev) => ({
                                              ...prev,
                                              voiceProfile: {
                                                ...prev.voiceProfile,
                                                ...(currentScript.lang === "en"
                                                  ? { enVoice: nextVoice }
                                                  : { thVoice: nextVoice }),
                                              },
                                            }));
                                          }}
                                          className="w-full rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#e4e8f0] outline-none transition focus:border-[#e2c275]/60"
                                        >
                                          {GEMINI_TTS_VOICES.map((v) => (
                                            <option
                                              key={v.id}
                                              value={v.id}
                                              className="bg-[#11141c]"
                                            >
                                              เสียง {v.label} ({v.hintTh})
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                      <label className="flex flex-col gap-1 text-[11px] text-[#8d97ab]">
                                        <span>โมเดลเสียง</span>
                                        <select
                                          aria-label="เลือกโมเดลเสียง"
                                          value={activeModelId}
                                          onChange={(e) => {
                                            const nextModel = e.target
                                              .value as GeminiTtsModel;
                                            setChannelConfig((prev) => ({
                                              ...prev,
                                              voiceProfile: {
                                                ...prev.voiceProfile,
                                                ttsModel: nextModel,
                                              },
                                            }));
                                          }}
                                          className="w-full rounded-lg border border-white/10 bg-[#11141c] px-2.5 py-1.5 text-xs text-[#e4e8f0] outline-none transition focus:border-[#e2c275]/60"
                                        >
                                          {GEMINI_TTS_MODELS.map((m) => (
                                            <option
                                              key={m.id}
                                              value={m.id}
                                              className="bg-[#11141c]"
                                            >
                                              {m.shortLabel}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {!ttsEnabled && (
                              <p className="text-[11px] text-[#8d97ab]">
                                ปิดปุ่มใช้โทเคนไว้ชั่วคราว — คัดลอกและดาวน์โหลด .txt/.md ยังใช้ได้ปกติ
                              </p>
                            )}

                            {/* Inline Error */}
                            {ttsError && (
                              <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                                {ttsError}
                              </div>
                            )}

                            {/* Generated Full Audio Player */}
                            {ttsAudioMap[`${currentScript.id}:full`] && (
                              <div className="rounded-xl border border-[#e2c275]/25 bg-[#0e1118] p-3">
                                <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-[#9aa3b5]">
                                  <span>
                                    เสียง{" "}
                                    <span className="font-medium text-[#f2f4f8]">
                                      {
                                        ttsAudioMap[`${currentScript.id}:full`]
                                          .voice
                                      }
                                    </span>
                                    {ttsAudioMap[`${currentScript.id}:full`]
                                      .usage && (
                                      <span className="ml-2 tabular-nums text-[#7d879b]">
                                        ·{" "}
                                        {ttsAudioMap[
                                          `${currentScript.id}:full`
                                        ].usage!.totalTokens.toLocaleString(
                                          "en-US"
                                        )}{" "}
                                        โทเคน
                                      </span>
                                    )}
                                  </span>
                                  <a
                                    href={
                                      ttsAudioMap[`${currentScript.id}:full`]
                                        .url
                                    }
                                    download={`${currentScript.id}.wav`}
                                    className="inline-flex shrink-0 items-center gap-1 font-medium text-[#e2c275] underline decoration-[#e2c275]/40 underline-offset-4 transition hover:text-[#ecd291]"
                                  >
                                    <Download className="h-3 w-3" />
                                    ดาวน์โหลด .wav
                                  </a>
                                </div>
                                <audio
                                  controls
                                  src={
                                    ttsAudioMap[`${currentScript.id}:full`].url
                                  }
                                  className="h-9 w-full"
                                />
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-3">
                              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#9aa3b5] transition hover:text-[#e4e8f0]">
                                <input
                                  type="checkbox"
                                  checked={keepV3Tags}
                                  onChange={(e) =>
                                    setKeepV3Tags(e.target.checked)
                                  }
                                  className="accent-[#e2c275]"
                                />
                                เก็บแท็ก TTS
                              </label>

                              {ttsResult.fullText && (
                                <button
                                  type="button"
                                  aria-expanded={expandedOutputContent.full}
                                  onClick={() =>
                                    setExpandedOutputContent((prev) => ({
                                      ...prev,
                                      full: !prev.full,
                                    }))
                                  }
                                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
                                >
                                  <ChevronDown
                                    className={`h-3.5 w-3.5 transition-transform ${
                                      expandedOutputContent.full
                                        ? "rotate-180"
                                        : "-rotate-90"
                                    }`}
                                  />
                                  {expandedOutputContent.full
                                    ? "ซ่อนเนื้อหา"
                                    : "ดูเนื้อหาทั้งหมด"}
                                </button>
                              )}
                            </div>

                            {ttsResult.fullText ? (
                              expandedOutputContent.full ? (
                                <div className="overflow-x-hidden whitespace-pre-wrap break-words rounded-xl bg-[#0e1118] p-3.5 text-sm leading-relaxed text-[#f2f4f8] ring-1 ring-white/[0.06] [overflow-wrap:anywhere] sm:p-4 lg:max-h-[52vh] lg:overflow-y-auto">
                                  {ttsResult.fullText}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedOutputContent((prev) => ({
                                      ...prev,
                                      full: true,
                                    }))
                                  }
                                  className="block w-full rounded-xl bg-[#0e1118] p-3.5 text-left ring-1 ring-white/[0.06] transition hover:ring-white/[0.14] sm:p-4"
                                >
                                  <p className="line-clamp-3 break-words text-sm leading-relaxed text-[#c5ccda] [overflow-wrap:anywhere]">
                                    {ttsResult.fullText}
                                  </p>
                                  <span className="mt-2 block text-[11px] font-medium text-[#8d97ab]">
                                    แตะเพื่อขยายเนื้อหาทั้งหมด
                                  </span>
                                </button>
                              )
                            ) : (
                              <div className="rounded-xl bg-[#0e1118] p-3.5 text-sm leading-relaxed text-[#7d879b] ring-1 ring-white/[0.06] sm:p-4">
                                เริ่มพิมพ์บทพูดด้านซ้ายเพื่อเตรียมสร้างเสียงด้วย Gemini TTS
                              </div>
                            )}

                            {(ttsResult.detectedV3Tags.length > 0 ||
                              ttsResult.appliedTerms.length > 0 ||
                              (guardrailCheck && !guardrailCheck.over)) && (
                              <div className="border-t border-white/[0.06] pt-3">
                                <button
                                  type="button"
                                  aria-expanded={showOutputDetails}
                                  onClick={() =>
                                    setShowOutputDetails((prev) => !prev)
                                  }
                                  className="flex w-full items-center justify-between gap-3 rounded-lg py-0.5 text-left transition hover:text-[#f2f4f8]"
                                >
                                  <div className="min-w-0">
                                    <span className="block text-xs font-medium text-[#c5ccda]">
                                      {showOutputDetails
                                        ? "ซ่อนรายละเอียดการแปลงเสียง"
                                        : "ดูรายละเอียดการแปลงเสียง"}
                                    </span>
                                    {!showOutputDetails && (
                                      <span className="mt-0.5 block truncate text-[11px] tabular-nums text-[#7d879b]">
                                        {[
                                          ttsResult.appliedTerms.length > 0
                                            ? `คำอ่าน Glossary ${ttsResult.appliedTerms.length} คำ`
                                            : null,
                                          ttsResult.detectedV3Tags.length > 0
                                            ? `แท็ก TTS ${ttsResult.detectedV3Tags.length} ตัว`
                                            : null,
                                          guardrailCheck && !guardrailCheck.over
                                            ? guardrailCheck.label
                                            : null,
                                        ]
                                          .filter(Boolean)
                                          .join(" · ")}
                                      </span>
                                    )}
                                  </div>
                                  <ChevronDown
                                    className={`h-4 w-4 shrink-0 text-[#8d97ab] transition-transform ${
                                      showOutputDetails
                                        ? "rotate-180 text-[#e2c275]"
                                        : ""
                                    }`}
                                  />
                                </button>

                                {showOutputDetails && (
                                  <div className="mt-3 flex flex-col gap-3">
                                    {guardrailCheck && !guardrailCheck.over && (
                                      <div className="flex items-center justify-between gap-2 text-xs text-[#8d97ab]">
                                        <span>{guardrailCheck.label}</span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setActiveTab("settings")
                                          }
                                          className="shrink-0 text-[#9aa3b5] underline underline-offset-4 hover:text-[#e2c275]"
                                        >
                                          แก้เกณฑ์
                                        </button>
                                      </div>
                                    )}

                                    {ttsResult.detectedV3Tags.length > 0 && (
                                      <p className="text-xs leading-relaxed text-[#8d97ab]">
                                        <span className="text-[#c5ccda]">
                                          แท็ก TTS ({ttsResult.detectedV3Tags.length}):{" "}
                                        </span>
                                        {keepV3Tags
                                          ? ttsResult.detectedV3Tags.join(" · ")
                                          : "ตัดออกอัตโนมัติสำหรับโหมด Lite"}
                                      </p>
                                    )}

                                    {ttsResult.appliedTerms.length > 0 && (
                                      <div>
                                        <p className="mb-1.5 text-xs font-medium text-[#9aa3b5]">
                                          คำอ่านที่แปลงตาม Glossary (
                                          {ttsResult.appliedTerms.length})
                                        </p>
                                        <div className="flex max-h-28 flex-wrap gap-x-3 gap-y-1.5 overflow-y-auto text-xs leading-relaxed text-[#8d97ab]">
                                          {ttsResult.appliedTerms.map(
                                            (item) => (
                                              <span
                                                key={item.source}
                                                className="inline-flex items-baseline gap-1 whitespace-nowrap"
                                              >
                                                <span className="text-[#c5ccda]">
                                                  {item.source}
                                                </span>
                                                <span className="text-[#687286]">
                                                  →
                                                </span>
                                                <span className="text-[#e2c275]">
                                                  {item.target}
                                                </span>
                                                {item.count > 1 && (
                                                  <span className="tabular-nums text-[#7d879b]">
                                                    ×{item.count}
                                                  </span>
                                                )}
                                              </span>
                                            )
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )}

                        {/* Output: By Beat */}
                        {outputTab === "beats" && (
                          <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between gap-3">
                              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#9aa3b5] transition hover:text-[#e4e8f0]">
                                <input
                                  type="checkbox"
                                  checked={keepV3Tags}
                                  onChange={(e) =>
                                    setKeepV3Tags(e.target.checked)
                                  }
                                  className="accent-[#e2c275]"
                                />
                                เก็บแท็ก TTS
                              </label>

                              {ttsResult.beats.length > 1 &&
                                (() => {
                                  const allExpanded = ttsResult.beats.every(
                                    (b) => expandedOutputBeatIds[b.id]
                                  );
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next: Record<string, boolean> = {};
                                        if (!allExpanded) {
                                          for (const b of ttsResult.beats) {
                                            next[b.id] = true;
                                          }
                                        }
                                        setExpandedOutputBeatIds(next);
                                      }}
                                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
                                    >
                                      <ChevronDown
                                        className={`h-3.5 w-3.5 transition-transform ${
                                          allExpanded
                                            ? "rotate-180"
                                            : "-rotate-90"
                                        }`}
                                      />
                                      {allExpanded ? "ยุบทุกท่อน" : "ขยายทุกท่อน"}
                                    </button>
                                  );
                                })()}
                            </div>

                            {!ttsEnabled && (
                              <p className="text-[11px] text-[#8d97ab]">
                                ปิดปุ่มสร้างเสียงทีละท่อนไว้ชั่วคราว — คัดลอกท่อนยังใช้ได้ปกติ
                              </p>
                            )}

                            {ttsError && (
                              <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                                {ttsError}
                              </div>
                            )}

                            <div className="flex flex-col gap-2.5 lg:max-h-[56vh] lg:overflow-y-auto lg:pr-1">
                              {ttsResult.beats.map((b) => {
                                const isExpanded =
                                  Boolean(expandedOutputBeatIds[b.id]);
                                const isCopied =
                                  copiedKey === `panel-${b.id}`;
                                return (
                                  <div
                                    key={b.id}
                                    className="rounded-xl border border-white/[0.08] bg-[#11141c] transition hover:border-white/[0.14] lg:bg-[#0e1118]"
                                  >
                                    <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                                      <button
                                        type="button"
                                        aria-expanded={isExpanded}
                                        onClick={() =>
                                          setExpandedOutputBeatIds((prev) => ({
                                            ...prev,
                                            [b.id]: !prev[b.id],
                                          }))
                                        }
                                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                      >
                                        <ChevronDown
                                          className={`h-3.5 w-3.5 shrink-0 text-[#8d97ab] transition-transform ${
                                            isExpanded
                                              ? "rotate-180 text-[#e2c275]"
                                              : "-rotate-90"
                                          }`}
                                        />
                                        <span className="truncate text-xs font-semibold text-[#e2c275]">
                                          {b.heading}
                                        </span>
                                      </button>

                                      <div className="flex shrink-0 items-center gap-1.5">
                                        <button
                                          type="button"
                                          disabled={
                                            !ttsEnabled ||
                                            !b.text.trim() ||
                                            ttsGeneratingKey ===
                                              `${currentScript.id}:${b.id}`
                                          }
                                          onClick={() =>
                                            handleGenerateTts(
                                              b.text,
                                              `${currentScript.id}:${b.id}`
                                            )
                                          }
                                          aria-label={
                                            !ttsEnabled
                                              ? "ปิดใช้งานสร้างเสียงท่อนนี้"
                                              : "สร้างเสียงท่อนนี้"
                                          }
                                          title={
                                            !ttsEnabled
                                              ? "ปิดใช้งานชั่วคราวเพื่อกันโทเคนเกิน"
                                              : `สร้างเสียง Gemini TTS ท่อนนี้ (~${formatCompactTokens(
                                                  estimateTtsTokens(
                                                    b.text,
                                                    currentScript.lang
                                                  ).totalEstimatedTokens
                                                )} โทเคน)`
                                          }
                                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#e2c275]/35 bg-[#e2c275]/10 px-2 py-1 text-[11px] font-medium text-[#e2c275] transition hover:bg-[#e2c275]/20 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.04] disabled:text-[#7d879b] disabled:opacity-60"
                                        >
                                          {ttsGeneratingKey ===
                                          `${currentScript.id}:${b.id}` ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          ) : (
                                            <Volume2 className="h-3 w-3" />
                                          )}
                                          <span className="hidden sm:inline">
                                            เสียง
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleCopy(b.text, `panel-${b.id}`)
                                          }
                                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#e4e8f0] transition hover:border-[#e2c275]/50 hover:text-[#e2c275]"
                                        >
                                          {isCopied ? (
                                            <>
                                              <Check className="h-3 w-3 text-emerald-400" />
                                              <span>คัดลอกแล้ว</span>
                                            </>
                                          ) : (
                                            <>
                                              <Copy className="h-3 w-3" />
                                              <span className="tabular-nums">
                                                คัดลอก · {b.stats.chars}
                                              </span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>

                                    {ttsAudioMap[
                                      `${currentScript.id}:${b.id}`
                                    ] && (
                                      <div className="border-t border-white/[0.06] bg-[#0b0d12]/60 px-3.5 py-2.5">
                                        <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#8d97ab]">
                                          <span>
                                            เสียง{" "}
                                            {
                                              ttsAudioMap[
                                                `${currentScript.id}:${b.id}`
                                              ].voice
                                            }
                                            {ttsAudioMap[
                                              `${currentScript.id}:${b.id}`
                                            ].usage && (
                                              <span className="ml-2 tabular-nums text-[#7d879b]">
                                                ·{" "}
                                                {ttsAudioMap[
                                                  `${currentScript.id}:${b.id}`
                                                ].usage!.totalTokens.toLocaleString(
                                                  "en-US"
                                                )}{" "}
                                                โทเคน
                                              </span>
                                            )}
                                          </span>
                                          <a
                                            href={
                                              ttsAudioMap[
                                                `${currentScript.id}:${b.id}`
                                              ].url
                                            }
                                            download={`${currentScript.id}_${b.id}.wav`}
                                            className="inline-flex items-center gap-1 text-[#e2c275] hover:underline"
                                          >
                                            <Download className="h-3 w-3" />
                                            .wav
                                          </a>
                                        </div>
                                        <audio
                                          controls
                                          src={
                                            ttsAudioMap[
                                              `${currentScript.id}:${b.id}`
                                            ].url
                                          }
                                          className="h-8 w-full"
                                        />
                                      </div>
                                    )}

                                    {isExpanded ? (
                                      <p className="border-t border-white/[0.06] px-3.5 py-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#f2f4f8] [overflow-wrap:anywhere]">
                                        {b.text || (
                                          <span className="text-[#7d879b]">
                                            ยังไม่มีข้อความในท่อนนี้
                                          </span>
                                        )}
                                      </p>
                                    ) : (
                                      b.text && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedOutputBeatIds(
                                              (prev) => ({
                                                ...prev,
                                                [b.id]: true,
                                              })
                                            )
                                          }
                                          className="block w-full px-3.5 pb-3 pt-0 text-left"
                                        >
                                          <p className="line-clamp-2 break-words pl-5 text-xs leading-relaxed text-[#9aa3b5] [overflow-wrap:anywhere]">
                                            {b.text}
                                          </p>
                                        </button>
                                      )
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Output: Subtitles (.srt + clean text) */}
                        {outputTab === "subtitles" && subtitleResult && (
                          <>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    subtitleResult.cleanText,
                                    "subtitles-clean"
                                  )
                                }
                                className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291] active:scale-[0.99]"
                              >
                                {copiedKey === "subtitles-clean" ? (
                                  <>
                                    <Check className="h-4 w-4 shrink-0" />
                                    <span className="truncate">
                                      คัดลอกข้อความซับแล้ว
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-4 w-4 shrink-0" />
                                    <span className="truncate">
                                      คัดลอกข้อความซับสะอาด
                                    </span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadTextFile(
                                    `${currentScript.id}.srt`,
                                    subtitleResult.srtText
                                  )
                                }
                                aria-label="ดาวน์โหลดไฟล์ .srt"
                                title="ดาวน์โหลด .srt"
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-white"
                              >
                                <Download className="h-4 w-4" />
                                <span className="font-mono">.srt</span>
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              <p className="min-w-0 text-xs leading-relaxed text-[#8d97ab]">
                                คงคำสะกดจริงและตัด{" "}
                                <span className="font-mono text-[#c5ccda]">
                                  [แท็ก]
                                </span>{" "}
                                แล้ว
                              </p>

                              {subtitleResult.cues.length > 2 && (
                                <button
                                  type="button"
                                  aria-expanded={
                                    expandedOutputContent.subtitles
                                  }
                                  onClick={() =>
                                    setExpandedOutputContent((prev) => ({
                                      ...prev,
                                      subtitles: !prev.subtitles,
                                    }))
                                  }
                                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
                                >
                                  <ChevronDown
                                    className={`h-3.5 w-3.5 transition-transform ${
                                      expandedOutputContent.subtitles
                                        ? "rotate-180"
                                        : "-rotate-90"
                                    }`}
                                  />
                                  {expandedOutputContent.subtitles
                                    ? "ซ่อนเนื้อหา"
                                    : "ดูทั้งหมด"}
                                </button>
                              )}
                            </div>

                            <div className="divide-y divide-white/[0.06] overflow-x-hidden rounded-xl bg-[#0e1118] px-3.5 py-1.5 ring-1 ring-white/[0.06] sm:px-4 lg:max-h-[48vh] lg:overflow-y-auto">
                              {subtitleResult.cues.length === 0 ? (
                                <p className="py-3 text-xs text-[#7d879b]">
                                  เริ่มพิมพ์บทพูดด้านซ้ายเพื่อสร้างรายการซับไตเติ้ล
                                </p>
                              ) : (
                                <>
                                  {(expandedOutputContent.subtitles
                                    ? subtitleResult.cues
                                    : subtitleResult.cues.slice(0, 2)
                                  ).map((cue) => (
                                    <div
                                      key={cue.index}
                                      className="py-2.5 first:pt-2 last:pb-2"
                                    >
                                      <div className="mb-0.5 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[#8d97ab]">
                                        <span className="text-[#e2c275]">
                                          {String(cue.index).padStart(2, "0")}
                                        </span>
                                        <span>
                                          {cue.startLabel.slice(3, 8)} →{" "}
                                          {cue.endLabel.slice(3, 8)}
                                        </span>
                                      </div>
                                      <p className="break-words text-sm leading-snug text-[#f2f4f8] [overflow-wrap:anywhere]">
                                        {cue.text}
                                      </p>
                                    </div>
                                  ))}
                                  {!expandedOutputContent.subtitles &&
                                    subtitleResult.cues.length > 2 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedOutputContent((prev) => ({
                                            ...prev,
                                            subtitles: true,
                                          }))
                                        }
                                        className="block w-full py-2.5 text-left text-[11px] font-medium text-[#8d97ab] transition hover:text-[#e2c275]"
                                      >
                                        แตะเพื่อดูอีก{" "}
                                        {subtitleResult.cues.length - 2} บรรทัด
                                      </button>
                                    )}
                                </>
                              )}
                            </div>
                          </>
                        )}

                        {/* Output: Cardboard Prompt */}
                        {outputTab === "cardboard" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(cardboardPrompt, "cardboard-prompt")
                              }
                              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e2c275] px-4 py-2.5 text-sm font-semibold text-[#0b0d12] transition hover:bg-[#ecd291]"
                            >
                              {copiedKey === "cardboard-prompt" ? (
                                <>
                                  <Check className="h-4 w-4 shrink-0" />
                                  คัดลอก Prompt แล้ว
                                </>
                              ) : (
                                <>
                                  <Copy className="h-4 w-4 shrink-0" />
                                  คัดลอก Prompt ตัดต่อ Cardboard
                                </>
                              )}
                            </button>

                            <div className="flex justify-end">
                              <button
                                type="button"
                                aria-expanded={expandedOutputContent.cardboard}
                                onClick={() =>
                                  setExpandedOutputContent((prev) => ({
                                    ...prev,
                                    cardboard: !prev.cardboard,
                                  }))
                                }
                                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#9aa3b5] transition hover:text-[#e2c275]"
                              >
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform ${
                                    expandedOutputContent.cardboard
                                      ? "rotate-180"
                                      : "-rotate-90"
                                  }`}
                                />
                                {expandedOutputContent.cardboard
                                  ? "ซ่อน Prompt"
                                  : "ดู Prompt ทั้งหมด"}
                              </button>
                            </div>

                            {expandedOutputContent.cardboard ? (
                              <pre className="overflow-x-hidden whitespace-pre-wrap break-words rounded-xl bg-[#0e1118] p-3.5 font-mono text-xs leading-relaxed text-[#d0d6e3] ring-1 ring-white/[0.06] [overflow-wrap:anywhere] sm:p-4 lg:max-h-[50vh] lg:overflow-y-auto">
                                {cardboardPrompt}
                              </pre>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOutputContent((prev) => ({
                                    ...prev,
                                    cardboard: true,
                                  }))
                                }
                                className="block w-full rounded-xl bg-[#0e1118] p-3.5 text-left ring-1 ring-white/[0.06] transition hover:ring-white/[0.14] sm:p-4"
                              >
                                <pre className="line-clamp-3 overflow-hidden whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#9aa3b5] [overflow-wrap:anywhere]">
                                  {cardboardPrompt}
                                </pre>
                                <span className="mt-2 block text-[11px] font-medium text-[#8d97ab]">
                                  แตะเพื่อขยาย Prompt ทั้งหมด
                                </span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </aside>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: GAME KNOWLEDGE HUB */}
        {activeTab === "knowledge" && (
          <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6">
            <div>
              <button
                type="button"
                onClick={() => setActiveTab(lastMainTab)}
                className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#8d97ab] transition hover:text-[#e2c275]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                กลับไปหน้า{lastMainTab === "studio" ? "สคริปต์ & เสียง" : "สร้างจาก URL"}
              </button>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-[#f2f4f8]">
                    คลังเกม · {currentProject.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#9aa3b5]">
                    ข้อมูลจะถูกเชื่อมไปใช้ในหน้าสร้างจาก URL และหน้าสคริปต์อัตโนมัติ
                  </p>
                </div>
              <div className="flex items-center gap-5 border-b border-white/[0.08] sm:border-b-0">
                <button
                  type="button"
                  onClick={() => setKnowledgeSubTab("glossary")}
                  className={`relative whitespace-nowrap pb-2 text-sm font-medium transition ${
                    knowledgeSubTab === "glossary"
                      ? "text-[#f2f4f8]"
                      : "text-[#8d97ab] hover:text-[#f2f4f8]"
                  }`}
                >
                  คำอ่าน Glossary
                  <span className="ml-1.5 text-xs tabular-nums opacity-70">
                    {currentProject.glossary.length}
                  </span>
                  {knowledgeSubTab === "glossary" && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setKnowledgeSubTab("facts")}
                  className={`relative whitespace-nowrap pb-2 text-sm font-medium transition ${
                    knowledgeSubTab === "facts"
                      ? "text-[#f2f4f8]"
                      : "text-[#8d97ab] hover:text-[#f2f4f8]"
                  }`}
                >
                  ข้อมูลเกม Facts
                  {knowledgeSubTab === "facts" && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
                  )}
                </button>
              </div>
              </div>
            </div>

            {knowledgeSubTab === "glossary" && (
              <section className="rounded-2xl border border-white/[0.08] bg-[#11141c] p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#7d879b]" />
                    <input
                      type="text"
                      value={glossarySearch}
                      onChange={(e) => setGlossarySearch(e.target.value)}
                      placeholder="ค้นหาคำศัพท์..."
                      className="w-full rounded-lg border border-white/10 bg-[#0e1118] py-2 pl-9 pr-3 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
                    />
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#c5ccda] transition hover:border-white/25 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      ส่งออก .json
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddTermForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2c275] px-3.5 py-2 text-xs font-semibold text-[#0b0d12] transition hover:bg-[#ecd291]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      เพิ่มคำศัพท์
                    </button>
                  </div>
                </div>

                {showAddTermForm && (
                  <form
                    onSubmit={handleAddGlossaryTerm}
                    className="mb-4 grid grid-cols-1 gap-2 border-y border-white/[0.08] py-4 sm:grid-cols-4"
                  >
                    <input
                      type="text"
                      value={newTermSource}
                      onChange={(e) => setNewTermSource(e.target.value)}
                      placeholder="คำต้นฉบับ (เช่น Silvernia)"
                      className="rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
                      required
                    />
                    <input
                      type="text"
                      value={newTermTh}
                      onChange={(e) => setNewTermTh(e.target.value)}
                      placeholder="คำอ่านไทย (เช่น ซิลเวอร์เนีย)"
                      className="rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-xs text-[#f2f4f8] placeholder-[#687286] outline-none focus:border-[#e2c275]/70"
                    />
                    <input
                      type="text"
                      value={newTermEn}
                      onChange={(e) => setNewTermEn(e.target.value)}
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
                        onClick={() => setShowAddTermForm(false)}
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
                        const realIdx = currentProject.glossary.findIndex(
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
                                  handleUpdateGlossaryTerm(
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
                                  handleUpdateGlossaryTerm(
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
                                onClick={() =>
                                  handleDeleteGlossaryTerm(term.source)
                                }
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
              onImportBackup={handleImportBackup}
              onExportBackup={handleExportBackup}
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
        onConfirm={handleResetToRepoDefaults}
        onCancel={() => setShowResetConfirm(false)}
      />

      {/* Add New Game Modal */}
      {showNewGameForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!bootstrappingGame) {
              setShowNewGameForm(false);
              setBootstrapError(null);
            }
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
                onClick={() => {
                  setShowNewGameForm(false);
                  setBootstrapError(null);
                }}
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
                  setNewGameMode("url");
                  setBootstrapError(null);
                }}
                className={`relative pb-2.5 text-xs font-medium transition ${
                  newGameMode === "url"
                    ? "text-[#f2f4f8]"
                    : "text-[#8d97ab] hover:text-white"
                }`}
              >
                สร้างจากลิงก์ YouTube
                {newGameMode === "url" && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewGameMode("manual");
                  setBootstrapError(null);
                }}
                className={`relative pb-2.5 text-xs font-medium transition ${
                  newGameMode === "manual"
                    ? "text-[#f2f4f8]"
                    : "text-[#8d97ab] hover:text-white"
                }`}
              >
                กรอกชื่อเกมเอง
                {newGameMode === "manual" && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#e2c275]" />
                )}
              </button>
            </div>

            {newGameMode === "url" ? (
              <form
                onSubmit={handleBootstrapGameFromUrl}
                className="flex flex-col gap-4"
              >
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
                  <p className="text-xs text-rose-300 break-words [overflow-wrap:anywhere]">
                    {bootstrapError}
                  </p>
                )}

                <div className="mt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={bootstrappingGame}
                    onClick={() => setShowNewGameForm(false)}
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
              <form
                onSubmit={handleCreateGame}
                className="flex flex-col gap-4"
              >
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
                    onClick={() => setShowNewGameForm(false)}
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
      )}

      {/* Blueprint Creator Modal */}
      {showBlueprintModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowBlueprintModal(false)}
        >
          <form
            onSubmit={handleCreateFromBlueprint}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#11141c] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#f2f4f8]">
                  สร้างสคริปต์ใหม่ · {currentProject.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#9aa3b5]">
                  เลือกแม่พิมพ์โครงสร้างเพื่อเริ่มเขียนทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBlueprintModal(false)}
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
                <label className="mb-1.5 block text-xs text-[#9aa3b5]">
                  ภาษา
                </label>
                <select
                  value={bpLang}
                  onChange={(e) => setBpLang(e.target.value as ScriptLang)}
                  className="w-full rounded-lg border border-white/10 bg-[#0e1118] px-3 py-2 text-sm text-[#f2f4f8] outline-none focus:border-[#e2c275]/70"
                >
                  <option value="th">ไทย (TH)</option>
                  <option value="en">อังกฤษ (EN)</option>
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
                  placeholder="เช่น ความจริงสุดดาร์กของ Cinderella"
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
                onClick={() => setShowBlueprintModal(false)}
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
      )}
    </div>
  );
}
