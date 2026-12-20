import fs from "fs";
import path from "path";
import { parseMarkdownScript } from "./ttsEngine";
import type { ChannelConfig, GameProject, GameScript, GlossaryTerm } from "./types";

const DEFAULT_CHANNEL_CONFIG: ChannelConfig = {
  channelName: "Game Voice Studio",
  channelHandle: "@gamevoicestudio",
  defaultCreditOfficial: "🎬 @OfficialGame",
  defaultCreditCreator: "🎥 @creator",
  voiceProfile: {
    thVoiceName: "Thai Gamer Guide",
    thVoiceId: "",
    enVoiceName: "EN Crisp Gamer Guide",
    enVoiceId: "",
    defaultModel: "eleven_multilingual_v2",
    shortSpeed: 1.08,
    shortStability: 0.4,
    shortSimilarity: 0.8,
    longSpeed: 1.04,
    longStability: 0.5,
    longSimilarity: 0.8,
  },
  pacingGuardrails: {
    shortMaxCharsTh: 1000,
    shortMaxWordsEn: 165,
    longTargetCharsTh: 4500,
    longTargetWordsEn: 750,
    hookMaxSeconds: 4,
  },
  cardboardSpecs: {
    audioDuckDb: -18,
    shortCutInterval: "2 to 4 seconds",
    longCutInterval: "6 to 12 seconds",
    captionStyleTh:
      "Bold clean Thai sans-serif, high-contrast white fill with dark outline, lower-center safe zone",
    captionStyleEn:
      "Dynamic word-timed English bold sans-serif, high-contrast white fill with dark outline, lower-center safe zone",
  },
};

export function loadChannelConfig(): ChannelConfig {
  const cfgPath = path.join(process.cwd(), "core", "channel-config.json");
  if (!fs.existsSync(cfgPath)) {
    return DEFAULT_CHANNEL_CONFIG;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    return {
      ...DEFAULT_CHANNEL_CONFIG,
      ...parsed,
      voiceProfile: {
        ...DEFAULT_CHANNEL_CONFIG.voiceProfile,
        ...(parsed.voiceProfile ?? {}),
      },
      pacingGuardrails: {
        ...DEFAULT_CHANNEL_CONFIG.pacingGuardrails,
        ...(parsed.pacingGuardrails ?? {}),
      },
      cardboardSpecs: {
        ...DEFAULT_CHANNEL_CONFIG.cardboardSpecs,
        ...(parsed.cardboardSpecs ?? {}),
      },
    };
  } catch {
    return DEFAULT_CHANNEL_CONFIG;
  }
}

function titleCaseSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function loadStudioProjects(): GameProject[] {
  const gamesRoot = path.join(process.cwd(), "games");
  if (!fs.existsSync(gamesRoot)) {
    return [];
  }

  const dirs = fs
    .readdirSync(gamesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const projects: GameProject[] = [];

  for (const slug of dirs) {
    const gameDir = path.join(gamesRoot, slug);
    const profilePath = path.join(gameDir, "game-profile.md");
    const factsPath = path.join(gameDir, "facts.md");
    const glossaryPath = path.join(gameDir, "glossary.json");
    const scriptsDir = path.join(gameDir, "scripts");

    const profileMarkdown = fs.existsSync(profilePath)
      ? fs.readFileSync(profilePath, "utf8")
      : "";
    const factsMarkdown = fs.existsSync(factsPath)
      ? fs.readFileSync(factsPath, "utf8")
      : "";

    let name = titleCaseSlug(slug);
    let subtitle = "Multi-Game Voiceover Project";
    const nameMatch = profileMarkdown.match(/\*\*Game Title:\*\*\s*(.+)$/m);
    if (nameMatch) name = nameMatch[1].trim();
    const genreMatch = profileMarkdown.match(/\*\*Genre:\*\*\s*(.+)$/m);
    if (genreMatch) subtitle = genreMatch[1].trim();

    let glossary: GlossaryTerm[] = [];
    if (fs.existsSync(glossaryPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(glossaryPath, "utf8"));
        if (Array.isArray(parsed.terms)) {
          glossary = parsed.terms;
        }
      } catch {
        glossary = [];
      }
    }

    const scripts: GameScript[] = [];
    if (fs.existsSync(scriptsDir)) {
      const files = fs
        .readdirSync(scriptsDir)
        .filter((f) => f.endsWith(".md") && !f.includes("_draft"))
        .sort();

      for (const filename of files) {
        const md = fs.readFileSync(path.join(scriptsDir, filename), "utf8");
        const parsedScript = parseMarkdownScript(md, filename, slug);
        if (parsedScript.beats.length > 0) {
          scripts.push(parsedScript);
        }
      }
    }

    projects.push({
      slug,
      name,
      subtitle,
      profileMarkdown,
      factsMarkdown,
      glossary,
      scripts,
    });
  }

  return projects;
}
