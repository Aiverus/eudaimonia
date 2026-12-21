"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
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
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { AttributeRadarChart } from "@/components/growth-log/AttributeRadarChart";
import { XpCurveChart } from "@/components/growth-log/XpCurveChart";
import { ConsistencyHeatmap } from "@/components/growth-log/ConsistencyHeatmap";
import { useStaggerReveal } from "@/lib/motion/useStaggerReveal";

export default function InsightsPage() {
  return (
    <AppShell>
      <InsightsContent />
    </AppShell>
  );
}

function InsightsContent() {
  const { state } = useGame();
  const patternsRef = useRef<HTMLDivElement | null>(null);
  const [showDeepAnalytics, setShowDeepAnalytics] = useState(false);

  const patterns = useMemo(() => (state ? analyzeHabitPatterns(state) : null), [state]);
  const comparison = useMemo(() => (state ? computeThenVsNow(state) : null), [state]);
  const xpSeries = useMemo(() => (state ? buildXpHistorySeries(state, 14) : []), [state]);
  const heatmap = useMemo(() => (state ? buildConsistencyHeatmap(state, 56) : []), [state]);

  const revealKey = patterns
    ? patterns.insights.map((item) => item.id).join("|")
    : "loading";
  useStaggerReveal(patternsRef, revealKey);

  if (!state || !patterns || !comparison) return null;

  const recentLogs = [...state.dailyLogs]
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-amber-lantern/90">
          Habit Pattern Recognition
        </p>
        <h1 className="font-display mt-1 text-2xl font-semibold text-parchment sm:text-3xl">
          Insights &amp; Growth
        </h1>
        <p className="mt-1 text-xs text-ash">
          Patterns detected from your daily check-ins, streaks, and 5-year vision alignment.
        </p>
      </div>

      {/* 4 Clean Signal Numbers (Zero Overload) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">5-Year Alignment</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-amber-lantern">
            {patterns.visionAlignmentScore}%
          </div>
        </TavernCard>
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">Days on Path</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-parchment">
            {comparison.daysSinceStart}
          </div>
        </TavernCard>
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">Best Streak</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-verdant">
            {state.bestStreak}d
          </div>
        </TavernCard>
        <TavernCard variant="surface" className="p-4">
          <div className="text-[11px] text-ash">Total XP Earned</div>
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
                  <AlertTriangle className="h-3.5 w-3.5 text-[#ff9b87]" />
                ) : isPos ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-verdant" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-amber-lantern" />
                )}
                <span className={isWarn ? "text-[#ff9b87]" : "text-amber-lantern"}>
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
              <div className="eu-reveal-meta mt-3.5 flex items-start gap-2 rounded-xl bg-black/25 px-3.5 py-2.5 text-xs text-parchment/95">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-lantern" />
                <span>
                  <strong className="text-amber-lantern">Try tomorrow: </strong>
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
              Consistency Calendar
            </h2>
            <p className="text-xs text-ash">Tap any day to inspect your check-in</p>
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
            <span>Day 1 Commitment ({state.day1Snapshot.dayKey})</span>
          </div>
          <p className="mt-2.5 text-sm italic leading-relaxed text-parchment/85">
            &ldquo;{comparison.day1Oath}&rdquo;
          </p>
        </TavernCard>

        <TavernCard variant="surface" className="p-5">
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span>Latest Reflection</span>
            {comparison.latestReflection && (
              <span className="whitespace-nowrap">({comparison.latestReflection.dayKey})</span>
            )}
          </div>
          <p className="mt-2.5 text-sm italic leading-relaxed text-parchment/95">
            {comparison.latestReflection
              ? `"${comparison.latestReflection.winNote}"`
              : "Complete your first evening check-in on Today to see your growth unfold here."}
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
          <span className="inline-flex items-center gap-2">
            Deep Analytics (Then vs. Now Radar, XP Curve &amp; Reflection History)
          </span>
          {showDeepAnalytics ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {showDeepAnalytics && (
          <div className="space-y-6 border-t border-white/[0.07] p-5">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ash">
                  Day 1 vs. Today Attribute Radar
                </h3>
                <AttributeRadarChart
                  data={comparison.radarData}
                  showDay1Overlay
                  height={240}
                />
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ash">
                  14-Day XP Earned vs. Decay
                </h3>
                <XpCurveChart data={xpSeries} />
              </div>
            </div>

            {recentLogs.length > 0 && (
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ash">
                  Recent Evening Reflections
                </h3>
                <div className="space-y-2.5">
                  {recentLogs.map((log) => (
                    <div
                      key={log.dayKey}
                      className="rounded-xl border border-white/[0.07] bg-[#120f0d] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-ash">
                        <span className="font-mono-num text-parchment">{log.dayKey}</span>
                        <span className="capitalize">{log.status.replace("_", " ")}</span>
                      </div>
                      <p className="mt-1.5 text-parchment/90">
                        <strong className="text-verdant">Win:</strong> {log.winNote}
                      </p>
                      <p className="mt-0.5 text-ash">
                        <strong className="text-amber-lantern">Obstacle:</strong>{" "}
                        {log.obstacleNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <span className="inline-flex items-center gap-1 text-[11px] text-ash">
                Recovery steps completed: {comparison.punishmentsCleared} • Chapter milestones
                completed: {comparison.bossesDefeated}
                <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </div>
        )}
      </TavernCard>
    </div>
  );
}
