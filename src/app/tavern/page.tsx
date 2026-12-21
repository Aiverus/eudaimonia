"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Flame,
  Gauge,
  Lock,
  Moon,
  Plus,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  addDaysToDayKey,
  DAYS_PER_INN_REST_TOKEN,
  evaluateTimeBudget,
  getBossCriteriaStatus,
  getLocalDateKey,
  getSkillStatus,
  getWeeklyPrerequisiteStatus,
  getWeeklyRecalibrationSuggestions,
  TIER_LABELS,
  type CapacityMode,
  type JudgmentSummary,
  type MilestoneTier,
  type Quest,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { ProofModal } from "@/components/quests/ProofModal";
import { QuestFocusTimer } from "@/components/quests/QuestFocusTimer";
import { useStaggerReveal } from "@/lib/motion/useStaggerReveal";
import { captureFlipRect, playFlipFromRect } from "@/lib/motion/flip";

const CAPACITY_MODES: Array<{ mode: CapacityMode; label: string; factor: string }> = [
  { mode: "light", label: "Light", factor: "0.7×" },
  { mode: "standard", label: "Standard", factor: "1×" },
  { mode: "deep", label: "Deep", factor: "1.25×" },
];

const MidnightCountdown = React.memo(function MidnightCountdown({
  className = "text-xs text-parchment",
}: {
  className?: string;
}) {
  const [label, setLabel] = useState("--:--:--");
  useEffect(() => {
    function tick() {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const s = String(diffSec % 60).padStart(2, "0");
      setLabel(`${h}:${m}:${s}`);
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className={`eu-timer-readout eu-timer-readout--hms text-center ${className}`}>
      {label}
    </span>
  );
});

export default function TodayPage() {
  return (
    <AppShell>
      <TodayContent />
    </AppShell>
  );
}

function TodayContent() {
  const {
    state,
    swearOath,
    submitQuestProof,
    rerollQuest,
    changeCapacityMode,
    createSideQuest,
    activateInnRest,
    settleEveningCampfire,
  } = useGame();

  const [activeProofQuest, setActiveProofQuest] = useState<Quest | null>(null);
  const handleTimerComplete = useCallback((quest: Quest) => {
    setActiveProofQuest(quest);
  }, []);

  // Track ONLY the active running quest ID (never the 1s countdown tick)
  const [activeTimerQuestId, setActiveTimerQuestId] = useState<string | null>(null);
  const activeTimerQuestIdRef = useRef<string | null>(null);
  activeTimerQuestIdRef.current = activeTimerQuestId;

  const dailyListRef = useRef<HTMLDivElement | null>(null);
  const questCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pendingFlipRectsRef = useRef<Map<string, DOMRect> | null>(null);

  const handleBeforeTimerStatusChange = useCallback(
    (questId: string, nextActive: boolean, sourceCardEl: HTMLElement | null) => {
      const currentActive = activeTimerQuestIdRef.current;
      const willChange = nextActive
        ? currentActive !== questId
        : currentActive === questId;

      if (!willChange) {
        pendingFlipRectsRef.current = null;
        return;
      }

      const rects = new Map<string, DOMRect>();
      for (const [id, el] of questCardRefs.current.entries()) {
        const rect = captureFlipRect(el);
        if (rect) rects.set(id, rect);
      }
      if (sourceCardEl && !rects.has(questId)) {
        const rect = captureFlipRect(sourceCardEl);
        if (rect) rects.set(questId, rect);
      }
      pendingFlipRectsRef.current = rects.size > 0 ? rects : null;
    },
    []
  );

  const handleActiveQuestChange = useCallback((questId: string, isRunning: boolean) => {
    setActiveTimerQuestId((prev) => {
      if (isRunning) return prev === questId ? prev : questId;
      return prev === questId ? null : prev;
    });
  }, []);

  useLayoutEffect(() => {
    const pending = pendingFlipRectsRef.current;
    pendingFlipRectsRef.current = null;
    if (!pending) return;

    for (const [questId, firstRect] of pending.entries()) {
      const targetEl = questCardRefs.current.get(questId) ?? null;
      if (targetEl) {
        playFlipFromRect(targetEl, firstRect, { duration: 420 });
      }
    }
  }, [activeTimerQuestId]);

  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Progressive disclosure states (calm by default!)
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showMilestonesDrawer, setShowMilestonesDrawer] = useState(false);
  const [showSideDrawer, setShowSideDrawer] = useState(false);
  const [showInnModal, setShowInnModal] = useState(false);
  const [dismissedRecalibration, setDismissedRecalibration] = useState(false);

  // Inline Evening Check-In state
  const [winNote, setWinNote] = useState("");
  const [obstacleNote, setObstacleNote] = useState("");
  const [disciplineRating, setDisciplineRating] = useState(4);
  const [settling, setSettling] = useState(false);
  const [verdictNote, setVerdictNote] = useState<string | null>(null);
  const [verdictSummary, setVerdictSummary] = useState<JudgmentSummary | null>(null);

  // Side quest form
  const [sideTitle, setSideTitle] = useState("");
  const [sideSkillId, setSideSkillId] = useState("");
  const [sideDiff, setSideDiff] = useState<"easy" | "medium" | "hard">("medium");

  const todayKey = getLocalDateKey();

  const skillMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof state>["skills"][number]>();
    state?.skills.forEach((s) => map.set(s.id, s));
    return map;
  }, [state]);

  const timeBudget = useMemo(
    () => (state ? evaluateTimeBudget(state, todayKey) : null),
    [state, todayKey]
  );

  const recalibrationSuggestions = useMemo(
    () => (state ? getWeeklyRecalibrationSuggestions(state) : []),
    [state]
  );

  const dailyRevealKey = useMemo(() => {
    if (!state) return "";
    const ids = state.quests
      .filter((q) => q.type === "daily" && q.dueDate === todayKey)
      .map((q) => q.id)
      .join(",");
    return `${todayKey}:${ids}`;
  }, [state, todayKey]);

  useStaggerReveal(dailyListRef, dailyRevealKey);

  if (!state || !timeBudget) return null;

  const isDayClosed = state.closedDayKey === todayKey;
  const todaysLog = state.dailyLogs.find((l) => l.dayKey === todayKey);
  const isOathSworn = state.oathSwornDayKey === todayKey;
  const isInnRestToday = state.innRestScheduledForDayKey === todayKey;
  const hasScheduledRest = Boolean(
    state.innRestScheduledForDayKey && state.innRestScheduledForDayKey >= todayKey
  );
  const activeChapter = state.chapters.find((c) => c.index === state.activeChapterIndex);

  const activePunishment = state.activePunishmentQuestId
    ? state.quests.find((q) => q.id === state.activePunishmentQuestId && q.status !== "completed")
    : undefined;

  // Strictly bind to real-time local todayKey — never expose tomorrow's quests early
  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === todayKey
  );
  const completedCount = todaysDailies.filter((q) => q.status === "completed").length;
  const missedCount = todaysDailies.length - completedCount;
  const progressRatio =
    todaysDailies.length > 0 ? completedCount / todaysDailies.length : 0;

  const sideQuests = state.quests.filter(
    (q) => q.type === "side" && q.dueDate === todayKey
  );
  const weeklyQuests = state.quests.filter(
    (q) =>
      q.type === "weekly" &&
      q.chapterIndex <= state.activeChapterIndex &&
      q.status !== "missed" &&
      q.dueDate >= todayKey
  );
  const activeBosses = state.quests.filter(
    (q) => q.type === "boss" && q.chapterIndex === state.activeChapterIndex
  );

  const rerolledTodayIds = state.rerollsUsedByDay?.[todayKey] ?? [];
  const topRecalibration = recalibrationSuggestions[0] ?? null;

  const indexedDailies = todaysDailies.map((quest, idx) => ({ quest, idx }));
  const orderedDailies =
    !isDayClosed && activeTimerQuestId
      ? [
          ...indexedDailies.filter((item) => item.quest.id === activeTimerQuestId),
          ...indexedDailies.filter((item) => item.quest.id !== activeTimerQuestId),
        ]
      : indexedDailies;

  function showBanner(kind: "ok" | "err", text: string) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ kind, text });
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }

  function handleRerollQuest(e: React.MouseEvent, questId: string) {
    e.stopPropagation();
    e.preventDefault();
    const res = rerollQuest(questId);
    if (!res.ok) {
      showBanner("err", res.error || "Could not swap this quest.");
      return;
    }
    showBanner("ok", "Swapped to a fresh quest for today (1/1 swap used).");
  }

  function handleCapacityChange(mode: CapacityMode) {
    changeCapacityMode(mode);
    const label = CAPACITY_MODES.find((m) => m.mode === mode)?.label ?? mode;
    showBanner("ok", `Switched to ${label} capacity mode — durations scaled without breaking streaks.`);
  }

  function handleAddSide(e: React.FormEvent) {
    e.preventDefault();
    if (!sideTitle.trim()) return;
    const fallbackSkillId = sideSkillId || state?.skills[0]?.id;
    if (!fallbackSkillId) {
      showBanner("err", "No active skill available.");
      return;
    }
    createSideQuest({
      title: sideTitle.trim(),
      description: "",
      skillId: fallbackSkillId,
      difficulty: sideDiff,
    });
    setSideTitle("");
    showBanner("ok", "Extra task added to Today.");
  }

  function handleScheduleRest(targetDayKey: string) {
    const res = activateInnRest(targetDayKey);
    if (!res.ok) {
      showBanner("err", res.error || "Could not schedule Planned Rest Day.");
      return;
    }
    setShowInnModal(false);
    showBanner("ok", `Planned Rest Day scheduled for ${targetDayKey}. Skill decay & penalties paused.`);
  }

  async function handleEveningClose(e: React.FormEvent) {
    e.preventDefault();
    if (!state || isDayClosed) return;
    setSettling(true);

    const projectedStatus = isInnRestToday
      ? "inn_rest"
      : missedCount === 0 && todaysDailies.length > 0
      ? "disciplined"
      : completedCount > 0
      ? "partial"
      : "missed";

    let aiVerdict: string | undefined;
    let aiPunishment:
      | { title: string; description: string; skillId?: string }
      | undefined;

    const missedList = todaysDailies.filter((q) => q.status !== "completed");
    const needsPunishment = !isInnRestToday && missedList.length > 0 && !state.punishmentLocked;

    const verdictPromise = (async (): Promise<string | undefined> => {
      const verdictRes = await fetch("/api/ai/campfire-verdict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          archetypeClass: state.archetypeClass,
          dayStatus: projectedStatus,
          winNote: winNote.trim() || "Completed daily check-in.",
          obstacleNote: obstacleNote.trim() || "None noted.",
          disciplineRating,
          completedCount,
          missedCount: isInnRestToday ? 0 : missedCount,
          streak:
            projectedStatus === "disciplined"
              ? state.disciplinedStreak + 1
              : projectedStatus === "inn_rest"
              ? state.disciplinedStreak
              : 0,
        }),
      });
      if (!verdictRes.ok) return undefined;
      const data = await verdictRes.json();
      return typeof data?.verdictNote === "string" ? data.verdictNote : undefined;
    })();

    const punishmentPromise = needsPunishment
      ? (async (): Promise<{ title: string; description: string; skillId?: string } | undefined> => {
          const primaryMissed = missedList[0];
          const missedSkill =
            state.skills.find((s) => s.id === primaryMissed.skillId) ?? state.skills[0];
          const punRes = await fetch("/api/ai/generate-punishment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              missedQuestTitles: missedList.map((q) => q.title),
              missedSkillName: missedSkill?.name ?? "Core Skill",
              missedSkillId: missedSkill?.id ?? primaryMissed.skillId,
              vision5Yr: state.vision5Yr,
              comfortBoundaries: state.comfortBoundaries,
            }),
          });
          if (!punRes.ok) return undefined;
          const pData = await punRes.json();
          if (pData?.punishment?.title) {
            return {
              title: pData.punishment.title,
              description: pData.punishment.description,
              skillId: missedSkill?.id,
            };
          }
          return undefined;
        })()
      : Promise.resolve(undefined);

    const [verdictSettled, punishmentSettled] = await Promise.allSettled([
      verdictPromise,
      punishmentPromise,
    ]);
    if (verdictSettled.status === "fulfilled") {
      aiVerdict = verdictSettled.value;
    }
    if (punishmentSettled.status === "fulfilled") {
      aiPunishment = punishmentSettled.value;
    }

    const result = settleEveningCampfire(
      {
        winNote: winNote.trim() || (isInnRestToday ? "Rested cleanly." : "Closed today."),
        obstacleNote: obstacleNote.trim() || "None noted.",
        disciplineRating,
        verdictNote: aiVerdict,
      },
      aiPunishment
    );

    if (result.error) {
      showBanner("err", result.error);
      setSettling(false);
      return;
    }

    setVerdictNote(aiVerdict ?? null);
    setVerdictSummary(result.summary ?? null);
    setWinNote("");
    setObstacleNote("");
    setShowCheckIn(false);
    setSettling(false);
  }

  return (
    <div className="space-y-6">
      {/* Top-Down 5-Year North Star Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/tree"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-lantern/90 hover:text-amber-lantern"
          >
            <span>
              Chapter {state.activeChapterIndex}: {activeChapter?.title}
            </span>
            <ArrowRight className="h-3 w-3" />
          </Link>
          <h1 className="font-display mt-1 text-2xl font-semibold text-parchment sm:text-3xl">
            Today
          </h1>
          <p className="mt-1 line-clamp-1 max-w-lg text-xs text-ash">
            North Star: &ldquo;{state.vision5Yr}&rdquo;
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#161310] px-3 py-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-lantern" />
            <MidnightCountdown />
          </div>
          <button
            type="button"
            onClick={() => setShowInnModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161310] px-3 py-1.5 text-xs text-ash transition-colors hover:border-white/20 hover:text-parchment"
          >
            <Moon className="h-3.5 w-3.5 text-gold" />
            <span className="font-mono-num text-parchment">{state.innRestTokens}</span>
            <span className="hidden sm:inline">Rest</span>
          </button>
        </div>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            toast.kind === "ok"
              ? "border-verdant/40 bg-verdant/12 text-[#a4e2ae]"
              : "border-crimson/45 bg-crimson/12 text-[#ff9b87]"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* REAL-TIME LOCKED DAY CLOSED SUMMARY CARD */}
      {isDayClosed && (
        <TavernCard
          variant={
            verdictSummary?.punishmentTriggered ||
            todaysLog?.status === "missed" ||
            todaysLog?.status === "partial"
              ? "crimson"
              : "amber"
          }
          className="p-6"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${
                  verdictSummary?.punishmentTriggered || todaysLog?.status === "missed"
                    ? "text-[#ff9b87]"
                    : "text-amber-lantern"
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Day Closed • {todayKey}
              </div>
              <h2 className="font-display mt-1 text-xl font-semibold text-parchment">
                {todaysLog?.status === "inn_rest"
                  ? "Planned Rest Day — streak protected"
                  : verdictSummary?.punishmentTriggered
                  ? "Recovery step assigned for tomorrow"
                  : todaysLog?.status === "disciplined"
                  ? "All quests completed — streak extended"
                  : todaysLog?.status === "partial"
                  ? "Partial day — check-in saved"
                  : todaysLog?.status === "missed"
                  ? "Missed day — streak reset"
                  : "Today's check-in saved"}
              </h2>
              <p className="mt-1 text-xs text-ash">
                Today&apos;s check-in is locked. Tomorrow&apos;s quests unlock automatically at
                local midnight.
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-white/10 bg-[#120f0d] px-4 py-2.5 text-right">
              <div className="text-[10px] font-medium uppercase tracking-wider text-ash">
                Next Day Unlocks In
              </div>
              <div className="mt-0.5 flex items-center justify-end gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-lantern" />
                <MidnightCountdown className="text-sm font-semibold text-parchment" />
              </div>
            </div>
          </div>

          {(verdictNote || todaysLog?.verdictNote) && (
            <p className="mt-3 text-sm leading-relaxed text-parchment/90">
              {verdictNote || todaysLog?.verdictNote}
            </p>
          )}

          {todaysLog && (
            <div className="mt-4 grid gap-2.5 rounded-xl border border-white/[0.07] bg-[#120f0d]/80 p-3.5 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-ash">Logged Win</span>
                <p className="mt-0.5 text-parchment/90">{todaysLog.winNote}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-ash">
                  Logged Obstacle
                </span>
                <p className="mt-0.5 text-parchment/90">{todaysLog.obstacleNote}</p>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-mono-num rounded-full bg-white/[0.06] px-3 py-1 text-verdant">
              +{todaysLog?.xpEarned ?? verdictSummary?.xpEarnedToday ?? 0} XP
            </span>
            {(todaysLog?.xpDecayed ?? verdictSummary?.xpDecayed ?? 0) > 0 && (
              <span className="font-mono-num rounded-full bg-crimson/20 px-3 py-1 text-[#ff9b87]">
                -{todaysLog?.xpDecayed ?? verdictSummary?.xpDecayed} XP decayed
              </span>
            )}
            <span className="font-mono-num rounded-full bg-white/[0.06] px-3 py-1 text-parchment">
              {todaysLog?.completedCount ?? completedCount}/
              {todaysLog ? todaysLog.completedCount + todaysLog.missedCount : todaysDailies.length}{" "}
              quests
            </span>
            {todaysLog && (
              <span className="font-mono-num rounded-full bg-white/[0.06] px-3 py-1 text-ash">
                Discipline {todaysLog.disciplineRating}/5
              </span>
            )}
            <span className="font-mono-num rounded-full bg-white/[0.06] px-3 py-1 text-amber-lantern">
              {state.disciplinedStreak}d streak
            </span>
            <Link
              href="/log"
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-amber-lantern hover:underline"
            >
              See habit insights <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </TavernCard>
      )}

      {/* Weekly Recalibration Suggestion (compact, dismissible) */}
      {!dismissedRecalibration && topRecalibration && !isDayClosed && (
        <TavernCard variant="surface" className="border-amber-lantern/30 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
                <SlidersHorizontal className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-lantern">
                    Weekly Recalibration Suggestion
                  </span>
                  {topRecalibration.missedCount > 0 && (
                    <span className="font-mono-num rounded-full bg-crimson/15 px-2 py-0.5 text-[10px] text-[#ff9b87]">
                      {topRecalibration.missedCount} missed (7d)
                    </span>
                  )}
                  {topRecalibration.avgDiscipline > 0 && (
                    <span className="font-mono-num rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-ash">
                      Avg discipline {topRecalibration.avgDiscipline}/5
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-parchment/90">
                  {topRecalibration.reason}
                </p>
                <p className="mt-0.5 text-xs text-ash">{topRecalibration.suggestion}</p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleCapacityChange(topRecalibration.recommendedMode);
                      setDismissedRecalibration(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-lantern px-3 py-1.5 text-xs font-semibold text-[#14100b] transition-opacity hover:opacity-90"
                  >
                    Apply{" "}
                    {CAPACITY_MODES.find((m) => m.mode === topRecalibration.recommendedMode)
                      ?.label ?? topRecalibration.recommendedMode}{" "}
                    Mode
                  </button>
                  <Link
                    href="/tree#reality-calibration"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern/60 hover:text-amber-lantern"
                  >
                    Adjust in 5-Year Path
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDismissedRecalibration(true)}
              aria-label="Dismiss recalibration suggestion"
              className="rounded-lg p-1 text-ash hover:bg-white/5 hover:text-parchment"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </TavernCard>
      )}

      {/* Active Punishment Trial (only shown when triggered) */}
      {state.punishmentLocked && activePunishment && (
        <TavernCard variant="crimson" className="p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#ff9b87]">
                <Lock className="h-3.5 w-3.5" />
                Missed-Day Recovery Step
              </div>
              <h2 className="font-display text-lg font-semibold text-parchment">
                {activePunishment.title}
              </h2>
              <p className="text-xs leading-relaxed text-parchment/80">
                {activePunishment.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveProofQuest(activePunishment)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#d95b43] px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <ShieldAlert className="h-4 w-4" />
              Complete Recovery Step
            </button>
          </div>
        </TavernCard>
      )}

      {/* Rest Shield Active Notice */}
      {isInnRestToday && (
        <TavernCard variant="amber" className="flex items-center gap-3 p-4 text-xs">
          <Moon className="h-4 w-4 shrink-0 text-amber-lantern" />
          <span className="text-parchment/90">
            <strong>Planned Rest Day active today</strong> ({todayKey}) — skill decay and
            missed-day penalties are paused.
          </span>
        </TavernCard>
      )}

      {/* PRIMARY FOCUS: Today's Core Quests */}
      <TavernCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-parchment">
                Daily Focus ({completedCount}/{todaysDailies.length})
              </h2>
              <span
                className={`font-mono-num inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] ${
                  timeBudget.overBudget
                    ? "border-amber-lantern/45 bg-amber-lantern/12 text-amber-lantern"
                    : "border-white/[0.08] bg-[#120f0d] text-ash"
                }`}
              >
                <Gauge className="h-3 w-3" />
                {timeBudget.totalMinutes}m / {timeBudget.budgetMinutes}m budget
              </span>
              {isDayClosed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-ash">
                  <Lock className="h-2.5 w-2.5" /> Locked until midnight
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ash">
              {isDayClosed
                ? "Today's quests are saved. Rest up until midnight rolls over."
                : "Tap any quest to log concrete proof and earn XP toward your skills."}
            </p>
          </div>

          {!isDayClosed && !isOathSworn && !isInnRestToday && (
            <button
              type="button"
              onClick={() => {
                swearOath();
                showBanner("ok", "Today's focus locked in until midnight.");
              }}
              className="rounded-full border border-amber-lantern/35 bg-amber-lantern/10 px-3 py-1 text-[11px] font-medium text-amber-lantern transition-colors hover:bg-amber-lantern/20"
            >
              Lock commitment
            </button>
          )}
        </div>

        {/* Time-Budget Feasibility Guard Bar */}
        {!isDayClosed && (timeBudget.overBudget || timeBudget.mode !== "standard") && (
          <div
            className={`mt-4 flex flex-col justify-between gap-3 rounded-xl border px-3.5 py-2.5 sm:flex-row sm:items-center ${
              timeBudget.overBudget
                ? "border-amber-lantern/40 bg-amber-lantern/10"
                : "border-white/[0.08] bg-[#120f0d]"
            }`}
          >
            <div className="flex items-start gap-2 text-xs">
              <AlertTriangle
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  timeBudget.overBudget ? "text-amber-lantern" : "text-ash"
                }`}
              />
              <span className={timeBudget.overBudget ? "text-parchment/95" : "text-ash"}>
                {timeBudget.overBudget ? (
                  <>
                    Today&apos;s plan is{" "}
                    <strong className="font-mono-num text-amber-lantern">
                      +{timeBudget.overByMinutes}m
                    </strong>{" "}
                    over your {timeBudget.budgetMinutes}m budget. Scale capacity without breaking
                    your streak:
                  </>
                ) : (
                  <>
                    Capacity mode active:{" "}
                    <strong className="capitalize text-parchment">{timeBudget.mode}</strong> (
                    {timeBudget.totalMinutes}m fits your {timeBudget.budgetMinutes}m budget).
                  </>
                )}
              </span>
            </div>

            <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#110e0c] p-0.5">
              {CAPACITY_MODES.map((opt) => {
                const active = timeBudget.mode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => handleCapacityChange(opt.mode)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "bg-amber-lantern text-[#14100b]"
                        : "text-ash hover:text-parchment"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Masked GPU clip-path progress bar */}
        <div
          role="progressbar"
          aria-label="Daily focus completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressRatio * 100)}
          className="eu-progress-track mt-4 h-1.5 w-full"
        >
          <div
            className="eu-progress-fill"
            style={{ "--progress-ratio": progressRatio } as React.CSSProperties}
          />
        </div>

        <div ref={dailyListRef} className="mt-5 space-y-2.5">
          {orderedDailies.map(({ quest, idx }) => {
            const skill = skillMap.get(quest.skillId);
            const done = quest.status === "completed";
            const locked = done || isDayClosed;
            const isFocused = !locked && activeTimerQuestId === quest.id;
            const skillStatus = skill ? getSkillStatus(skill, todayKey) : "thriving";
            const needsAttention = !done && (skillStatus === "rusty" || skillStatus === "decaying");
            const alreadyRerolled = Boolean(
              quest.rerolled || rerolledTodayIds.includes(quest.id)
            );

            return (
              <div
                key={quest.id}
                data-eu-reveal
                data-quest-card={quest.id}
                ref={(el) => {
                  if (el) {
                    questCardRefs.current.set(quest.id, el);
                  } else {
                    questCardRefs.current.delete(quest.id);
                  }
                }}
                style={{ "--i": idx } as React.CSSProperties}
                className={`eu-reveal-card relative flex items-start gap-3.5 rounded-xl ${
                  isDayClosed
                    ? "eu-card-elevate is-day-closed p-4"
                    : isFocused
                    ? "eu-card-elevate eu-card-active p-5"
                    : done
                    ? "border border-verdant/25 bg-verdant/[0.05] p-4"
                    : "eu-card-elevate p-4"
                }`}
              >
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => setActiveProofQuest(quest)}
                  aria-label={`Complete ${quest.title}`}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    done
                      ? "border-verdant bg-verdant text-[#0f0d0b]"
                      : isDayClosed
                      ? "border-white/15 bg-transparent opacity-50"
                      : isFocused
                      ? "border-amber-lantern/70 bg-amber-lantern/10 hover:border-amber-lantern"
                      : "border-white/25 bg-transparent hover:border-amber-lantern"
                  }`}
                >
                  {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>

                <div className="min-w-0 flex-1">
                  {isFocused && (
                    <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-amber-lantern">
                      <span>Active Focus Session</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => setActiveProofQuest(quest)}
                      className={`text-left text-sm font-medium ${
                        done
                          ? "text-ash line-through"
                          : isDayClosed
                          ? "text-ash"
                          : isFocused
                          ? "text-parchment hover:text-amber-lantern"
                          : "text-parchment hover:text-amber-lantern"
                      }`}
                    >
                      {quest.title}
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      {!locked && !alreadyRerolled && (
                        <span className="eu-reveal-meta inline-flex">
                          <button
                            type="button"
                            onClick={(e) => handleRerollQuest(e, quest.id)}
                            title="Swap quest once today (1x/day)"
                            aria-label={`Swap ${quest.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.07] bg-[#161310] text-ash transition-colors hover:border-white/20 hover:text-amber-lantern"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                        </span>
                      )}
                      <QuestFocusTimer
                        quest={quest}
                        estimatedMinutes={quest.estimatedMinutes}
                        disabled={locked}
                        controlsClassName="eu-reveal-meta"
                        onTimerComplete={handleTimerComplete}
                        onBeforeStatusChange={handleBeforeTimerStatusChange}
                        onActiveQuestChange={handleActiveQuestChange}
                      />
                      <span className="eu-reveal-meta font-mono-num tabular-nums min-w-[34px] shrink-0 text-right text-xs text-amber-lantern/90">
                        +{quest.xpReward}
                      </span>
                    </div>
                  </div>

                  {quest.servesGoal && (
                    <div className="mt-1 text-[11px] text-ash/85">
                      <span className="text-amber-lantern/75">Serves:</span> {quest.servesGoal}
                    </div>
                  )}

                  <div className="eu-reveal-meta mt-1 flex flex-wrap items-center gap-2 text-xs text-ash">
                    <span>{skill?.name}</span>
                    {alreadyRerolled && !done && (
                      <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] text-ash/80">
                        Swapped today
                      </span>
                    )}
                    {needsAttention && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#ff9b87]">
                        <AlertTriangle className="h-3 w-3" />
                        Needs practice soon
                      </span>
                    )}
                  </div>

                  {isFocused && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-xs">
                      <span className="text-ash">
                        Focus on this single step until the timer ends, or log proof as soon as it&apos;s done.
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveProofQuest(quest)}
                        className="shrink-0 rounded-lg border border-amber-lantern/40 bg-amber-lantern/12 px-3 py-1 text-[11px] font-medium text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-[#14100b]"
                      >
                        Log Proof
                      </button>
                    </div>
                  )}

                  {done && quest.proofText && (
                    <p className="mt-2 text-xs italic text-ash">
                      &ldquo;{quest.proofText}&rdquo;
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </TavernCard>

      {/* STEP 2 OF LINEAR FLOW: Inline Evening Check-In (hidden/locked once Day Closed) */}
      {!isDayClosed && (
        <TavernCard variant="surface">
          <button
            type="button"
            aria-expanded={showCheckIn}
            aria-controls="evening-checkin-form"
            onClick={() => setShowCheckIn((v) => !v)}
            className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
                <Flame className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-sm font-semibold text-parchment">
                  Evening Check-In &amp; Close Day
                </div>
                <div className="text-xs text-ash">
                  60-second reflection • Feeds your habit pattern insights
                </div>
              </div>
            </div>
            {showCheckIn ? (
              <ChevronUp className="h-4 w-4 text-ash" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ash" />
            )}
          </button>

          {showCheckIn && (
            <form
              id="evening-checkin-form"
              onSubmit={handleEveningClose}
              className="space-y-4 border-t border-white/[0.07] p-5"
            >
              {!isInnRestToday && todaysDailies.length === 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-ash">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ash" />
                  <span>
                    No daily quests scheduled for today. Closing will save your reflection cleanly.
                  </span>
                </div>
              ) : !isInnRestToday && missedCount === 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-verdant/35 bg-verdant/10 p-3 text-xs text-[#a4e2ae]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-verdant" />
                  <span>
                    All daily quests complete — closing today will extend your streak.
                  </span>
                </div>
              ) : !isInnRestToday && missedCount > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-crimson/35 bg-crimson/10 p-3 text-xs text-[#ffb09e]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {missedCount} daily quest{missedCount === 1 ? "" : "s"} still open. Closing
                    today now will assign a missed-day recovery step until completed.
                  </span>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="tavern-win-note"
                      className="block text-xs font-medium text-ash"
                    >
                      One win today
                    </label>
                    <span className="font-mono-num text-[11px] text-ash">
                      {winNote.length}/600
                    </span>
                  </div>
                  <textarea
                    id="tavern-win-note"
                    rows={2}
                    required
                    maxLength={600}
                    value={winNote}
                    onChange={(e) => setWinNote(e.target.value)}
                    placeholder="What went well?"
                    className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="tavern-obstacle-note"
                      className="block text-xs font-medium text-ash"
                    >
                      Main obstacle or trigger
                    </label>
                    <span className="font-mono-num text-[11px] text-ash">
                      {obstacleNote.length}/600
                    </span>
                  </div>
                  <textarea
                    id="tavern-obstacle-note"
                    rows={2}
                    required
                    maxLength={600}
                    value={obstacleNote}
                    onChange={(e) => setObstacleNote(e.target.value)}
                    placeholder="What slowed you down? (Used for pattern detection)"
                    className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ash">Discipline:</span>
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDisciplineRating(r)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${
                        r <= disciplineRating
                          ? "border-amber-lantern/60 bg-amber-lantern/15 text-amber-lantern"
                          : "border-white/10 bg-[#110e0c] text-ash"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={settling}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-5 py-2.5 text-xs font-semibold text-[#14100b] transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {settling ? "Closing Day..." : `Close ${todayKey}`}
                </button>
              </div>
            </form>
          )}
        </TavernCard>
      )}

      {/* PROGRESSIVE DISCLOSURE DRAWERS: Hardcore Depth Without Clutter */}
      <div className="space-y-3">
        {/* Drawer 1: Chapter Boss & Weekly Stretch */}
        <TavernCard variant="surface">
          <button
            type="button"
            aria-expanded={showMilestonesDrawer}
            aria-controls="milestones-drawer"
            onClick={() => setShowMilestonesDrawer((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-medium text-ash transition-colors hover:text-parchment"
          >
            <span className="inline-flex items-center gap-2">
              <Crown className="h-3.5 w-3.5 text-amber-lantern" />
              Chapter Milestone &amp; Weekly Challenge
              {state.punishmentLocked && (
                <span className="rounded-full bg-crimson/20 px-2 py-0.5 text-[10px] text-[#ff9b87]">
                  Locked
                </span>
              )}
            </span>
            {showMilestonesDrawer ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showMilestonesDrawer && (
            <div
              id="milestones-drawer"
              className="grid gap-3 border-t border-white/[0.07] p-5 sm:grid-cols-2"
            >
              {activeBosses.map((boss) => {
                const done = boss.status === "completed";
                const bossCriteria = getBossCriteriaStatus(state, boss);
                const bossTier = (boss.tier ??
                  Math.min(4, Math.max(1, boss.chapterIndex))) as MilestoneTier;
                const bossRatio =
                  bossCriteria.totalCount > 0
                    ? bossCriteria.metCount / bossCriteria.totalCount
                    : 0;

                return (
                  <div
                    key={boss.id}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#120f0d] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
                          90-Day Chapter Milestone • +{boss.xpReward} XP
                        </span>
                        <span className="rounded-full border border-amber-lantern/35 bg-amber-lantern/12 px-2 py-0.5 text-[10px] font-medium text-amber-lantern">
                          {TIER_LABELS[bossTier]}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-parchment">{boss.title}</h3>
                      <p className="mt-1 text-xs text-ash">{boss.description}</p>

                      {/* Live X / 4 criteria met progress bar */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-ash">Deliverable readiness</span>
                          <span
                            className={`font-mono-num font-medium ${
                              done || bossCriteria.allMet ? "text-verdant" : "text-amber-lantern"
                            }`}
                          >
                            {done ? bossCriteria.totalCount : bossCriteria.metCount} /{" "}
                            {bossCriteria.totalCount} criteria met
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`${boss.title} deliverable readiness`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round((done ? 1 : bossRatio) * 100)}
                          className="eu-progress-track mt-1.5 h-1.5 w-full"
                        >
                          <div
                            className={`eu-progress-fill ${
                              done || bossCriteria.allMet ? "eu-progress-fill--verdant" : ""
                            }`.trim()}
                            style={{ "--progress-ratio": done ? 1 : bossRatio } as React.CSSProperties}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={done || state.punishmentLocked}
                      onClick={() => setActiveProofQuest(boss)}
                      className="mt-4 w-full rounded-lg border border-amber-lantern/40 bg-amber-lantern/10 px-3 py-2 text-xs font-medium text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-[#14100b] disabled:opacity-40"
                    >
                      {done
                        ? "Completed"
                        : state.punishmentLocked
                        ? "Complete Recovery Step to Unlock"
                        : "Submit Deliverable Proof"}
                    </button>
                  </div>
                );
              })}

              {weeklyQuests.map((wq) => {
                const done = wq.status === "completed";
                const prereq = getWeeklyPrerequisiteStatus(state, wq);
                return (
                  <div
                    key={wq.id}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#120f0d] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-gold">
                          <Sparkles className="h-3 w-3" />
                          Weekly Challenge • +{wq.xpReward} XP
                        </span>
                        <span
                          className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] ${
                            prereq.met
                              ? "bg-verdant/15 text-verdant"
                              : "bg-white/[0.06] text-ash"
                          }`}
                        >
                          {prereq.completedCount}/{prereq.requiredCount} dailies
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-parchment">{wq.title}</h3>
                      <p className="mt-1 text-xs text-ash">{wq.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={done || state.punishmentLocked}
                      onClick={() => setActiveProofQuest(wq)}
                      className="mt-4 w-full rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-parchment hover:border-amber-lantern disabled:opacity-40"
                    >
                      {done ? "Completed" : "Log Measurable Proof"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </TavernCard>

        {/* Drawer 2: Extra Side Quests */}
        <TavernCard variant="surface">
          <button
            type="button"
            aria-expanded={showSideDrawer}
            aria-controls="side-quests-drawer"
            onClick={() => setShowSideDrawer((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-medium text-ash transition-colors hover:text-parchment"
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="h-3.5 w-3.5 text-ash" />
              Optional Extra Tasks ({sideQuests.length})
            </span>
            {showSideDrawer ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          <div
            id="side-quests-drawer"
            className={`space-y-3 border-t border-white/[0.07] p-5 ${
              showSideDrawer ? "" : "hidden"
            }`.trim()}
          >
            <form onSubmit={handleAddSide} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                required
                aria-label="Extra task title"
                value={sideTitle}
                onChange={(e) => setSideTitle(e.target.value)}
                placeholder="Add an optional bonus task..."
                className="flex-1 rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
              />
              <select
                aria-label="Extra task skill"
                value={sideSkillId || state.skills[0]?.id}
                onChange={(e) => setSideSkillId(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment"
              >
                {state.skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Extra task difficulty"
                value={sideDiff}
                onChange={(e) => setSideDiff(e.target.value as "easy" | "medium" | "hard")}
                className="rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment"
              >
                <option value="easy">+25 XP</option>
                <option value="medium">+45 XP</option>
                <option value="hard">+75 XP</option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-white/[0.08] px-4 py-2 text-xs font-medium text-parchment hover:bg-white/[0.14]"
              >
                Add
              </button>
            </form>

            {sideQuests.map((q) => {
              const done = q.status === "completed";
              const isSideFocused = !done && activeTimerQuestId === q.id;
              return (
                <div
                  key={q.id}
                  data-quest-card={q.id}
                  ref={(el) => {
                    if (el) {
                      questCardRefs.current.set(q.id, el);
                    } else {
                      questCardRefs.current.delete(q.id);
                    }
                  }}
                  className={`eu-card-elevate relative flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
                    isSideFocused ? "eu-card-active" : ""
                  }`.trim()}
                >
                  <span className={done ? "text-ash line-through" : "text-parchment"}>
                    {q.title}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <QuestFocusTimer
                      quest={q}
                      estimatedMinutes={q.estimatedMinutes}
                      disabled={done}
                      onTimerComplete={handleTimerComplete}
                      onBeforeStatusChange={handleBeforeTimerStatusChange}
                      onActiveQuestChange={handleActiveQuestChange}
                    />
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-verdant" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveProofQuest(q)}
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-parchment hover:border-amber-lantern"
                      >
                        Done (+{q.xpReward})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </TavernCard>
      </div>

      {/* Proof Modal */}
      {activeProofQuest && (
        <ProofModal
          quest={activeProofQuest}
          skill={skillMap.get(activeProofQuest.skillId)}
          state={state}
          onClose={() => setActiveProofQuest(null)}
          onSubmit={(proof) => {
            const res = submitQuestProof(activeProofQuest.id, proof);
            if (res.ok) {
              const lvlEvent = res.events?.find((e) => e.type === "level_up");
              if (lvlEvent) {
                showBanner("ok", lvlEvent.title);
              } else if (activeProofQuest.type === "punishment") {
                showBanner("ok", "Recovery step completed! Milestones unlocked.");
              } else {
                showBanner("ok", `Completed (+${activeProofQuest.xpReward} XP)`);
              }
            }
            return res;
          }}
        />
      )}

      {/* Planned Rest Day Modal */}
      {showInnModal && (
        <ModalPortal onClose={() => setShowInnModal(false)} ariaLabel="Planned Rest Day">
          <TavernCard variant="elevated" className="my-auto w-full max-w-md p-6">
            <div className="flex items-center gap-2.5">
              <Moon className="h-5 w-5 text-amber-lantern" />
              <h2 className="font-display text-lg font-semibold text-parchment">Planned Rest Day</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ash">
              Earn 1 Planned Rest Day every {DAYS_PER_INN_REST_TOKEN} consistent days (max 3).
              Schedule it <strong className="text-parchment">in advance</strong> for exams, travel,
              or sick days to pause skill decay and missed-day penalties.
            </p>
            <div className="mt-4 rounded-xl bg-[#110e0c] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-ash">Available Rest Days</span>
                <span className="font-mono-num font-semibold text-amber-lantern">
                  {state.innRestTokens} / 3
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-ash">Next Rest Day Progress</span>
                <span className="font-mono-num text-parchment">
                  {state.disciplinedDaysTowardsToken} / {DAYS_PER_INN_REST_TOKEN} days
                </span>
              </div>
              {hasScheduledRest && state.innRestScheduledForDayKey && (
                <div className="mt-1.5 flex justify-between">
                  <span className="text-ash">Scheduled Rest Date</span>
                  <span className="font-mono-num font-medium text-verdant">
                    {state.innRestScheduledForDayKey}
                  </span>
                </div>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={
                  state.innRestTokens <= 0 || isInnRestToday || isDayClosed || hasScheduledRest
                }
                onClick={() => handleScheduleRest(todayKey)}
                className="rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-parchment hover:border-amber-lantern disabled:opacity-40"
              >
                Pause Today
              </button>
              <button
                type="button"
                disabled={state.innRestTokens <= 0 || hasScheduledRest}
                onClick={() => handleScheduleRest(addDaysToDayKey(todayKey, 1))}
                className="rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-parchment hover:border-amber-lantern disabled:opacity-40"
              >
                Pause Tomorrow
              </button>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInnModal(false)}
                className="rounded-xl px-4 py-1.5 text-xs text-ash hover:text-parchment"
              >
                Close
              </button>
            </div>
          </TavernCard>
        </ModalPortal>
      )}
    </div>
  );
}
