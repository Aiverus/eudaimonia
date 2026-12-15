"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Crown,
  Flame,
  History,
  Quote,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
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

type HistoryFilter = "all" | "proofs" | "discipline" | "campfire";

export default function GrowthLogPage() {
  return (
    <AppShell>
      <GrowthLogContent />
    </AppShell>
  );
}

function GrowthLogContent() {
  const { state } = useGame();
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const comparison = useMemo(() => (state ? computeThenVsNow(state) : null), [state]);
  const xpSeries = useMemo(() => (state ? buildXpHistorySeries(state, 14) : []), [state]);
  const heatmap = useMemo(() => (state ? buildConsistencyHeatmap(state, 56) : []), [state]);

  if (!state || !comparison) return null;

  const completedProofs = state.quests
    .filter((q) => q.status === "completed" && q.proofText)
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));

  const sortedEvents = [...state.events].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp)
  );

  const filteredEvents = sortedEvents.filter((evt) => {
    if (filter === "all") return true;
    if (filter === "discipline") {
      return (
        evt.type === "decay" ||
        evt.type === "de_level" ||
        evt.type === "punishment_issued" ||
        evt.type === "punishment_cleared" ||
        evt.type === "inn_rest_earned" ||
        evt.type === "inn_rest_used"
      );
    }
    if (filter === "proofs") {
      return evt.type === "boss_defeated" || evt.type === "level_up" || evt.type === "chapter_unlocked";
    }
    return false;
  });

  const sortedLogs = [...state.dailyLogs].sort((a, b) =>
    b.dayKey.localeCompare(a.dayKey)
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-amber-lantern">
          Evidence of Transformation • Day {comparison.daysSinceStart}
        </p>
        <h1 className="font-display mt-1 text-2xl text-parchment sm:text-3xl">
          The Growth Log
        </h1>
        <p className="mt-1 text-xs text-ash">
          Compare who you were on Day 1 ({state.day1Snapshot.dayKey}) against who you are becoming
          today.
        </p>
      </div>

      {/* Section 1: Then vs. Now Snapshot */}
      <TavernCard variant="scroll" rivets scrollTrim className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono-num text-[11px] uppercase tracking-widest text-gold">
              Then vs. Now Snapshot
            </p>
            <h2 className="font-display text-xl text-parchment">
              Day 1 Baseline vs. Today
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-ash">
              <span className="h-2.5 w-2.5 rounded-full border border-dashed border-ash bg-ash/20" />
              Day 1 ({state.day1Snapshot.dayKey})
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-lantern">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-lantern" />
              Today ({state.currentDayKey})
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          {/* Overlaid Radar Chart */}
          <div className="rounded-xl border border-gold/20 bg-[#15110d]/85 p-4">
            <AttributeRadarChart
              data={comparison.radarData}
              showDay1Overlay
              height={290}
            />
            <div className="mt-2 grid grid-cols-5 gap-1.5 text-center">
              {comparison.radarData.map((row) => (
                <div
                  key={row.key}
                  className="rounded-lg border border-gold/15 bg-[#1c1611] px-1.5 py-1.5"
                >
                  <div className="text-[10px] text-ash">{row.attribute.slice(0, 3).toUpperCase()}</div>
                  <div className="font-mono-num text-xs font-semibold text-parchment">
                    {row.now}
                  </div>
                  <div
                    className={`font-mono-num text-[10px] ${
                      row.delta > 0
                        ? "text-verdant"
                        : row.delta < 0
                        ? "text-[#ff937d]"
                        : "text-ash"
                    }`}
                  >
                    {row.delta >= 0 ? `+${row.delta}` : row.delta}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Key Counters + Oath vs Latest Reflection */}
          <div className="flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-gold/20 bg-[#17120e] p-3.5">
                <div className="text-[11px] text-ash">Days on Path</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-parchment">
                  {comparison.daysSinceStart}
                </div>
              </div>
              <div className="rounded-xl border border-gold/20 bg-[#17120e] p-3.5">
                <div className="text-[11px] text-ash">Total XP Forged</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-amber-lantern">
                  {comparison.totalXpEarned}
                </div>
              </div>
              <div className="rounded-xl border border-gold/20 bg-[#17120e] p-3.5">
                <div className="text-[11px] text-ash">XP Decayed</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-[#ff937d]">
                  -{comparison.totalXpDecayed}
                </div>
              </div>
              <div className="rounded-xl border border-gold/20 bg-[#17120e] p-3.5">
                <div className="text-[11px] text-ash">Best Streak</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-verdant">
                  {state.bestStreak}d
                </div>
              </div>
              <div className="rounded-xl border border-gold/20 bg-[#17120e] p-3.5">
                <div className="text-[11px] text-ash">Bosses Defeated</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-gold">
                  {comparison.bossesDefeated}
                </div>
              </div>
              <div className="rounded-xl border border-gold/20 bg-[#17120e] p-3.5">
                <div className="text-[11px] text-ash">Trials Survived</div>
                <div className="font-mono-num mt-1 text-xl font-semibold text-parchment">
                  {comparison.punishmentsCleared}
                </div>
              </div>
            </div>

            {/* Day 1 Oath vs Latest Campfire Reflection */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-gold/20 bg-[#16120e] p-4">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-ash">
                  <Quote className="h-3 w-3 text-gold" />
                  Day 1 Oath ({state.day1Snapshot.dayKey})
                </div>
                <p className="mt-2 text-xs italic leading-relaxed text-parchment/85">
                  &ldquo;{comparison.day1Oath}&rdquo;
                </p>
              </div>

              <div className="rounded-xl border border-amber-lantern/30 bg-[#1c1610] p-4">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-semibold uppercase tracking-widest text-amber-lantern">
                  <Flame className="h-3 w-3 shrink-0" />
                  <span>Latest Campfire</span>
                  {comparison.latestReflection && (
                    <span className="whitespace-nowrap">
                      ({comparison.latestReflection.dayKey})
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs italic leading-relaxed text-parchment/95">
                  {comparison.latestReflection
                    ? `"${comparison.latestReflection.winNote}"`
                    : "Complete your first Evening Campfire ritual to archive your reflection here."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Skill Level Deltas Strip */}
        <div className="scroll-divider my-5" />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {comparison.skillDeltas.map((sk) => (
            <div
              key={sk.id}
              className="rounded-xl border border-gold/20 bg-[#17120e] px-3.5 py-3"
            >
              <div className="truncate text-xs font-semibold text-parchment">{sk.name}</div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono-num text-xs text-ash">
                  Lv.{sk.day1Level} →{" "}
                  <strong className="text-amber-lantern">Lv.{sk.currentLevel}</strong>
                </span>
                {sk.levelDelta > 0 && (
                  <span className="font-mono-num inline-flex items-center text-[11px] font-semibold text-verdant">
                    <ArrowUpRight className="h-3 w-3" />+{sk.levelDelta}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </TavernCard>

      {/* Section 2: Progress Charts & Consistency Heatmap */}
      <div className="grid gap-6 lg:grid-cols-2">
        <TavernCard variant="wood" className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base text-parchment">
                Consistency Heatmap (56 Days)
              </h2>
              <p className="text-xs text-ash">Click any square to inspect that day&apos;s log</p>
            </div>
            <Flame className="h-4 w-4 text-ember" />
          </div>
          <ConsistencyHeatmap cells={heatmap} />
        </TavernCard>

        <TavernCard variant="wood" className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base text-parchment">
                XP Earned vs. Decay Curve (14 Days)
              </h2>
              <p className="text-xs text-ash">Daily momentum against skill neglect penalties</p>
            </div>
            <TrendingUp className="h-4 w-4 text-amber-lantern" />
          </div>
          <XpCurveChart data={xpSeries} />
        </TavernCard>
      </div>

      {/* Section 3: Transparent Ledger (Proofs, Campfire Logs & Decay History) */}
      <TavernCard variant="scroll" className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-gold" />
            <h2 className="font-display text-lg text-parchment">
              Chronicle Ledger &amp; Proof Archive
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All Events" },
                { id: "campfire", label: "Campfire Logs" },
                { id: "proofs", label: "Proofs & Bosses" },
                { id: "discipline", label: "Decay & Trials" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                  filter === tab.id
                    ? "border-amber-lantern bg-amber-lantern/15 text-amber-lantern"
                    : "border-gold/20 bg-[#17120e] text-ash hover:text-parchment"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="scroll-divider my-4" />

        {filter === "campfire" ? (
          <div className="space-y-3">
            {sortedLogs.length === 0 ? (
              <p className="text-xs text-ash">
                No Evening Campfire entries yet. Complete your first ritual tonight!
              </p>
            ) : (
              sortedLogs.map((log) => (
                <div
                  key={log.dayKey}
                  className="rounded-xl border border-gold/20 bg-[#16120e] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num font-semibold text-parchment">
                      {log.dayKey}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-amber-lantern">
                        Discipline {log.disciplineRating}/5
                      </span>
                      <span className="rounded bg-white/5 px-2 py-0.5 uppercase text-[10px] text-gold">
                        {log.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-parchment/90">
                    <strong className="text-verdant">Win:</strong> {log.winNote}
                  </p>
                  <p className="mt-1 text-ash">
                    <strong className="text-gold">Obstacle:</strong> {log.obstacleNote}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filter === "proofs" && completedProofs.length > 0 && (
              <div className="mb-4 space-y-2.5">
                {completedProofs.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-gold/25 bg-[#18130f] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-parchment">
                        {q.type === "boss" && <Crown className="h-3.5 w-3.5 text-amber-lantern" />}
                        {q.title}
                      </span>
                      <span className="font-mono-num text-amber-lantern">+{q.xpReward} XP</span>
                    </div>
                    <p className="mt-1.5 italic text-parchment/85">&ldquo;{q.proofText}&rdquo;</p>
                    {q.proofUrl && (
                      <a
                        href={q.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-[11px] text-amber-lantern underline"
                      >
                        View Deliverable Link
                      </a>
                    )}
                    {q.proofImageDataUrl && (
                      <img
                        src={q.proofImageDataUrl}
                        alt={q.title}
                        className="mt-2 max-h-40 rounded-lg border border-gold/25 object-cover"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {filteredEvents.length === 0 ? (
              <p className="text-xs text-ash">No ledger events recorded under this filter yet.</p>
            ) : (
              filteredEvents.slice(0, 25).map((evt) => {
                const isNeg =
                  evt.type === "decay" ||
                  evt.type === "de_level" ||
                  evt.type === "punishment_issued";
                return (
                  <div
                    key={evt.id}
                    className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
                      isNeg
                        ? "border-crimson/35 bg-crimson/[0.08]"
                        : "border-gold/15 bg-[#16120e]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {isNeg ? (
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff937d]" />
                      ) : (
                        <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-lantern" />
                      )}
                      <div>
                        <div className="font-semibold text-parchment">{evt.title}</div>
                        <p className="text-[11px] text-ash">{evt.detail}</p>
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-[11px] text-ash">
                      {evt.dayKey}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </TavernCard>
    </div>
  );
}
