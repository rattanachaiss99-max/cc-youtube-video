import type { GeminiTtsModel, GeminiTtsVoice } from "./ttsTags";

export type ScriptLang = "th" | "en";
export type ScriptFormat = "short" | "long";

export type BlueprintId =
  | "3-mistakes-short"
  | "lore-teaser-short"
  | "character-spotlight-short"
  | "day1-guide-long";

export interface ChannelConfig {
  channelName: string;
  channelHandle: string;
  defaultCreditOfficial: string;
  defaultCreditCreator: string;
  voiceProfile: {
    thVoiceName: string;
    thVoiceId: string;
    enVoiceName: string;
    enVoiceId: string;
    ttsModel?: GeminiTtsModel;
    thVoice?: GeminiTtsVoice;
    enVoice?: GeminiTtsVoice;
    defaultStyle?: string;
    lockVoiceSettings?: boolean;
    shortSpeed: number;
    shortStability: number;
    shortSimilarity: number;
    longSpeed: number;
    longStability: number;
    longSimilarity: number;
  };
  pacingGuardrails: {
    shortMaxCharsTh: number;
    shortMaxWordsEn: number;
    longTargetCharsTh: number;
    longTargetWordsEn: number;
    hookMaxSeconds: number;
  };
  cardboardSpecs: {
    audioDuckDb: number;
    shortCutInterval: string;
    longCutInterval: string;
    captionStyleTh: string;
    captionStyleEn: string;
  };
}

export interface GlossaryTerm {
  source: string;
  th_tts: string;
  en_tts: string;
}

export interface ScriptBeat {
  id: string;
  heading: string;
  visual: string;
  onScreen: string;
  spoken: string;
}

export interface GameScript {
  id: string;
  filename: string;
  title: string;
  gameSlug: string;
  lang: ScriptLang;
  format: ScriptFormat;
  blueprintId?: BlueprintId;
  referenceUrl?: string;
  targetDuration: string;
  tone: string;
  voicePreset: string;
  includeTtsTags?: boolean;
  beats: ScriptBeat[];
  isCustom?: boolean;
  updatedAt?: string;
}

export interface GameProject {
  slug: string;
  name: string;
  subtitle: string;
  profileMarkdown: string;
  factsMarkdown: string;
  glossary: GlossaryTerm[];
  scripts: GameScript[];
  updatedAt?: string;
}

export interface TtsStats {
  chars: number;
  words: number;
  estMinSec: number;
  estMaxSec: number;
  formattedRange: string;
}

export interface TtsConversionResult {
  fullText: string;
  beats: Array<{
    id: string;
    heading: string;
    text: string;
    stats: TtsStats;
  }>;
  stats: TtsStats;
  appliedTerms: Array<{ source: string; target: string; count: number }>;
  detectedTtsTags: string[];
}

export interface StudioBackupBundle {
  version: number;
  exportedAt: string;
  channelConfig: ChannelConfig;
  projects: GameProject[];
}
