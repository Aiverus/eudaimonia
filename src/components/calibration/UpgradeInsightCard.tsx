"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { getContextualUpgradeInsight } from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { TavernCard } from "@/components/ui/TavernCard";

interface UpgradeInsightCardProps {
  context: "campfire" | "calibration";
}

export function UpgradeInsightCard({ context }: UpgradeInsightCardProps) {
  const { state, setPlanTier } = useGame();
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const insight = useMemo(
    () => (state ? getContextualUpgradeInsight(state, lang) : null),
    [state, lang]
  );

  if (!state || !insight || !insight.eligible) return null;

  function scrollToDeepCalibration() {
    document
      .getElementById("deep-calibration")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleUnlockAndScroll() {
    setPlanTier("pro");
    window.requestAnimationFrame(() => {
      scrollToDeepCalibration();
    });
  }

  return (
    <TavernCard variant="amber" className="p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-lantern/15 text-amber-lantern">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-lantern">
                {isVi
                  ? `Góc nhìn sau ${insight.loggedDays} ngày ghi nhận`
                  : `Day ${insight.loggedDays}+ Pattern Insight`}
              </span>
              <span className="rounded-full border border-amber-lantern/30 bg-tavern-surface px-2 py-0.5 text-[10px] font-medium text-gold">
                Pro
              </span>
            </div>
            <p className="text-sm font-medium text-parchment">
              {insight.headline}
            </p>
            <p className="text-xs leading-relaxed text-ash">{insight.detail}</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {context === "campfire" ? (
            <Link
              href="/calibration"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-lantern/45 bg-amber-lantern/15 px-3.5 py-2 text-xs font-semibold text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-tavern-surface"
            >
              {isVi
                ? "Khám phá Hiệu chuẩn sâu (Pro)"
                : "Explore Deep Calibration (Pro)"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={scrollToDeepCalibration}
                className="inline-flex items-center gap-1.5 rounded-xl border border-tavern-border bg-tavern-surface px-3 py-2 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
              >
                {isVi ? "Xem chi tiết" : "View Details"}
              </button>
              <button
                type="button"
                onClick={handleUnlockAndScroll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-3.5 py-2 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90"
              >
                {isVi ? "Mở khóa bản xem trước Pro" : "Unlock Pro Preview"}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </TavernCard>
  );
}
