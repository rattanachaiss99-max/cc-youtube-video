"use client";

import React from "react";

export type StatTone =
  | "default"
  | "accent"
  | "muted"
  | "sky"
  | "emerald"
  | "violet";

export interface CompactStatItem {
  key: string;
  value: string;
  label?: string;
  icon?: React.ReactNode;
  tone?: StatTone;
  title?: string;
  ariaLabel?: string;
}

interface CompactStatsRowProps {
  items: CompactStatItem[];
  size?: "sm" | "xs";
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

const VALUE_TONE_CLASS: Record<StatTone, string> = {
  default: "font-semibold text-[#f2f4f8]",
  accent: "font-semibold text-[#e2c275]",
  muted: "font-normal text-[#8d97ab]",
  sky: "font-semibold text-sky-300",
  emerald: "font-semibold text-emerald-300",
  violet: "font-semibold text-violet-300",
};

export default function CompactStatsRow({
  items,
  size = "xs",
  leading,
  trailing,
  className = "",
  ariaLabel,
}: CompactStatsRowProps) {
  if (items.length === 0 && !leading && !trailing) return null;

  const isSmall = size === "sm";
  const labelClass = isSmall
    ? "text-xs font-normal text-[#8d97ab]"
    : "text-[11px] font-normal text-[#7d879b]";

  return (
    <div
      aria-label={ariaLabel}
      className={`flex items-center justify-between gap-2 tabular-nums ${
        isSmall ? "text-sm" : "text-[11px]"
      } ${className}`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 sm:gap-x-2">
        {leading && (
          <span className="inline-flex shrink-0 items-center">{leading}</span>
        )}
        {items.map((item, idx) => (
          <React.Fragment key={item.key}>
            {(idx > 0 || leading) && (
              <span
                className="hidden text-[#4e5769] sm:inline"
                aria-hidden="true"
              >
                ·
              </span>
            )}
            <span
              title={item.title}
              aria-label={item.ariaLabel}
              className={`inline-flex items-center gap-1 whitespace-nowrap ${VALUE_TONE_CLASS[item.tone ?? "default"]}`}
            >
              {item.icon && (
                <span className="inline-flex shrink-0 opacity-85" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span>{item.value}</span>
              {item.label && <span className={labelClass}>{item.label}</span>}
            </span>
          </React.Fragment>
        ))}
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}
