"use client";

import React from "react";
import type { GeminiTokenUsage, TtsTokenEstimate } from "@/lib/tokenUsage";
import type { SubtitleExportResult } from "@/lib/ttsEngine";
import type { GeminiTtsModel, GeminiTtsVoice } from "@/lib/ttsTags";
import type {
  ChannelConfig,
  GameScript,
  TtsConversionResult,
} from "@/lib/types";
import TtsBeatsView from "./tts/TtsBeatsView";
import TtsFullScriptView from "./tts/TtsFullScriptView";
import TtsSubtitlesView from "./tts/TtsSubtitlesView";

export type OutputSubTab = "full" | "beats" | "subtitles";

export interface TtsAudioEntry {
  url: string;
  mimeType: string;
  voice: GeminiTtsVoice;
  model: GeminiTtsModel;
  usage?: GeminiTokenUsage;
}

interface TtsOutputPanelProps {
  script: GameScript;
  ttsResult: TtsConversionResult | null;
  subtitleResult: SubtitleExportResult | null;
  fullTtsEstimate: TtsTokenEstimate | null;
  guardrailCheck: { over: boolean; label: string } | null;
  channelConfig: ChannelConfig;
  onUpdateVoiceProfile: (
    patch: Partial<ChannelConfig["voiceProfile"]>
  ) => void;
  mobileVisible: boolean;
  showLibrary: boolean;
  outputTab: OutputSubTab;
  onChangeOutputTab: (tab: OutputSubTab) => void;
  ttsEnabled: boolean;
  onToggleTtsEnabled: () => void;
  showVoiceSelector: boolean;
  onToggleVoiceSelector: () => void;
  keepTtsTags: boolean;
  onChangeKeepTtsTags: (value: boolean) => void;
  showOutputDetails: boolean;
  onToggleOutputDetails: () => void;
  expandedOutputContent: Record<"full" | "subtitles", boolean>;
  onChangeExpandedOutputContent: React.Dispatch<
    React.SetStateAction<Record<"full" | "subtitles", boolean>>
  >;
  expandedOutputBeatIds: Record<string, boolean>;
  onChangeExpandedOutputBeatIds: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  ttsGeneratingKey: string | null;
  ttsError: string | null;
  ttsAudioMap: Record<string, TtsAudioEntry>;
  onGenerateTts: (text: string, key: string) => void;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
  onOpenSettings: () => void;
}

export default function TtsOutputPanel({
  script,
  ttsResult,
  subtitleResult,
  fullTtsEstimate,
  guardrailCheck,
  channelConfig,
  onUpdateVoiceProfile,
  mobileVisible,
  showLibrary,
  outputTab,
  onChangeOutputTab,
  ttsEnabled,
  onToggleTtsEnabled,
  showVoiceSelector,
  onToggleVoiceSelector,
  keepTtsTags,
  onChangeKeepTtsTags,
  showOutputDetails,
  onToggleOutputDetails,
  expandedOutputContent,
  onChangeExpandedOutputContent,
  expandedOutputBeatIds,
  onChangeExpandedOutputBeatIds,
  ttsGeneratingKey,
  ttsError,
  ttsAudioMap,
  onGenerateTts,
  copiedKey,
  onCopy,
  onOpenSettings,
}: TtsOutputPanelProps) {
  const isVoiceLocked = Boolean(channelConfig.voiceProfile.lockVoiceSettings);

  return (
    <aside
      className={`${
        mobileVisible ? "block" : "hidden"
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
                  <span className="text-[#4e5769]" aria-hidden="true">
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
                  <span className="text-[#4e5769]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-[#e4e8f0]">
                    {ttsResult.stats.formattedRange}
                  </span>
                </>
              )}
            </div>

            {(outputTab === "full" || outputTab === "beats") && (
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
                onClick={onToggleTtsEnabled}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[11px] font-medium text-[#c5ccda] transition hover:text-[#f2f4f8]"
              >
                <span
                  className={ttsEnabled ? "text-[#e2c275]" : "text-[#8d97ab]"}
                >
                  {ttsEnabled ? "สร้างเสียง AI" : "ปิดใช้โทเคน"}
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
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeOutputTab(t.id)}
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

          {outputTab === "full" && (
            <TtsFullScriptView
              script={script}
              ttsResult={ttsResult}
              fullTtsEstimate={fullTtsEstimate}
              guardrailCheck={guardrailCheck}
              channelConfig={channelConfig}
              isVoiceLocked={isVoiceLocked}
              onUpdateVoiceProfile={onUpdateVoiceProfile}
              ttsEnabled={ttsEnabled}
              showVoiceSelector={showVoiceSelector}
              onToggleVoiceSelector={onToggleVoiceSelector}
              keepTtsTags={keepTtsTags}
              onChangeKeepTtsTags={onChangeKeepTtsTags}
              showOutputDetails={showOutputDetails}
              onToggleOutputDetails={onToggleOutputDetails}
              expanded={expandedOutputContent.full}
              onSetExpanded={(value) =>
                onChangeExpandedOutputContent((prev) => ({
                  ...prev,
                  full: value,
                }))
              }
              onToggleExpanded={() =>
                onChangeExpandedOutputContent((prev) => ({
                  ...prev,
                  full: !prev.full,
                }))
              }
              ttsGeneratingKey={ttsGeneratingKey}
              ttsError={ttsError}
              fullAudio={ttsAudioMap[`${script.id}:full`]}
              onGenerateTts={onGenerateTts}
              copiedKey={copiedKey}
              onCopy={onCopy}
              onOpenSettings={onOpenSettings}
            />
          )}

          {outputTab === "beats" && (
            <TtsBeatsView
              script={script}
              ttsResult={ttsResult}
              isVoiceLocked={isVoiceLocked}
              ttsEnabled={ttsEnabled}
              keepTtsTags={keepTtsTags}
              onChangeKeepTtsTags={onChangeKeepTtsTags}
              expandedOutputBeatIds={expandedOutputBeatIds}
              onChangeExpandedOutputBeatIds={onChangeExpandedOutputBeatIds}
              ttsGeneratingKey={ttsGeneratingKey}
              ttsError={ttsError}
              ttsAudioMap={ttsAudioMap}
              onGenerateTts={onGenerateTts}
              copiedKey={copiedKey}
              onCopy={onCopy}
            />
          )}

          {outputTab === "subtitles" && subtitleResult && (
            <TtsSubtitlesView
              script={script}
              subtitleResult={subtitleResult}
              expanded={expandedOutputContent.subtitles}
              onSetExpanded={(value) =>
                onChangeExpandedOutputContent((prev) => ({
                  ...prev,
                  subtitles: value,
                }))
              }
              onToggleExpanded={() =>
                onChangeExpandedOutputContent((prev) => ({
                  ...prev,
                  subtitles: !prev.subtitles,
                }))
              }
              copiedKey={copiedKey}
              onCopy={onCopy}
            />
          )}
        </div>
      )}
    </aside>
  );
}
