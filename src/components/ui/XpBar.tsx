"use client";

import React from "react";
import type { SkillStatus } from "@/lib/engine";
import { useLanguage } from "@/components/providers/PreferencesProvider";

interface XpBarProps {
  current: number;
  target: number;
  status?: SkillStatus;
  compact?: boolean;
  ariaLabel?: string;
}

export const XpBar = React.memo(function XpBar({
  current,
  target,
  status = "thriving",
  compact = false,
  ariaLabel = "XP progress",
}: XpBarProps) {
  const safeTarget = Math.max(1, target);
  const rawRatio = Number.isFinite(current) ? current / safeTarget : 0;
  const ratio = Math.max(0, Math.min(1, rawRatio));
  const percent = Math.round(ratio * 100);

  const variantClass =
    status === "decaying"
      ? "eu-progress-fill--crimson"
      : status === "rusty"
      ? "eu-progress-fill--rusty"
      : "";

  return (
    <div className="w-full">
      <div
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className={`eu-progress-track w-full ${compact ? "h-1.5" : "h-2.5"}`}
      >
        <div
          className={`eu-progress-fill ${variantClass}`.trim()}
          style={{ "--progress-ratio": ratio } as React.CSSProperties}
        />
      </div>
    </div>
  );
});

export const SkillStatusBadge = React.memo(function SkillStatusBadge({
  status,
}: {
  status: SkillStatus;
}) {
  const { dict } = useLanguage();

  if (status === "thriving") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-verdant/35 bg-verdant/10 px-2 py-0.5 text-[11px] font-medium text-verdant">
        <span className="h-1.5 w-1.5 rounded-full bg-verdant" />
        {dict.engine.skillStatus.thriving}
      </span>
    );
  }
  if (status === "steady") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[11px] font-medium text-parchment/85">
        {dict.engine.skillStatus.steady}
      </span>
    );
  }
  if (status === "rusty") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-lantern/45 bg-amber-lantern/12 px-2 py-0.5 text-[11px] font-medium text-amber-lantern">
        {dict.engine.skillStatus.rusty}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-crimson/45 bg-crimson/12 px-2 py-0.5 text-[11px] font-medium text-crimson">
      {dict.engine.skillStatus.decaying}
    </span>
  );
});
