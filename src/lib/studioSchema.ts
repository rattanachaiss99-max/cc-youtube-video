import type {
  ChannelConfig,
  GameProject,
  GameScript,
  GlossaryTerm,
  ScriptBeat,
  StudioBackupBundle,
} from "./types";

export const STUDIO_SCHEMA_VERSION = 2;

export interface UiPrefsState {
  showLibrary: boolean;
  showSampleScripts: boolean;
  ttsEnabled: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deeply merges a partial or legacy ChannelConfig onto defaults while
 * dropping unused legacy keys (e.g. `defaultModel`).
 */
export function normalizeChannelConfig(
  raw: unknown,
  fallback: ChannelConfig
): ChannelConfig {
  if (!isRecord(raw)) return fallback;

  const rawVoice = isRecord(raw.voiceProfile) ? raw.voiceProfile : {};
  const cleanedVoice: Record<string, unknown> = {
    ...fallback.voiceProfile,
    ...rawVoice,
  };
  delete cleanedVoice.defaultModel;

  const rawGuardrails = isRecord(raw.pacingGuardrails)
    ? raw.pacingGuardrails
    : {};
  const rawCardboard = isRecord(raw.cardboardSpecs) ? raw.cardboardSpecs : {};

  return {
    ...fallback,
    channelName:
      typeof raw.channelName === "string"
        ? raw.channelName
        : fallback.channelName,
    channelHandle:
      typeof raw.channelHandle === "string"
        ? raw.channelHandle
        : fallback.channelHandle,
    defaultCreditOfficial:
      typeof raw.defaultCreditOfficial === "string"
        ? raw.defaultCreditOfficial
        : fallback.defaultCreditOfficial,
    defaultCreditCreator:
      typeof raw.defaultCreditCreator === "string"
        ? raw.defaultCreditCreator
        : fallback.defaultCreditCreator,
    voiceProfile: cleanedVoice as unknown as ChannelConfig["voiceProfile"],
    pacingGuardrails: {
      ...fallback.pacingGuardrails,
      ...rawGuardrails,
    } as ChannelConfig["pacingGuardrails"],
    cardboardSpecs: {
      ...fallback.cardboardSpecs,
      ...rawCardboard,
    } as ChannelConfig["cardboardSpecs"],
  };
}

export function normalizeGlossaryTerm(raw: unknown): GlossaryTerm | null {
  if (!isRecord(raw)) return null;
  const source = typeof raw.source === "string" ? raw.source.trim() : "";
  if (!source) return null;
  return {
    source,
    th_tts: typeof raw.th_tts === "string" ? raw.th_tts : source,
    en_tts: typeof raw.en_tts === "string" ? raw.en_tts : source,
  };
}

export function normalizeBeat(raw: unknown, index: number): ScriptBeat {
  const rec = isRecord(raw) ? raw : {};
  return {
    id:
      typeof rec.id === "string" && rec.id.trim()
        ? rec.id
        : `beat_${String(index + 1).padStart(2, "0")}`,
    heading:
      typeof rec.heading === "string"
        ? rec.heading
        : `[${String(index + 1).padStart(2, "0")}] ท่อนใหม่`,
    visual: typeof rec.visual === "string" ? rec.visual : "",
    onScreen: typeof rec.onScreen === "string" ? rec.onScreen : "",
    spoken: typeof rec.spoken === "string" ? rec.spoken : "",
  };
}

/**
 * Migrates legacy script fields (`elevenLabsPreset` -> `voicePreset`) and strips
 * stale `[SHORT]` / `[LONG]` prefixes from script titles.
 */
export function normalizeScript(raw: unknown, fallbackGameSlug: string): GameScript | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  if (!id) return null;

  const format = raw.format === "long" ? "long" : "short";
  const lang = raw.lang === "en" ? "en" : "th";
  const legacyPreset =
    typeof raw.elevenLabsPreset === "string" ? raw.elevenLabsPreset : "";
  const voicePreset =
    typeof raw.voicePreset === "string" && raw.voicePreset.trim()
      ? raw.voicePreset
      : legacyPreset ||
        (format === "short"
          ? "gemini-3.8-flash-lite-tts | TH:Kore / EN:Zephyr"
          : "gemini-3.8-flash-tts | TH:Kore / EN:Zephyr");

  const beats = Array.isArray(raw.beats)
    ? raw.beats.map((b, i) => normalizeBeat(b, i))
    : [];

  return {
    id,
    filename: typeof raw.filename === "string" ? raw.filename : `${id}.md`,
    title: String(raw.title ?? "")
      .replace(/^\[(SHORT|LONG)\]\s*/i, "")
      .trim(),
    gameSlug:
      typeof raw.gameSlug === "string" && raw.gameSlug.trim()
        ? raw.gameSlug
        : fallbackGameSlug,
    lang,
    format,
    blueprintId:
      typeof raw.blueprintId === "string"
        ? (raw.blueprintId as GameScript["blueprintId"])
        : undefined,
    referenceUrl:
      typeof raw.referenceUrl === "string" && raw.referenceUrl.trim()
        ? raw.referenceUrl
        : undefined,
    targetDuration:
      typeof raw.targetDuration === "string"
        ? raw.targetDuration
        : format === "short"
        ? "40–50 seconds"
        : "3.5–4.5 minutes",
    tone: typeof raw.tone === "string" ? raw.tone : "Fast-paced Gamer Guide",
    voicePreset,
    includeTtsTags:
      typeof raw.includeTtsTags === "boolean" ? raw.includeTtsTags : undefined,
    beats,
    isCustom: typeof raw.isCustom === "boolean" ? raw.isCustom : undefined,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

export function normalizeProject(raw: unknown): GameProject | null {
  if (!isRecord(raw)) return null;
  const slug = typeof raw.slug === "string" ? raw.slug.trim() : "";
  if (!slug) return null;

  const glossary = Array.isArray(raw.glossary)
    ? raw.glossary
        .map(normalizeGlossaryTerm)
        .filter((t): t is GlossaryTerm => t !== null)
    : [];

  const scripts = Array.isArray(raw.scripts)
    ? raw.scripts
        .map((s) => normalizeScript(s, slug))
        .filter((s): s is GameScript => s !== null)
    : [];

  return {
    slug,
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name : slug,
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle : "",
    profileMarkdown:
      typeof raw.profileMarkdown === "string" ? raw.profileMarkdown : "",
    factsMarkdown:
      typeof raw.factsMarkdown === "string" ? raw.factsMarkdown : "",
    glossary,
    scripts,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

export function normalizeProjects(raw: unknown): GameProject[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const normalized = raw
    .map(normalizeProject)
    .filter((p): p is GameProject => p !== null);
  return normalized.length > 0 ? normalized : null;
}

export function normalizeUiPrefs(raw: unknown): Partial<UiPrefsState> {
  if (!isRecord(raw)) return {};
  const result: Partial<UiPrefsState> = {};
  if (typeof raw.showLibrary === "boolean") {
    result.showLibrary = raw.showLibrary;
  }
  if (typeof raw.showSampleScripts === "boolean") {
    result.showSampleScripts = raw.showSampleScripts;
  }
  if (typeof raw.ttsEnabled === "boolean") {
    result.ttsEnabled = raw.ttsEnabled;
  }
  return result;
}

export function buildBackupBundle(
  channelConfig: ChannelConfig,
  projects: GameProject[]
): StudioBackupBundle {
  return {
    version: STUDIO_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    channelConfig,
    projects,
  };
}

/**
 * Validates and migrates an imported JSON backup (v1 or v2) safely.
 */
export function parseBackupBundle(
  raw: unknown,
  fallbackConfig: ChannelConfig
): {
  ok: true;
  bundle: StudioBackupBundle;
  migratedFromLegacy: boolean;
} | {
  ok: false;
  error: string;
} {
  if (!isRecord(raw)) {
    return { ok: false, error: "ไฟล์สำรองข้อมูลไม่ถูกต้อง (ไม่ใช่รูปแบบ JSON object)" };
  }

  const rawVersion = typeof raw.version === "number" ? raw.version : 1;
  const normalizedProjects = normalizeProjects(raw.projects);
  const hasConfig = isRecord(raw.channelConfig);

  if (!normalizedProjects && !hasConfig) {
    return {
      ok: false,
      error: "ไม่พบข้อมูลโปรเจกต์หรือการตั้งค่าช่องในไฟล์สำรองนี้",
    };
  }

  return {
    ok: true,
    migratedFromLegacy: rawVersion < STUDIO_SCHEMA_VERSION,
    bundle: {
      version: STUDIO_SCHEMA_VERSION,
      exportedAt:
        typeof raw.exportedAt === "string"
          ? raw.exportedAt
          : new Date().toISOString(),
      channelConfig: normalizeChannelConfig(raw.channelConfig, fallbackConfig),
      projects: normalizedProjects ?? [],
    },
  };
}
