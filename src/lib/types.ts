export type ScriptLang = "th" | "en";
export type ScriptFormat = "short" | "long";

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
  targetDuration: string;
  tone: string;
  elevenLabsPreset: string;
  beats: ScriptBeat[];
  isCustom?: boolean;
}

export interface GameProject {
  slug: string;
  name: string;
  subtitle: string;
  profileMarkdown: string;
  factsMarkdown: string;
  glossary: GlossaryTerm[];
  scripts: GameScript[];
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
}
