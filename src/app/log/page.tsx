"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  LayoutGrid,
  Lightbulb,
  Quote,
  Sparkles,
} from "lucide-react";
import {
  analyzeHabitPatterns,
  buildConsistencyHeatmap,
  buildXpHistorySeries,
  computeThenVsNow,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { AttributeRadarChart } from "@/components/growth-log/AttributeRadarChart";
import { XpCurveChart } from "@/components/growth-log/XpCurveChart";
import { ConsistencyHeatmap } from "@/components/growth-log/ConsistencyHeatmap";
import {
  ChronicleView,
  getShippedProofQuests,
} from "@/components/growth-log/ChronicleView";
import { useStaggerReveal } from "@/lib/motion/useStaggerReveal";

type LogTab = "overview" | "chronicle";

function readTabFromLocation(): LogTab {
  if (typeof window === "undefined") return "overview";
  const params = new URLSearchParams(window.location.search);
  if (
    params.get("tab") === "chronicle" ||
    window.location.hash.toLowerCase() === "#chronicle"
  ) {
    return "chronicle";
  }
  return "overview";
}

export default function InsightsPage() {
  return (
    <AppShell>
      <InsightsContent />
    </AppShell>
  );
}

function InsightsContent() {
  const { state } = useGame();
  const { lang, dict, interpolate } = useLanguage();
  const patternsRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<LogTab>("overview");
  const [showDeepAnalytics, setShowDeepAnalytics] = useState(false);

  useEffect(() => {
    setActiveTab(readTabFromLocation());
    const syncFromUrl = () => {
      setActiveTab(readTabFromLocation());
    };
    window.addEventListener("hashchange", syncFromUrl);
    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("hashchange", syncFromUrl);
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, []);

  const handleTabChange = useCallback((next: LogTab) => {
    setActiveTab(next);
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (next === "chronicle") {
        url.searchParams.set("tab", "chronicle");
      } else {
        url.searchParams.delete("tab");
        if (url.hash.toLowerCase() === "#chronicle") {
          url.hash = "";
        }
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore history errors in restricted environments
    }
  }, []);

  const shippedProofCount = useMemo(
    () => (state ? getShippedProofQuests(state.quests).length : 0),
    [state]
  );

  const patterns = useMemo(
    () => (state ? analyzeHabitPatterns(state, lang) : null),
    [state, lang]
  );
  const comparison = useMemo(() => (state ? computeThenVsNow(state) : null), [state]);
  const localizedRadarData = useMemo(
    () =>
      comparison
        ? comparison.radarData.map((item) => ({
            ...item,
            attribute: dict.engine.attributes[item.key].label,
          }))
        : [],
    [comparison, dict]
  );
  const xpSeries = useMemo(() => (state ? buildXpHistorySeries(state, 14) : []), [state]);
  const heatmap = useMemo(() => (state ? buildConsistencyHeatmap(state, 56) : []), [state]);

  const revealKey =
    activeTab === "overview" && patterns
      ? patterns.insights.map((item) => item.id).join("|")
      : `tab:${activeTab}`;
  useStaggerReveal(patternsRef, revealKey);

  if (!state || !patterns || !comparison) return null;

  const recentLogs = [...state.dailyLogs]
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey))
    .slice(0, 8);

  const tabLabels =
    lang === "vi"
      ? { overview: "Tổng quan", chronicle: "Nhật ký thành quả" }
      : { overview: "Overview", chronicle: "Chronicle" };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-amber-lantern/90">
          {dict.log.eyebrow}
        </p>
        <h1 className="font-display mt-1 text-2xl font-semibold text-parchment sm:text-3xl">
          {dict.log.title}
        </h1>
        <p className="mt-1 text-xs text-ash">{dict.log.subtitle}</p>
      </div>

      {/* Calm Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label={lang === "vi" ? "Chế độ xem Nhật ký" : "Insights views"}
        className="inline-flex w-full rounded-2xl border border-tavern-border bg-tavern-surface p-1 sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "overview"}
          onClick={() => handleTabChange("overview")}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors sm:flex-initial ${
            activeTab === "overview"
              ? "border border-amber-lantern/35 bg-tavern-walnut text-parchment shadow-xs"
              : "border border-transparent text-ash hover:text-parchment"
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>{tabLabels.overview}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "chronicle"}
          onClick={() => handleTabChange("chronicle")}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors sm:flex-initial ${
            activeTab === "chronicle"
              ? "border border-amber-lantern/35 bg-tavern-walnut text-parchment shadow-xs"
              : "border border-transparent text-ash hover:text-parchment"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>{tabLabels.chronicle}</span>
          <span
            className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
              activeTab === "chronicle"
                ? "bg-amber-lantern/20 text-amber-lantern"
                : "bg-tavern-bg text-ash"
            }`}
          >
            {shippedProofCount}
          </span>
        </button>
      </div>

      {activeTab === "chronicle" ? (
        <ChronicleView
          quests={state.quests}
          skills={state.skills}
          currentDayKey={state.currentDayKey}
        />
      ) : (
        <div className="space-y-6">

      {/* 4 Clean Signal Numbers (Zero Overload) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">{dict.log.statAlignment}</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-amber-lantern">
            {patterns.visionAlignmentScore}%
          </div>
        </TavernCard>
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">{dict.log.statDaysOnPath}</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-parchment">
            {comparison.daysSinceStart}
          </div>
        </TavernCard>
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">{dict.log.statBestStreak}</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-verdant">
            {interpolate(dict.common.daysShort, { count: state.bestStreak })}
          </div>
        </TavernCard>
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">{dict.log.statTotalXp}</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-parchment">
            {comparison.totalXpEarned}
          </div>
        </TavernCard>
      </div>

      {/* HERO SECTION: 3 Habit Pattern Recognition Cards */}
      <div ref={patternsRef} className="space-y-3">
        {patterns.insights.map((insight, idx) => {
          const isWarn = insight.tone === "warning";
          const isPos = insight.tone === "positive";
          return (
            <TavernCard
              key={insight.id}
              variant={isWarn ? "crimson" : isPos ? "amber" : "elevated"}
              data-eu-reveal
              className="eu-reveal-card p-5"
              style={{ "--i": idx } as React.CSSProperties}
            >
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider">
                {isWarn ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-crimson" />
                ) : isPos ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-verdant" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-amber-lantern" />
                )}
                <span className={isWarn ? "text-crimson" : "text-amber-lantern"}>
                  {insight.label}
                </span>
              </div>

              <h2 className="font-display mt-1.5 text-base font-semibold text-parchment sm:text-lg">
                {insight.headline}
              </h2>
              <p className="eu-reveal-meta mt-1 text-xs leading-relaxed text-ash">
                {insight.evidence}
              </p>

              {/* Actionable 1-Line Adjustment */}
              <div className="eu-reveal-meta mt-3.5 flex items-start gap-2 rounded-xl border border-tavern-border/60 bg-tavern-walnut/70 px-3.5 py-2.5 text-xs text-parchment/95">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-lantern" />
                <span>
                  <strong className="text-amber-lantern">{dict.log.tryTomorrow}</strong>
                  {insight.adjustment}
                </span>
              </div>
            </TavernCard>
          );
        })}
      </div>

      {/* Visible Progress: Consistency Heatmap */}
      <TavernCard variant="elevated" className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-parchment">
              {dict.log.calendarTitle}
            </h2>
            <p className="text-xs text-ash">{dict.log.calendarSubtitle}</p>
          </div>
          <Flame className="h-4 w-4 text-amber-lantern" />
        </div>
        <ConsistencyHeatmap cells={heatmap} />
      </TavernCard>

      {/* Then vs. Now Reflection Contrast */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <TavernCard variant="surface" className="p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ash">
            <Quote className="h-3.5 w-3.5" />
            <span>
              {interpolate(dict.log.day1Commitment, {
                dayKey: state.day1Snapshot.dayKey,
              })}
            </span>
          </div>
          <p className="mt-2.5 text-sm italic leading-relaxed text-parchment/85">
            &ldquo;{comparison.day1Oath}&rdquo;
          </p>
        </TavernCard>

        <TavernCard variant="surface" className="p-5">
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span>{dict.log.latestReflection}</span>
            {comparison.latestReflection && (
              <span className="whitespace-nowrap">({comparison.latestReflection.dayKey})</span>
            )}
          </div>
          <p className="mt-2.5 text-sm italic leading-relaxed text-parchment/95">
            {comparison.latestReflection
              ? `"${comparison.latestReflection.winNote}"`
              : dict.log.noReflectionYet}
          </p>
        </TavernCard>
      </div>

      {/* PROGRESSIVE DISCLOSURE: Deep Charts & Proof Archive */}
      <TavernCard variant="surface">
        <button
          type="button"
          aria-expanded={showDeepAnalytics}
          onClick={() => setShowDeepAnalytics((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-4 text-left text-xs font-medium text-ash transition-colors hover:text-parchment"
        >
          <span className="inline-flex items-center gap-2">{dict.log.deepAnalyticsToggle}</span>
          {showDeepAnalytics ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {showDeepAnalytics && (
          <div className="space-y-6 border-t border-tavern-border p-5">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ash">
                  {dict.log.radarTitle}
                </h3>
                <AttributeRadarChart
                  data={localizedRadarData}
                  showDay1Overlay
                  height={240}
                />
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ash">
                  {dict.log.xpCurveTitle}
                </h3>
                <XpCurveChart data={xpSeries} />
              </div>
            </div>

            {recentLogs.length > 0 && (
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ash">
                  {dict.log.recentReflectionsTitle}
                </h3>
                <div className="space-y-2.5">
                  {recentLogs.map((log) => (
                    <div
                      key={log.dayKey}
                      className="rounded-xl border border-tavern-border bg-tavern-bg p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-ash">
                        <span className="font-mono-num text-parchment">{log.dayKey}</span>
                        <span>{dict.log.logStatus[log.status]}</span>
                      </div>
                      <p className="mt-1.5 text-parchment/90">
                        <strong className="text-verdant">{dict.log.winPrefix}</strong>{" "}
                        {log.winNote}
                      </p>
                      <p className="mt-0.5 text-ash">
                        <strong className="text-amber-lantern">{dict.log.obstaclePrefix}</strong>{" "}
                        {log.obstacleNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <span className="inline-flex items-center gap-1 text-[11px] text-ash">
                {interpolate(dict.log.footerStats, {
                  recoveries: comparison.punishmentsCleared,
                  milestones: comparison.bossesDefeated,
                })}
                <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </div>
        )}
      </TavernCard>
        </div>
      )}
    </div>
  );
}
