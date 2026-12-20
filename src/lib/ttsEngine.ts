import type {
  ChannelConfig,
  GameScript,
  GlossaryTerm,
  ProductionStatus,
  ScriptBeat,
  ScriptFormat,
  ScriptLang,
  TtsConversionResult,
  TtsStats,
} from "./types";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function formatDuration(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded < 60) {
    return `${rounded}s`;
  }
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function calculateTtsStats(text: string, lang: ScriptLang): TtsStats {
  const clean = text.trim();
  const chars = clean.length;
  // Exclude bracketed Eleven v3 tags when estimating spoken duration
  const spokenOnly = clean
    .replace(/\[[a-zA-Z0-9_\-\s]+\]\s*/g, "")
    .trim();
  const spokenChars = spokenOnly.length;
  const wordMatches = spokenOnly.match(/\S+/g);
  const words = wordMatches ? wordMatches.length : 0;

  let estMinSec = 0;
  let estMaxSec = 0;

  if (spokenChars > 0) {
    if (lang === "th") {
      // Fast-paced Thai gamer guide: ~20-24 chars/sec including spaces & pauses
      estMinSec = Math.round((spokenChars / 24) * 10) / 10;
      estMaxSec = Math.round((spokenChars / 20) * 10) / 10;
    } else {
      // Fast-paced EN gamer guide: ~160-180 WPM (2.65-3.0 words/sec)
      estMinSec = Math.round((words / 3.0) * 10) / 10;
      estMaxSec = Math.round((words / 2.65) * 10) / 10;
    }
  }

  return {
    chars,
    words,
    estMinSec,
    estMaxSec,
    formattedRange:
      spokenChars === 0
        ? "0s"
        : `${formatDuration(estMinSec)} – ${formatDuration(estMaxSec)}`,
  };
}

export function convertTextForElevenLabs(
  input: string,
  glossary: GlossaryTerm[],
  lang: ScriptLang,
  keepV3Tags: boolean
): { text: string; matched: Map<string, { target: string; count: number }> } {
  let t = input.replace(/\r\n/g, "\n").trim();
  const matched = new Map<string, { target: string; count: number }>();

  if (!keepV3Tags) {
    t = t.replace(/\[[a-zA-Z0-9_\-\s]+\]\s*/g, "");
  }

  const activeTerms = glossary
    .map((term) => ({
      source: term.source?.trim() ?? "",
      target: (lang === "th" ? term.th_tts : term.en_tts)?.trim() ?? "",
    }))
    .filter((item) => item.source && item.target && item.source !== item.target)
    .sort((a, b) => b.source.length - a.source.length);

  for (const item of activeTerms) {
    const escaped = escapeRegex(item.source);
    const isLatin = /^[A-Za-z0-9\s\-'.]+$/.test(item.source);
    const regex = isLatin
      ? new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "gi")
      : new RegExp(escaped, "g");

    let count = 0;
    t = t.replace(regex, () => {
      count += 1;
      return item.target;
    });

    if (count > 0) {
      const existing = matched.get(item.source);
      matched.set(item.source, {
        target: item.target,
        count: (existing?.count ?? 0) + count,
      });
    }
  }

  t = t.replace(/\n{3,}/g, "\n\n").trim();
  return { text: t, matched };
}

export function buildTtsExport(
  script: GameScript,
  glossary: GlossaryTerm[],
  keepV3Tags: boolean
): TtsConversionResult {
  const totalMatched = new Map<string, { target: string; count: number }>();
  const detectedTagSet = new Set<string>();
  const convertedBeats: TtsConversionResult["beats"] = [];

  for (const beat of script.beats) {
    const tagMatches = beat.spoken.match(/\[[a-zA-Z0-9_\-\s]+\]/g) ?? [];
    for (const rawTag of tagMatches) {
      detectedTagSet.add(rawTag.toLowerCase());
    }

    const { text, matched } = convertTextForElevenLabs(
      beat.spoken,
      glossary,
      script.lang,
      keepV3Tags
    );

    for (const [source, info] of matched.entries()) {
      const prev = totalMatched.get(source);
      totalMatched.set(source, {
        target: info.target,
        count: (prev?.count ?? 0) + info.count,
      });
    }

    convertedBeats.push({
      id: beat.id,
      heading: beat.heading,
      text,
      stats: calculateTtsStats(text, script.lang),
    });
  }

  const fullText = convertedBeats
    .map((b) => b.text)
    .filter(Boolean)
    .join("\n\n");

  const appliedTerms = Array.from(totalMatched.entries())
    .map(([source, info]) => ({
      source,
      target: info.target,
      count: info.count,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    fullText,
    beats: convertedBeats,
    stats: calculateTtsStats(fullText, script.lang),
    appliedTerms,
    detectedV3Tags: Array.from(detectedTagSet),
  };
}

export function parseMarkdownScript(
  markdown: string,
  filename: string,
  gameSlug: string
): GameScript {
  const raw = markdown.replace(/\r\n/g, "\n");
  const baseId = filename.replace(/\.md$/i, "");

  const titleMatch = raw.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : baseId;

  const langMatch = raw.match(/\*\*Language:\*\*\s*`?([A-Za-z]+)`?/i);
  const rawLang = langMatch ? langMatch[1].toLowerCase() : "";
  const lang: ScriptLang =
    rawLang === "en" || baseId.endsWith("_en") ? "en" : "th";

  const isLong =
    /16:9/i.test(raw) ||
    /\[LONG\]/i.test(title) ||
    baseId.startsWith("long_");
  const format: ScriptFormat = isLong ? "long" : "short";

  const durMatch = raw.match(/\*\*Target Duration:\*\*\s*`?([^`\n]+)`?/i);
  const targetDuration = durMatch
    ? durMatch[1].trim()
    : format === "short"
    ? "40–50 seconds"
    : "3.5–4.5 minutes";

  const toneMatch = raw.match(/\*\*Tone:\*\*\s*(.+)$/m);
  const tone = toneMatch
    ? toneMatch[1].trim()
    : "Fast-paced Gamer Guide";

  const presetMatch = raw.match(/\*\*ElevenLabs Preset:\*\*\s*(.+)$/m);
  const elevenLabsPreset = presetMatch
    ? presetMatch[1].replace(/`/g, "").trim()
    : format === "short"
    ? "Multilingual v2 | Speed 1.08 | Stability 0.40"
    : "Multilingual v2 | Speed 1.04 | Stability 0.50";

  const statusMatch = raw.match(/\*\*Status:\*\*\s*`?([a-z_]+)`?/i);
  const validStatuses: ProductionStatus[] = [
    "idea",
    "scripting",
    "voice_ready",
    "editing",
    "published",
  ];
  const parsedStatus = statusMatch
    ? (statusMatch[1].toLowerCase() as ProductionStatus)
    : "scripting";
  const status: ProductionStatus = validStatuses.includes(parsedStatus)
    ? parsedStatus
    : "scripting";

  const refMatch = raw.match(/\*\*Reference(?:\s+URL)?:\*\*\s*`?(https?:\/\/[^\s`]+)`?/i);
  const referenceUrl = refMatch ? refMatch[1].trim() : undefined;

  const beats: ScriptBeat[] = [];
  const sectionRegex =
    /###\s+([^\n]+)\n([\s\S]*?)<!--\s*TTS:START(?:\s+id="([^"]+)")?\s*-->([\s\S]*?)<!--\s*TTS:END\s*-->/g;

  let match: RegExpExecArray | null;
  let index = 1;
  while ((match = sectionRegex.exec(raw)) !== null) {
    const heading = match[1].trim();
    const meta = match[2];
    const beatId = match[3]?.trim() || `beat_${String(index).padStart(2, "0")}`;
    const spoken = match[4].trim();

    const visualMatch = meta.match(/^\s*-\s*\*\*Visual:\*\*\s*(.+)$/m);
    const onScreenMatch = meta.match(/^\s*-\s*\*\*On-Screen:\*\*\s*(.+)$/m);

    beats.push({
      id: beatId,
      heading,
      visual: visualMatch ? visualMatch[1].trim() : "",
      onScreen: onScreenMatch
        ? onScreenMatch[1].replace(/`/g, "").trim()
        : "",
      spoken,
    });
    index += 1;
  }

  return {
    id: baseId,
    filename,
    title,
    gameSlug,
    lang,
    format,
    status,
    referenceUrl,
    targetDuration,
    tone,
    elevenLabsPreset,
    beats,
  };
}

export function serializeScriptToMarkdown(script: GameScript): string {
  const aspect =
    script.format === "short"
      ? "Vertical `9:16` (Shorts / TikTok / Reels)"
      : "Horizontal `16:9` (YouTube)";

  const lines: string[] = [
    `# ${script.title}`,
    "",
    `- **Game:** \`${script.gameSlug}\``,
    `- **Language:** \`${script.lang.toUpperCase()}\``,
    `- **Format:** ${aspect}`,
    `- **Status:** \`${script.status}\``,
    `- **Target Duration:** \`${script.targetDuration}\``,
    `- **Tone:** ${script.tone}`,
    `- **ElevenLabs Preset:** ${script.elevenLabsPreset}`,
    ...(script.referenceUrl ? [`- **Reference URL:** ${script.referenceUrl}`] : []),
    "",
    "---",
    "",
    "## Voiceover Script",
    "",
  ];

  for (const beat of script.beats) {
    lines.push(`### ${beat.heading}`);
    if (beat.visual) lines.push(`- **Visual:** ${beat.visual}`);
    if (beat.onScreen) lines.push(`- **On-Screen:** \`${beat.onScreen}\``);
    lines.push("");
    lines.push(`<!-- TTS:START id="${beat.id}" -->`);
    lines.push(beat.spoken.trim());
    lines.push("<!-- TTS:END -->");
    lines.push("");
  }

  return lines.join("\n");
}

export function buildCardboardEditPrompt(
  script: GameScript,
  channelConfig?: ChannelConfig,
  audioFileName?: string
): string {
  const audio = audioFileName?.trim() || `${script.id}.mp3`;
  const isShort = script.format === "short";
  const aspectSpec = isShort
    ? "9:16 vertical (1080x1920) for YouTube Shorts / TikTok / Reels"
    : "16:9 horizontal (1920x1080) for YouTube";
  const duckDb = channelConfig?.cardboardSpecs.audioDuckDb ?? -18;
  const cutInterval = isShort
    ? channelConfig?.cardboardSpecs.shortCutInterval ?? "2 to 4 seconds"
    : channelConfig?.cardboardSpecs.longCutInterval ?? "6 to 12 seconds";
  const pacingSpec = isShort
    ? `Fast, punchy cuts every ${cutInterval}. Zero dead air at the start.`
    : `Crisp guide pacing with visual pattern interrupts every ${cutInterval}.`;
  const captionLang =
    script.lang === "th"
      ? channelConfig?.cardboardSpecs.captionStyleTh ??
        "Thai captions (bold, clean sans-serif, high-contrast white fill with dark outline)"
      : channelConfig?.cardboardSpecs.captionStyleEn ??
        "English dynamic word-timed captions (bold sans-serif, high-contrast white fill with dark outline)";

  const lines: string[] = [
    `Edit a fast-paced gaming guide video using the uploaded gameplay footage and the ElevenLabs voiceover file "${audio}".`,
    "",
    "PROJECT & STYLE SPECS:",
    `- Video Title: ${script.title}`,
    `- Output Format: ${aspectSpec}`,
    `- Voice-First Editing: Use "${audio}" as the master pacing track. Sync all video cuts strictly to each spoken beat below.`,
    `- Pacing: ${pacingSpec}`,
    `- Audio Mix: Keep voiceover clear at 0 dB / foreground. Duck original gameplay audio to around ${duckDb} dB while speaking, letting crisp SFX (parry clangs, hits) punch through on transitions.`,
    `- Captions: ${captionLang}.`,
    "",
    "BEAT-BY-BEAT EDITING PLAN:",
    "",
  ];

  script.beats.forEach((beat, idx) => {
    const cleanSpoken = beat.spoken
      .replace(/\[[a-zA-Z0-9_\-\s]+\]\s*/g, "")
      .replace(/\s+/g, " ")
      .trim();
    lines.push(`${idx + 1}. ${beat.heading}`);
    lines.push(`   - Voiceover Cue: "${cleanSpoken}"`);
    lines.push(
      `   - Visual Direction: ${beat.visual || "Match best gameplay action for this beat."}`
    );
    lines.push(`   - On-Screen Text: ${beat.onScreen || "(none)"}`);
    lines.push("");
  });

  return lines.join("\n").trim();
}
