import test from "node:test";
import assert from "node:assert/strict";
import {
  STUDIO_SCHEMA_VERSION,
  buildBackupBundle,
  normalizeChannelConfig,
  normalizeProjects,
  parseBackupBundle,
} from "./studioSchema";
import type { ChannelConfig } from "./types";

const BASE_CONFIG: ChannelConfig = {
  channelName: "Game Voice Studio",
  channelHandle: "@gvs",
  defaultCreditOfficial: "Official",
  defaultCreditCreator: "Creator",
  voiceProfile: {
    thVoiceName: "Thai",
    thVoiceId: "",
    enVoiceName: "EN",
    enVoiceId: "",
    ttsModel: "gemini-3.8-flash-lite-tts",
    thVoice: "Kore",
    enVoice: "Zephyr",
    lockVoiceSettings: false,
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
    shortCutInterval: "2-4s",
    longCutInterval: "6-12s",
    captionStyleTh: "bold",
    captionStyleEn: "bold",
  },
};

test("normalizeChannelConfig deep-merges nested voiceProfile and drops legacy defaultModel", () => {
  const legacyRaw = {
    channelName: "Custom Channel",
    voiceProfile: {
      thVoice: "Puck",
      defaultModel: "eleven_multilingual_v2",
    },
  };

  const result = normalizeChannelConfig(legacyRaw, BASE_CONFIG);
  assert.equal(result.channelName, "Custom Channel");
  assert.equal(result.voiceProfile.thVoice, "Puck");
  assert.equal(result.voiceProfile.enVoice, "Zephyr");
  assert.equal(result.voiceProfile.shortSpeed, 1.08);
  assert.equal(
    "defaultModel" in (result.voiceProfile as unknown as Record<string, unknown>),
    false
  );
  assert.equal(result.cardboardSpecs.audioDuckDb, -18);
});

test("normalizeProjects migrates elevenLabsPreset to voicePreset and cleans title prefixes", () => {
  const rawProjects = [
    {
      slug: "demo-game",
      name: "Demo Game",
      subtitle: "Action",
      glossary: [{ source: "Parry", th_tts: "แพร์รี", en_tts: "parry" }],
      scripts: [
        {
          id: "s1",
          title: "[SHORT] 3 ทริคมือใหม่",
          lang: "th",
          format: "short",
          elevenLabsPreset: "legacy-preset-value",
          beats: [{ id: "b1", heading: "Hook", spoken: "สวัสดีครับ" }],
        },
      ],
    },
  ];

  const projects = normalizeProjects(rawProjects);
  assert.ok(projects);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].scripts[0].title, "3 ทริคมือใหม่");
  assert.equal(projects[0].scripts[0].voicePreset, "legacy-preset-value");
  assert.equal(
    "elevenLabsPreset" in (projects[0].scripts[0] as unknown as Record<string, unknown>),
    false
  );
});

test("parseBackupBundle migrates v1 bundles and rejects malformed payloads", () => {
  const bad = parseBackupBundle("not-an-object", BASE_CONFIG);
  assert.equal(bad.ok, false);

  const empty = parseBackupBundle({ version: 1 }, BASE_CONFIG);
  assert.equal(empty.ok, false);

  const v1 = parseBackupBundle(
    {
      version: 1,
      exportedAt: "2026-01-01T00:00:00.000Z",
      channelConfig: { voiceProfile: { thVoice: "Aoede" } },
      projects: [
        {
          slug: "g1",
          name: "Game 1",
          scripts: [
            {
              id: "sc1",
              title: "[LONG] Guide",
              format: "long",
              lang: "en",
              elevenLabsPreset: "old-preset",
              beats: [{ id: "b1", heading: "Intro", spoken: "Hi" }],
            },
          ],
        },
      ],
    },
    BASE_CONFIG
  );

  assert.equal(v1.ok, true);
  if (!v1.ok) return;
  assert.equal(v1.migratedFromLegacy, true);
  assert.equal(v1.bundle.version, STUDIO_SCHEMA_VERSION);
  assert.equal(v1.bundle.channelConfig.voiceProfile.thVoice, "Aoede");
  assert.equal(v1.bundle.channelConfig.voiceProfile.enVoice, "Zephyr");
  assert.equal(v1.bundle.projects[0].scripts[0].voicePreset, "old-preset");

  const v2 = buildBackupBundle(BASE_CONFIG, v1.bundle.projects);
  assert.equal(v2.version, STUDIO_SCHEMA_VERSION);
});
