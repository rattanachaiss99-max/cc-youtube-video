"use client";

import { useEffect, useState } from "react";
import { downloadTextFile } from "@/lib/download";
import {
  buildBackupBundle,
  normalizeChannelConfig,
  normalizeProjects,
  normalizeUiPrefs,
  parseBackupBundle,
} from "@/lib/studioSchema";
import type { ChannelConfig, GameProject, StudioBackupBundle } from "@/lib/types";

export const PROJECTS_STORAGE_KEY = "game_voice_studio_state_v2";
export const CONFIG_STORAGE_KEY = "game_voice_studio_channel_config_v1";
export const UI_PREFS_STORAGE_KEY = "game_voice_studio_ui_prefs_v1";

interface UseStudioPersistenceOptions {
  initialProjects: GameProject[];
  initialChannelConfig: ChannelConfig;
}

export function useStudioPersistence({
  initialProjects,
  initialChannelConfig,
}: UseStudioPersistenceOptions) {
  const [projects, setProjects] = useState<GameProject[]>(initialProjects);
  const [channelConfig, setChannelConfig] =
    useState<ChannelConfig>(initialChannelConfig);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [selectedGameSlug, setSelectedGameSlug] = useState<string>(
    initialProjects[0]?.slug ?? "silver-palace"
  );
  const [selectedScriptId, setSelectedScriptId] = useState<string>("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSampleScripts, setShowSampleScripts] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  // Hydrate & migrate legacy fields from locked localStorage keys
  useEffect(() => {
    try {
      const savedProjectsRaw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (savedProjectsRaw) {
        const migratedProjects = normalizeProjects(JSON.parse(savedProjectsRaw));
        if (migratedProjects) {
          setProjects(migratedProjects);
          setSelectedGameSlug(migratedProjects[0].slug);
          const firstCustom = migratedProjects[0].scripts.find((s) => s.isCustom);
          setSelectedScriptId(firstCustom?.id ?? "");
        }
      }

      const savedUiRaw = localStorage.getItem(UI_PREFS_STORAGE_KEY);
      if (savedUiRaw) {
        const prefs = normalizeUiPrefs(JSON.parse(savedUiRaw));
        if (typeof prefs.showLibrary === "boolean") {
          setShowLibrary(prefs.showLibrary);
        }
        if (typeof prefs.showSampleScripts === "boolean") {
          setShowSampleScripts(prefs.showSampleScripts);
        }
        if (typeof prefs.ttsEnabled === "boolean") {
          setTtsEnabled(prefs.ttsEnabled);
        }
      }

      const savedCfgRaw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (savedCfgRaw) {
        setChannelConfig(
          normalizeChannelConfig(JSON.parse(savedCfgRaw), initialChannelConfig)
        );
      }
    } catch {
      setStorageError("ไม่สามารถอ่านข้อมูลเดิมในเบราว์เซอร์ได้ จึงโหลดค่าเริ่มต้นแทน");
    } finally {
      setHydrated(true);
    }
  }, [initialChannelConfig]);

  // Persist changes to locked localStorage keys and surface quota errors quietly
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(channelConfig));
      localStorage.setItem(
        UI_PREFS_STORAGE_KEY,
        JSON.stringify({ showLibrary, showSampleScripts, ttsEnabled })
      );
      setStorageError((prev) =>
        prev?.includes("บันทึกข้อมูลลงเบราว์เซอร์") ? null : prev
      );
    } catch {
      setStorageError(
        "บันทึกข้อมูลลงเบราว์เซอร์ไม่สำเร็จ (พื้นที่จัดเก็บอาจเต็ม) แนะนำสำรองข้อมูลเป็นไฟล์ JSON"
      );
    }
  }, [projects, channelConfig, showLibrary, showSampleScripts, ttsEnabled, hydrated]);

  function exportBackup() {
    const bundle = buildBackupBundle(channelConfig, projects);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `game-voice-studio-backup-${stamp}.json`,
      JSON.stringify(bundle, null, 2),
      "application/json;charset=utf-8"
    );
  }

  function importBackup(bundle: StudioBackupBundle) {
    const parsed = parseBackupBundle(bundle, initialChannelConfig);
    if (!parsed.ok) {
      setStorageError(parsed.error);
      return;
    }
    setStorageError(null);
    setChannelConfig(parsed.bundle.channelConfig);
    if (parsed.bundle.projects.length > 0) {
      setProjects(parsed.bundle.projects);
      setSelectedGameSlug(parsed.bundle.projects[0].slug);
      setSelectedScriptId(parsed.bundle.projects[0].scripts[0]?.id ?? "");
    }
  }

  function resetToRepoDefaults() {
    try {
      localStorage.removeItem(PROJECTS_STORAGE_KEY);
      localStorage.removeItem(CONFIG_STORAGE_KEY);
      localStorage.removeItem(UI_PREFS_STORAGE_KEY);
    } catch {
      // ignore
    }
    setStorageError(null);
    setProjects(initialProjects);
    setChannelConfig(initialChannelConfig);
    setShowLibrary(false);
    setShowSampleScripts(false);
    setTtsEnabled(true);
    setSelectedGameSlug(initialProjects[0]?.slug ?? "silver-palace");
    setSelectedScriptId("");
  }

  return {
    projects,
    setProjects,
    channelConfig,
    setChannelConfig,
    hydrated,
    storageError,
    dismissStorageError: () => setStorageError(null),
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
  };
}
