"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TtsAudioEntry } from "@/components/TtsOutputPanel";
import type { GeminiTokenUsage } from "@/lib/tokenUsage";
import type { GeminiTtsModel, GeminiTtsVoice } from "@/lib/ttsTags";
import type { ChannelConfig, GameScript } from "@/lib/types";

interface UseTtsAudioOptions {
  ttsEnabled: boolean;
  currentScript: GameScript | null;
  voiceProfile: ChannelConfig["voiceProfile"];
  keepTtsTags: boolean;
}

export function useTtsAudio({
  ttsEnabled,
  currentScript,
  voiceProfile,
  keepTtsTags,
}: UseTtsAudioOptions) {
  const [ttsGeneratingKey, setTtsGeneratingKey] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [ttsAudioMap, setTtsAudioMap] = useState<Record<string, TtsAudioEntry>>(
    {}
  );
  const ttsAudioUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = ttsAudioUrlsRef.current;
    return () => {
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  const generateTts = useCallback(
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
            ? voiceProfile.enVoice ?? "Kore"
            : voiceProfile.thVoice ?? "Kore";
        const model: GeminiTtsModel =
          voiceProfile.ttsModel ?? "gemini-3.8-flash-lite-tts";
        const primaryStyle =
          currentScript.tone?.trim() ||
          voiceProfile.defaultStyle?.trim() ||
          undefined;

        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            lang: currentScript.lang,
            voice,
            model,
            style: primaryStyle,
            keepVocalTags: keepTtsTags,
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
    [ttsEnabled, currentScript, voiceProfile, keepTtsTags]
  );

  return {
    ttsGeneratingKey,
    ttsError,
    setTtsError,
    ttsAudioMap,
    generateTts,
  };
}
