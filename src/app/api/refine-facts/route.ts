import { NextRequest, NextResponse } from "next/server";
import {
  callGeminiJson,
  callGeminiWithGoogleSearch,
  resolveGeminiApiKey,
} from "@/lib/geminiServer";
import { fetchYouTubeOembed, normalizeYouTubeWatchUrl } from "@/lib/youtube";
import type { GlossaryTerm } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export type RefineMode = "web_search" | "youtube_url" | "story_merge";

export interface RefineFactsResponse {
  updatedFactsMarkdown: string;
  changeSummary: string[];
  suggestedGlossary: GlossaryTerm[];
  sources: Array<{ title: string; uri: string }>;
  updatedDate: string;
}

interface GeminiMergePayload {
  updatedFactsMarkdown: string;
  changeSummary: string[];
  suggestedGlossary: GlossaryTerm[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      mode?: RefineMode;
      gameName?: string;
      existingFacts?: string;
      existingGlossaryTerms?: string[];
      focusQuery?: string;
      youtubeUrl?: string;
      storyContext?: string;
      apiKey?: string;
    };

    if (!resolveGeminiApiKey(body.apiKey)) {
      return NextResponse.json(
        {
          error:
            "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กรุณาเพิ่มใน Vercel Environment Variables หรือตั้งค่าในหน้า 1. สร้างจาก URL)",
        },
        { status: 400 }
      );
    }

    const mode: RefineMode =
      body.mode === "youtube_url" || body.mode === "story_merge"
        ? body.mode
        : "web_search";

    const gameName = body.gameName?.trim() || "Game";
    const existingFacts = (body.existingFacts ?? "").trim().slice(0, 8000);
    const existingTerms = (body.existingGlossaryTerms ?? []).slice(0, 150);
    const todayIso = new Date().toISOString().slice(0, 10);

    let newSourceMaterial = "";
    let attachYoutubeUrl: string | undefined;
    let sources: Array<{ title: string; uri: string }> = [];

    if (mode === "web_search") {
      const focus =
        body.focusQuery?.trim() ||
        "latest patch notes, current version, banners, new characters, upcoming updates, core mechanics";

      const searchResult = await callGeminiWithGoogleSearch({
        apiKey: body.apiKey,
        systemInstruction:
          "You are an accurate video game research assistant. Search the live web for the latest verified information about the game, separating confirmed official facts from unconfirmed leaks/theories. Be concise and factual.",
        userPrompt: `Today's date is ${todayIso}.
Search for the latest verified updates for the game "${gameName}".
Focus specifically on: ${focus}

Provide a dense factual briefing covering:
1. Current live patch/version, active banners, and upcoming confirmed release dates.
2. Any recent balance/mechanic changes or newly added characters/factions/quests.
3. Clearly mark unconfirmed rumors or fan theories as [Theory].
4. List any notable new proper nouns (character names, locations, factions, mechanics).`,
      });

      newSourceMaterial = searchResult.text;
      sources = searchResult.sources.slice(0, 6);
    } else if (mode === "youtube_url") {
      const canonicalYt = normalizeYouTubeWatchUrl(body.youtubeUrl);
      if (!canonicalYt) {
        return NextResponse.json(
          {
            error:
              "กรุณาวางลิงก์ YouTube สาธารณะที่ถูกต้อง (รองรับ youtube.com/watch, youtu.be และ Shorts)",
          },
          { status: 400 }
        );
      }
      attachYoutubeUrl = canonicalYt;
      const oembed = await fetchYouTubeOembed(canonicalYt);
      sources = [
        {
          title: oembed?.title || canonicalYt,
          uri: canonicalYt,
        },
      ];
      newSourceMaterial = `YouTube Reference Video: ${oembed?.title || canonicalYt} (Channel: ${
        oembed?.author_name || "Unknown"
      }). Watch and listen to the attached video directly to extract any new patch info, characters, lore, mechanics, or release dates.`;
    } else {
      const ctx = (body.storyContext ?? "").trim();
      if (ctx.length < 30) {
        return NextResponse.json(
          { error: "ยังไม่มีข้อมูลเนื้อเรื่องสำหรับนำมาผสานเข้า Facts" },
          { status: 400 }
        );
      }
      newSourceMaterial = ctx.slice(0, 12000);
    }

    const mergeSystemInstruction = `You are a senior gaming knowledge-base editor maintaining a clean, always-up-to-date Thai Markdown "facts.md" for "${gameName}".

Your job is to SMART-MERGE new verified information into the existing facts.md — NOT blindly append!

MANDATORY 3-LAYER STRUCTURE (MUST KEEP IN THIS EXACT ORDER):
# ${gameName} — Verified Facts & Mechanics
> Updated: ${todayIso}

## 1. Live Status & Patch ล่าสุด
- Current patch/version, active banners, upcoming confirmed dates/events.
- OVERWRITE or REMOVE outdated/expired dates from old facts when newer data supersedes them.

## 2. Core Mechanics & Gameplay
- Concise 1-line bullets of core combat loop, character roles, progression rules, beginner traps.
- Deduplicate overlapping points. Keep evergreen facts sharp.

## 3. Lore, Characters & Factions
- Key worldbuilding, characters, factions, story beats.
- Strictly tag confirmed details as [Confirmed] and unconfirmed clues/speculation as [Theory].

STRICT CONSTRAINTS:
- Keep total "updatedFactsMarkdown" crisp and high-density: between 1,800 and 5,000 characters so it never gets truncated in script prompts!
- Preserve valuable existing facts that are still valid; only remove/replace what is outdated or redundant.
- Return 3 to 5 crisp Thai bullet points in "changeSummary" describing what was added, updated, or cleaned up.
- In "suggestedGlossary", include ONLY new proper nouns/mechanics not already in Existing Glossary Terms (with clean Thai TTS phonetic reading for ElevenLabs).
- Output STRICT valid JSON only.`;

    const mergeUserPrompt = `Game: ${gameName}
Today's Date: ${todayIso}
Existing Glossary Terms (skip these): ${existingTerms.join(", ") || "None"}

=== EXISTING FACTS.MD ===
${existingFacts || "(empty — create fresh 3-layer facts.md)"}

=== NEW INFORMATION TO SMART-MERGE ===
${newSourceMaterial}

Return STRICT JSON matching this exact schema:
{
  "updatedFactsMarkdown": "# ${gameName} — Verified Facts & Mechanics\\n> Updated: ${todayIso}\\n\\n## 1. Live Status & Patch ล่าสุด\\n...",
  "changeSummary": [
    "อัปเดตข้อมูลแพตช์ล่าสุด / วันที่ ...",
    "เพิ่มข้อมูลตัวละคร/ระบบใหม่ ...",
    "ตัดข้อมูลที่ซ้ำซ้อนหรือหมดอายุออก ..."
  ],
  "suggestedGlossary": [
    {
      "source": "NewGameTerm",
      "th_tts": "คำอ่านไทยสำหรับ ElevenLabs",
      "en_tts": "Clean English reading"
    }
  ]
}`;

    const merged = await callGeminiJson<GeminiMergePayload>({
      apiKey: body.apiKey,
      systemInstruction: mergeSystemInstruction,
      userPrompt: mergeUserPrompt,
      youtubeUrl: attachYoutubeUrl,
      temperature: 0.35,
    });

    const cleanGlossary: GlossaryTerm[] = Array.isArray(merged.suggestedGlossary)
      ? merged.suggestedGlossary
          .filter((g) => g?.source?.trim())
          .map((g) => ({
            source: g.source.trim(),
            th_tts: (g.th_tts || g.source).trim(),
            en_tts: (g.en_tts || g.source).trim(),
          }))
      : [];

    const response: RefineFactsResponse = {
      updatedFactsMarkdown: merged.updatedFactsMarkdown?.trim() || existingFacts,
      changeSummary: Array.isArray(merged.changeSummary)
        ? merged.changeSummary
        : ["ขัดเกลาและอัปเดตโครงสร้าง Facts เป็น 3 ชั้นเรียบร้อย"],
      suggestedGlossary: cleanGlossary,
      sources,
      updatedDate: todayIso,
    };

    return NextResponse.json({ ok: true, result: response });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดระหว่างขัดเกลาและอัปเดต Facts",
      },
      { status: 500 }
    );
  }
}
