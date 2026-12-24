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
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  addDaysToDayKey,
  DAYS_PER_INN_REST_TOKEN,
  estimateQuestMinutes,
  evaluateDailyFeasibility,
  getBossCriteriaStatus,
  getLocalDateKey,
  getSkillStatus,
  getTierLabel,
  getWeeklyPrerequisiteStatus,
  getWeeklyRecalibrationSuggestions,
  type CapacityMode,
  type JudgmentSummary,
  type MilestoneTier,
  type Quest,
} from "@/lib/engine";
import {
  fetchMySharedQuestState,
  isQualifyingMinutes,
  resolveSharedQuestStatus,
  type SharedQuestState,
} from "@/lib/shared-quests";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { ProofModal } from "@/components/quests/ProofModal";
import { QuestFocusTimer } from "@/components/quests/QuestFocusTimer";
import {
  SharedQuestCard,
  type QualifyingQuestSummary,
} from "@/components/shared-quests/SharedQuestCard";
import { SharedQuestReflectionModal } from "@/components/shared-quests/SharedQuestReflectionModal";
import { useStaggerReveal } from "@/lib/motion/useStaggerReveal";
import { captureFlipRect, playFlipFromRect } from "@/lib/motion/flip";

const CAPACITY_MODE_ORDER: CapacityMode[] = ["light", "standard", "deep"];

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
    cloudEmail,
    isTranslatingState,
    swearOath,
    submitQuestProof,
    rerollQuest,
    changeCapacityMode,
    createSideQuest,
    activateInnRest,
    settleEveningCampfire,
  } = useGame();
  const { lang, dict, interpolate } = useLanguage();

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

  // Shared Quest state
  const [sharedQuestState, setSharedQuestState] = useState<SharedQuestState | null>(null);
  const [sharedQuestLoading, setSharedQuestLoading] = useState(false);
  const [pendingSharedReflection, setPendingSharedReflection] =
    useState<QualifyingQuestSummary | null>(null);

  const todayKey = getLocalDateKey();

  useEffect(() => {
    if (!cloudEmail) {
      setSharedQuestState(null);
      setSharedQuestLoading(false);
      return;
    }
    let cancelled = false;
    setSharedQuestLoading(true);
    fetchMySharedQuestState(todayKey).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setSharedQuestState(res.data);
      }
      setSharedQuestLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [cloudEmail, todayKey]);

  const handleSharedQuestStateChange = useCallback(
    (nextState: SharedQuestState | null) => {
      setSharedQuestState(nextState);
    },
    []
  );

  const handleOpenManualSharedLog = useCallback(
    (quest: QualifyingQuestSummary) => {
      setPendingSharedReflection(quest);
    },
    []
  );

  const qualifyingQuestToday = useMemo<QualifyingQuestSummary | null>(() => {
    if (!state || !sharedQuestState?.quest || sharedQuestState.my_completed_today) {
      return null;
    }
    const effectiveStatus = resolveSharedQuestStatus(
      sharedQuestState.quest.status,
      sharedQuestState.mutual_days,
      sharedQuestState.quest.target_days,
      sharedQuestState.quest.end_date,
      todayKey
    );
    if (effectiveStatus !== "active") return null;

    const minMinutes = sharedQuestState.quest.min_minutes;
    for (const q of state.quests) {
      if (q.status !== "completed" || q.type === "punishment") continue;
      const completedOnToday =
        q.dueDate === todayKey ||
        (q.completedAt ? getLocalDateKey(new Date(q.completedAt)) === todayKey : false);
      if (!completedOnToday) continue;
      const mins = estimateQuestMinutes(q);
      if (isQualifyingMinutes(mins, minMinutes)) {
        return { title: q.title, minutes: mins };
      }
    }
    return null;
  }, [state, sharedQuestState, todayKey]);

  const skillMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof state>["skills"][number]>();
    state?.skills.forEach((s) => map.set(s.id, s));
    return map;
  }, [state]);

  const timeBudget = useMemo(
    () => (state ? evaluateDailyFeasibility(state, todayKey, lang) : null),
    [state, todayKey, lang]
  );

  const recalibrationSuggestions = useMemo(
    () => (state ? getWeeklyRecalibrationSuggestions(state, lang) : []),
    [state, lang]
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
      showBanner("err", res.error || dict.tavern.swapFailedToast);
      return;
    }
    showBanner("ok", dict.tavern.swappedToast);
  }

  function handleCapacityChange(mode: CapacityMode) {
    changeCapacityMode(mode);
    const label = dict.engine.capacityModes[mode]?.label ?? mode;
    showBanner("ok", interpolate(dict.tavern.capacitySwitchedToast, { mode: label }));
  }

  function handleAddSide(e: React.FormEvent) {
    e.preventDefault();
    if (!sideTitle.trim()) return;
    const fallbackSkillId = sideSkillId || state?.skills[0]?.id;
    if (!fallbackSkillId) {
      showBanner("err", dict.tavern.noActiveSkillToast);
      return;
    }
    createSideQuest({
      title: sideTitle.trim(),
      description: "",
      skillId: fallbackSkillId,
      difficulty: sideDiff,
    });
    setSideTitle("");
    showBanner("ok", dict.tavern.sideAddedToast);
  }

  function handleScheduleRest(targetDayKey: string) {
    const res = activateInnRest(targetDayKey);
    if (!res.ok) {
      showBanner("err", res.error || dict.tavern.restFailedToast);
      return;
    }
    setShowInnModal(false);
    showBanner("ok", interpolate(dict.tavern.restScheduledToast, { dayKey: targetDayKey }));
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

    const recentHistory = state.dailyLogs
      .filter((log) => log.dayKey < todayKey)
      .sort((a, b) => a.dayKey.localeCompare(b.dayKey))
      .slice(-6)
      .map((log) => {
        const completedHoursLocal = state.quests
          .filter((q) => {
            if (q.status !== "completed" || !q.completedAt) return false;
            const parsed = new Date(q.completedAt);
            if (Number.isNaN(parsed.getTime())) return false;
            return getLocalDateKey(parsed) === log.dayKey;
          })
          .map((q) => new Date(q.completedAt!).getHours())
          .filter((hour) => Number.isInteger(hour) && hour >= 0 && hour <= 23)
          .slice(0, 20);

        const skippedQuestTitles = state.quests
          .filter(
            (q) =>
              q.type === "daily" &&
              q.dueDate === log.dayKey &&
              q.status !== "completed"
          )
          .map((q) => q.title.trim().slice(0, 160))
          .filter(Boolean)
          .slice(0, 10);

        return {
          dayKey: log.dayKey,
          status: log.status,
          completedCount: Math.max(0, Math.min(20, Math.round(log.completedCount))),
          missedCount: Math.max(0, Math.min(20, Math.round(log.missedCount))),
          disciplineRating: Math.max(1, Math.min(5, Math.round(log.disciplineRating))),
          ...(log.winNote?.trim() ? { winNote: log.winNote.trim().slice(0, 400) } : {}),
          ...(log.obstacleNote?.trim()
            ? { obstacleNote: log.obstacleNote.trim().slice(0, 400) }
            : {}),
          ...(completedHoursLocal.length > 0 ? { completedHoursLocal } : {}),
          ...(skippedQuestTitles.length > 0 ? { skippedQuestTitles } : {}),
        };
      });

    const verdictPromise = (async (): Promise<string | undefined> => {
      const verdictRes = await fetch("/api/ai/campfire-verdict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          archetypeClass: state.archetypeClass,
          dayStatus: projectedStatus,
          winNote:
            winNote.trim() ||
            (lang === "vi" ? "Đã hoàn thành tổng kết hôm nay." : "Completed daily check-in."),
          obstacleNote:
            obstacleNote.trim() || (lang === "vi" ? "Không ghi nhận." : "None noted."),
          disciplineRating,
          completedCount,
          missedCount: isInnRestToday ? 0 : missedCount,
          streak:
            projectedStatus === "disciplined"
              ? state.disciplinedStreak + 1
              : projectedStatus === "inn_rest"
              ? state.disciplinedStreak
              : 0,
          recentHistory,
          language: lang,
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
              missedSkillName:
                missedSkill?.name ?? (lang === "vi" ? "Kỹ năng cốt lõi" : "Core Skill"),
              missedSkillId: missedSkill?.id ?? primaryMissed.skillId,
              vision5Yr: state.vision5Yr,
              comfortBoundaries: state.comfortBoundaries,
              language: lang,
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
        winNote:
          winNote.trim() ||
          (isInnRestToday
            ? lang === "vi"
              ? "Đã nghỉ ngơi có kế hoạch."
              : "Rested cleanly."
            : lang === "vi"
            ? "Đã chốt ngày hôm nay."
            : "Closed today."),
        obstacleNote:
          obstacleNote.trim() || (lang === "vi" ? "Không ghi nhận." : "None noted."),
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
              {interpolate(dict.common.chapterFull, {
                index: state.activeChapterIndex,
              })}
              : {activeChapter?.title}
            </span>
            <ArrowRight className="h-3 w-3" />
          </Link>
          <h1 className="font-display mt-1 text-2xl font-semibold text-parchment sm:text-3xl">
            {dict.tavern.pageTitle}
          </h1>
          <p className="mt-1 line-clamp-1 max-w-lg text-xs text-ash">
            {dict.tavern.northStarPrefix} &ldquo;{state.vision5Yr}&rdquo;
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isTranslatingState && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-lantern/30 bg-amber-lantern/10 px-2.5 py-1 text-[11px] font-medium text-amber-lantern">
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span>{dict.common.translatingPlan}</span>
            </span>
          )}
          <div className="inline-flex items-center gap-2 rounded-full border border-tavern-border bg-tavern-surface px-3 py-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-lantern" />
            <MidnightCountdown />
          </div>
          <button
            type="button"
            onClick={() => setShowInnModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-tavern-border bg-tavern-surface px-3 py-1.5 text-xs text-ash transition-colors hover:border-amber-lantern/50 hover:text-parchment"
          >
            <Moon className="h-3.5 w-3.5 text-gold" />
            <span className="font-mono-num text-parchment">{state.innRestTokens}</span>
            <span className="hidden sm:inline">{dict.tavern.restButton}</span>
          </button>
        </div>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            toast.kind === "ok"
              ? "border-verdant/40 bg-verdant/12 text-verdant"
              : "border-crimson/45 bg-crimson/12 text-crimson"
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
                    ? "text-crimson"
                    : "text-amber-lantern"
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                {interpolate(dict.tavern.dayClosedTag, { dayKey: todayKey })}
              </div>
              <h2 className="font-display mt-1 text-xl font-semibold text-parchment">
                {todaysLog?.status === "inn_rest"
                  ? dict.tavern.closedRestHeading
                  : verdictSummary?.punishmentTriggered
                  ? dict.tavern.closedRecoveryHeading
                  : todaysLog?.status === "disciplined"
                  ? dict.tavern.closedDisciplinedHeading
                  : todaysLog?.status === "partial"
                  ? dict.tavern.closedPartialHeading
                  : todaysLog?.status === "missed"
                  ? dict.tavern.closedMissedHeading
                  : dict.tavern.closedDefaultHeading}
              </h2>
              <p className="mt-1 text-xs text-ash">{dict.tavern.closedSubtitle}</p>
            </div>

            <div className="shrink-0 rounded-xl border border-tavern-border bg-tavern-bg px-4 py-2.5 text-right">
              <div className="text-[10px] font-medium uppercase tracking-wider text-ash">
                {dict.tavern.nextDayUnlocksIn}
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
            <div className="mt-4 grid gap-2.5 rounded-xl border border-tavern-border bg-tavern-bg/80 p-3.5 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-ash">
                  {dict.tavern.loggedWin}
                </span>
                <p className="mt-0.5 text-parchment/90">{todaysLog.winNote}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-ash">
                  {dict.tavern.loggedObstacle}
                </span>
                <p className="mt-0.5 text-parchment/90">{todaysLog.obstacleNote}</p>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-mono-num rounded-full bg-tavern-walnut px-3 py-1 text-verdant">
              {interpolate(dict.common.xpAmount, {
                xp: todaysLog?.xpEarned ?? verdictSummary?.xpEarnedToday ?? 0,
              })}
            </span>
            {(todaysLog?.xpDecayed ?? verdictSummary?.xpDecayed ?? 0) > 0 && (
              <span className="font-mono-num rounded-full bg-crimson/15 px-3 py-1 text-crimson">
                {interpolate(dict.tavern.xpDecayedBadge, {
                  xp: todaysLog?.xpDecayed ?? verdictSummary?.xpDecayed ?? 0,
                })}
              </span>
            )}
            <span className="font-mono-num rounded-full bg-tavern-walnut px-3 py-1 text-parchment">
              {interpolate(dict.tavern.questsCountBadge, {
                done: todaysLog?.completedCount ?? completedCount,
                total: todaysLog
                  ? todaysLog.completedCount + todaysLog.missedCount
                  : todaysDailies.length,
              })}
            </span>
            {todaysLog && (
              <span className="font-mono-num rounded-full bg-tavern-walnut px-3 py-1 text-ash">
                {interpolate(dict.tavern.disciplineBadge, {
                  rating: todaysLog.disciplineRating,
                })}
              </span>
            )}
            <span className="font-mono-num rounded-full bg-tavern-walnut px-3 py-1 text-amber-lantern">
              {interpolate(dict.tavern.streakBadge, {
                streak: state.disciplinedStreak,
              })}
            </span>
            <Link
              href="/log"
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-amber-lantern hover:underline"
            >
              {dict.tavern.seeHabitInsights} <ArrowRight className="h-3.5 w-3.5" />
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
                    {dict.tavern.recalibrationTitle}
                  </span>
                  {topRecalibration.missedCount > 0 && (
                    <span className="font-mono-num rounded-full bg-crimson/15 px-2 py-0.5 text-[10px] text-crimson">
                      {interpolate(dict.tavern.missed7dBadge, {
                        count: topRecalibration.missedCount,
                      })}
                    </span>
                  )}
                  {topRecalibration.avgDiscipline > 0 && (
                    <span className="font-mono-num rounded-full bg-tavern-walnut px-2 py-0.5 text-[10px] text-ash">
                      {interpolate(dict.tavern.avgDisciplineBadge, {
                        avg: topRecalibration.avgDiscipline,
                      })}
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-lantern px-3 py-1.5 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90"
                  >
                    {interpolate(dict.tavern.applyModeCta, {
                      mode:
                        dict.engine.capacityModes[topRecalibration.recommendedMode]
                          ?.label ?? topRecalibration.recommendedMode,
                    })}
                  </button>
                  <Link
                    href="/tree#reality-calibration"
                    className="inline-flex items-center gap-1 rounded-lg border border-tavern-border px-3 py-1.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern/60 hover:text-amber-lantern"
                  >
                    {dict.tavern.adjustInPath}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDismissedRecalibration(true)}
              aria-label={dict.tavern.dismissRecalibrationAria}
              className="rounded-lg p-1 text-ash hover:bg-tavern-walnut hover:text-parchment"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </TavernCard>
      )}

      {/* Gentle Restart Momentum Card (Anti-Ostrich-Effect, shown after a missed day) */}
      {state.punishmentLocked && activePunishment && (
        <TavernCard variant="amber" className="relative overflow-hidden p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-lantern">
                  <Sparkles className="h-3.5 w-3.5" />
                  {lang === "vi"
                    ? "Khởi động lại nhịp độ • Chào mừng quay lại"
                    : "Restart Momentum • Welcome Back"}
                </span>
                <span className="font-mono-num inline-flex items-center gap-1 rounded-full border border-amber-lantern/35 bg-amber-lantern/12 px-2 py-0.5 text-[10px] font-semibold text-amber-lantern">
                  <Clock className="h-3 w-3" />
                  {interpolate(dict.common.minutesShort, {
                    count: activePunishment.estimatedMinutes ?? 5,
                  })}
                </span>
              </div>
              <h2 className="font-display text-lg font-semibold text-parchment">
                {activePunishment.title}
              </h2>
              <p className="text-xs leading-relaxed text-parchment/85">
                {activePunishment.description}
              </p>
              <p className="text-[11px] text-ash">
                {lang === "vi"
                  ? "Không cần áy náy — chỉ cần một chiến thắng 5 phút trung thực để lấy lại nhịp và mở khóa bảng hôm nay."
                  : "No guilt — just one 5-minute honest win to get moving again and unlock today's board."}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
              <QuestFocusTimer
                quest={activePunishment}
                estimatedMinutes={activePunishment.estimatedMinutes ?? 5}
                onTimerComplete={handleTimerComplete}
              />
              <button
                type="button"
                onClick={() => setActiveProofQuest(activePunishment)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2.5 text-xs font-semibold text-tavern-surface shadow-sm transition-opacity hover:opacity-90"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === "vi"
                  ? "Ghi nhận 5p & Mở khóa bảng"
                  : "Log 5m Win & Unlock Board"}
              </button>
            </div>
          </div>
        </TavernCard>
      )}

      {/* Rest Shield Active Notice */}
      {isInnRestToday && (
        <TavernCard variant="amber" className="flex items-center gap-3 p-4 text-xs">
          <Moon className="h-4 w-4 shrink-0 text-amber-lantern" />
          <span className="text-parchment/90">
            {interpolate(dict.tavern.restActiveBanner, { dayKey: todayKey })}
          </span>
        </TavernCard>
      )}

      {/* PRIMARY FOCUS: Today's Core Quests */}
      <TavernCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-parchment">
                {interpolate(dict.tavern.dailyFocusTitle, {
                  done: completedCount,
                  total: todaysDailies.length,
                })}
              </h2>
              <span
                className={`font-mono-num inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] ${
                  timeBudget.overBudget
                    ? "border-amber-lantern/45 bg-amber-lantern/12 text-amber-lantern"
                    : "border-tavern-border bg-tavern-bg text-ash"
                }`}
              >
                <Gauge className="h-3 w-3" />
                {interpolate(dict.tavern.budgetPill, {
                  total: timeBudget.totalMinutes,
                  budget: timeBudget.budgetMinutes,
                })}
              </span>
              {isDayClosed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-tavern-walnut px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-ash">
                  <Lock className="h-2.5 w-2.5" /> {dict.tavern.lockedUntilMidnight}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ash">
              {isDayClosed ? dict.tavern.dailyClosedHint : dict.tavern.dailyOpenHint}
            </p>
          </div>

          {!isDayClosed && !isOathSworn && !isInnRestToday && (
            <button
              type="button"
              onClick={() => {
                swearOath();
                showBanner("ok", dict.tavern.commitmentLockedToast);
              }}
              className="rounded-full border border-amber-lantern/35 bg-amber-lantern/10 px-3 py-1 text-[11px] font-medium text-amber-lantern transition-colors hover:bg-amber-lantern/20"
            >
              {dict.tavern.lockCommitment}
            </button>
          )}
        </div>

        {/* Time-Budget Feasibility Guard Bar */}
        {!isDayClosed && (timeBudget.overBudget || timeBudget.mode !== "standard") && (
          <div
            className={`mt-4 flex flex-col justify-between gap-3 rounded-xl border px-3.5 py-2.5 sm:flex-row sm:items-center ${
              timeBudget.overBudget
                ? "border-amber-lantern/40 bg-amber-lantern/10"
                : "border-tavern-border bg-tavern-bg"
            }`}
          >
            <div className="flex items-start gap-2 text-xs">
              <AlertTriangle
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  timeBudget.overBudget ? "text-amber-lantern" : "text-ash"
                }`}
              />
              <span className={timeBudget.overBudget ? "text-parchment/95" : "text-ash"}>
                {timeBudget.overBudget
                  ? interpolate(dict.tavern.overBudgetNotice, {
                      overBy: timeBudget.overByMinutes,
                      budget: timeBudget.budgetMinutes,
                    })
                  : interpolate(dict.tavern.capacityActiveNotice, {
                      mode:
                        dict.engine.capacityModes[timeBudget.mode]?.label ??
                        timeBudget.mode,
                      total: timeBudget.totalMinutes,
                      budget: timeBudget.budgetMinutes,
                    })}
              </span>
            </div>

            <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-tavern-border bg-tavern-bg p-0.5">
              {CAPACITY_MODE_ORDER.map((mode) => {
                const active = timeBudget.mode === mode;
                const label = dict.engine.capacityModes[mode]?.label ?? mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleCapacityChange(mode)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "bg-amber-lantern text-tavern-surface"
                        : "text-ash hover:text-parchment"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Masked GPU clip-path progress bar */}
        <div
          role="progressbar"
          aria-label={dict.tavern.dailyProgressAria}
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
                    ? "border border-verdant/25 bg-verdant/[0.06] p-4"
                    : "eu-card-elevate p-4"
                }`}
              >
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => setActiveProofQuest(quest)}
                  aria-label={`${dict.common.done}: ${quest.title}`}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    done
                      ? "border-verdant bg-verdant text-tavern-surface"
                      : isDayClosed
                      ? "border-tavern-border bg-transparent opacity-50"
                      : isFocused
                      ? "border-amber-lantern/70 bg-amber-lantern/10 hover:border-amber-lantern"
                      : "border-tavern-border bg-transparent hover:border-amber-lantern"
                  }`}
                >
                  {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>

                <div className="min-w-0 flex-1">
                  {isFocused && (
                    <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-amber-lantern">
                      <span>{dict.tavern.activeFocusSession}</span>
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
                            title={dict.tavern.swapQuestTitle}
                            aria-label={`${dict.tavern.swapQuestTitle}: ${quest.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-tavern-border bg-tavern-bg text-ash transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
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
                        {interpolate(dict.common.xpShort, { xp: quest.xpReward })}
                      </span>
                    </div>
                  </div>

                  {quest.servesGoal && (
                    <div className="mt-1 text-[11px] text-ash/85">
                      <span className="text-amber-lantern/75">
                        {dict.tavern.servesPrefix}
                      </span>{" "}
                      {quest.servesGoal}
                    </div>
                  )}

                  <div className="eu-reveal-meta mt-1 flex flex-wrap items-center gap-2 text-xs text-ash">
                    <span>{skill?.name}</span>
                    {quest.questRole === "strength_core" && (
                      <span className="rounded-full border border-amber-lantern/30 bg-amber-lantern/10 px-2 py-0.5 text-[10px] font-medium text-amber-lantern">
                        {lang === "vi" ? "Thế mạnh cốt lõi" : "Core Strength"}
                      </span>
                    )}
                    {quest.questRole === "growth_edge" && (
                      <span className="rounded-full border border-verdant/30 bg-verdant/10 px-2 py-0.5 text-[10px] font-medium text-verdant">
                        {lang === "vi" ? "Điểm bứt phá" : "Growth Edge"}
                      </span>
                    )}
                    {alreadyRerolled && !done && (
                      <span className="rounded-full bg-tavern-walnut px-2 py-0.5 text-[10px] text-ash">
                        {dict.tavern.swappedToday}
                      </span>
                    )}
                    {needsAttention && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-crimson">
                        <AlertTriangle className="h-3 w-3" />
                        {dict.tavern.needsPracticeSoon}
                      </span>
                    )}
                  </div>

                  {isFocused && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-tavern-border pt-3 text-xs">
                      <span className="text-ash">{dict.tavern.activeFocusHint}</span>
                      <button
                        type="button"
                        onClick={() => setActiveProofQuest(quest)}
                        className="shrink-0 rounded-lg border border-amber-lantern/40 bg-amber-lantern/12 px-3 py-1 text-[11px] font-medium text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-tavern-surface"
                      >
                        {dict.tavern.logProof}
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

      {/* SHARED QUEST: Quiet 1-on-1 Accountability Card */}
      <SharedQuestCard
        sharedState={sharedQuestState}
        loading={sharedQuestLoading}
        todayKey={todayKey}
        qualifyingQuestToday={qualifyingQuestToday}
        onStateChange={handleSharedQuestStateChange}
        onOpenManualLog={handleOpenManualSharedLog}
      />

      {/* STEP 2 OF LINEAR FLOW: Inline Evening Check-In (hidden/locked once Day Closed) */}
      {!isDayClosed && (
        <TavernCard variant="surface">
          <button
            type="button"
            aria-expanded={showCheckIn}
            aria-controls="evening-checkin-form"
            onClick={() => setShowCheckIn((v) => !v)}
            className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-tavern-walnut/40"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
                <Flame className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-sm font-semibold text-parchment">
                  {dict.tavern.eveningCheckInTitle}
                </div>
                <div className="text-xs text-ash">
                  {dict.tavern.eveningCheckInSubtitle}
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
              className="space-y-4 border-t border-tavern-border p-5"
            >
              {!isInnRestToday && todaysDailies.length === 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-tavern-border bg-tavern-bg p-3 text-xs text-ash">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ash" />
                  <span>{dict.tavern.noDailiesNotice}</span>
                </div>
              ) : !isInnRestToday && missedCount === 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-verdant/35 bg-verdant/10 p-3 text-xs text-verdant">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-verdant" />
                  <span>{dict.tavern.allDoneNotice}</span>
                </div>
              ) : !isInnRestToday && missedCount > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-crimson/35 bg-crimson/10 p-3 text-xs text-crimson">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {missedCount === 1
                      ? dict.tavern.openQuestSingularNotice
                      : interpolate(dict.tavern.openQuestsNotice, {
                          count: missedCount,
                        })}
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
                      {dict.tavern.winLabel}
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
                    placeholder={dict.tavern.winPlaceholder}
                    className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="tavern-obstacle-note"
                      className="block text-xs font-medium text-ash"
                    >
                      {dict.tavern.obstacleLabel}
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
                    placeholder={dict.tavern.obstaclePlaceholder}
                    className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ash">{dict.tavern.disciplineLabel}</span>
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDisciplineRating(r)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${
                        r <= disciplineRating
                          ? "border-amber-lantern/60 bg-amber-lantern/15 text-amber-lantern"
                          : "border-tavern-border bg-tavern-bg text-ash"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={settling}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-5 py-2.5 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {settling
                    ? dict.tavern.closingDay
                    : interpolate(dict.tavern.closeDayCta, { dayKey: todayKey })}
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
              {dict.tavern.milestonesDrawerTitle}
              {state.punishmentLocked && (
                <span className="rounded-full bg-amber-lantern/15 px-2 py-0.5 text-[10px] text-amber-lantern">
                  {lang === "vi" ? "Chờ bước 5p" : "5m restart"}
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
              className="grid gap-3 border-t border-tavern-border p-5 sm:grid-cols-2"
            >
              {activeBosses.map((boss) => {
                const done = boss.status === "completed";
                const bossCriteria = getBossCriteriaStatus(state, boss, undefined, lang);
                const bossTier = (boss.tier ??
                  Math.min(4, Math.max(1, boss.chapterIndex))) as MilestoneTier;
                const bossRatio =
                  bossCriteria.totalCount > 0
                    ? bossCriteria.metCount / bossCriteria.totalCount
                    : 0;

                return (
                  <div
                    key={boss.id}
                    className="flex flex-col justify-between rounded-xl border border-tavern-border bg-tavern-bg p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
                          {interpolate(dict.tavern.chapterMilestoneBadge, {
                            xp: boss.xpReward,
                          })}
                        </span>
                        <span className="rounded-full border border-amber-lantern/35 bg-amber-lantern/12 px-2 py-0.5 text-[10px] font-medium text-amber-lantern">
                          {getTierLabel(bossTier, lang)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-parchment">{boss.title}</h3>
                      <p className="mt-1 text-xs text-ash">{boss.description}</p>

                      {/* Live X / 4 criteria met progress bar */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-ash">
                            {dict.tavern.deliverableReadiness}
                          </span>
                          <span
                            className={`font-mono-num font-medium ${
                              done || bossCriteria.allMet ? "text-verdant" : "text-amber-lantern"
                            }`}
                          >
                            {interpolate(dict.tavern.criteriaMet, {
                              met: done ? bossCriteria.totalCount : bossCriteria.metCount,
                              total: bossCriteria.totalCount,
                            })}
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`${boss.title} — ${dict.tavern.deliverableReadiness}`}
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
                      className="mt-4 w-full rounded-lg border border-amber-lantern/40 bg-amber-lantern/10 px-3 py-2 text-xs font-medium text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-tavern-surface disabled:opacity-40"
                    >
                      {done
                        ? dict.common.completed
                        : state.punishmentLocked
                        ? dict.tavern.completeRecoveryToUnlock
                        : dict.tavern.submitDeliverableProof}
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
                    className="flex flex-col justify-between rounded-xl border border-tavern-border bg-tavern-bg p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-gold">
                          <Sparkles className="h-3 w-3" />
                          {interpolate(dict.tavern.weeklyChallengeBadge, {
                            xp: wq.xpReward,
                          })}
                        </span>
                        <span
                          className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] ${
                            prereq.met
                              ? "bg-verdant/15 text-verdant"
                              : "bg-tavern-walnut text-ash"
                          }`}
                        >
                          {interpolate(dict.tavern.weeklyDailiesBadge, {
                            done: prereq.completedCount,
                            required: prereq.requiredCount,
                          })}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-parchment">{wq.title}</h3>
                      <p className="mt-1 text-xs text-ash">{wq.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={done || state.punishmentLocked}
                      onClick={() => setActiveProofQuest(wq)}
                      className="mt-4 w-full rounded-lg border border-tavern-border px-3 py-2 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern disabled:opacity-40"
                    >
                      {done ? dict.common.completed : dict.tavern.logMeasurableProof}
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
              {interpolate(dict.tavern.sideDrawerTitle, {
                count: sideQuests.length,
              })}
            </span>
            {showSideDrawer ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          <div
            id="side-quests-drawer"
            className={`space-y-3 border-t border-tavern-border p-5 ${
              showSideDrawer ? "" : "hidden"
            }`.trim()}
          >
            <form onSubmit={handleAddSide} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                required
                aria-label={dict.tavern.sideTitleAria}
                value={sideTitle}
                onChange={(e) => setSideTitle(e.target.value)}
                placeholder={dict.tavern.sideInputPlaceholder}
                className="flex-1 rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2 text-xs text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
              />
              <select
                aria-label={dict.tavern.sideSkillAria}
                value={sideSkillId || state.skills[0]?.id}
                onChange={(e) => setSideSkillId(e.target.value)}
                className="rounded-xl border border-tavern-border bg-tavern-bg px-3 py-2 text-xs text-parchment"
              >
                {state.skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                aria-label={dict.tavern.sideDiffAria}
                value={sideDiff}
                onChange={(e) => setSideDiff(e.target.value as "easy" | "medium" | "hard")}
                className="rounded-xl border border-tavern-border bg-tavern-bg px-3 py-2 text-xs text-parchment"
              >
                <option value="easy">
                  {interpolate(dict.common.xpAmount, { xp: 25 })}
                </option>
                <option value="medium">
                  {interpolate(dict.common.xpAmount, { xp: 45 })}
                </option>
                <option value="hard">
                  {interpolate(dict.common.xpAmount, { xp: 75 })}
                </option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-tavern-walnut px-4 py-2 text-xs font-medium text-parchment transition-colors hover:bg-amber-lantern/20"
              >
                {dict.common.add}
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
                        className="rounded-lg border border-tavern-border px-2.5 py-1 text-[11px] text-parchment transition-colors hover:border-amber-lantern"
                      >
                        {interpolate(dict.tavern.sideDoneCta, { xp: q.xpReward })}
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
            const completedQuest = activeProofQuest;
            const res = submitQuestProof(completedQuest.id, proof);
            if (res.ok) {
              const lvlEvent = res.events?.find((e) => e.type === "level_up");
              if (lvlEvent) {
                showBanner("ok", lvlEvent.title);
              } else if (completedQuest.type === "punishment") {
                showBanner("ok", dict.tavern.recoveryCompletedToast);
              } else {
                showBanner(
                  "ok",
                  interpolate(dict.tavern.questCompletedToast, {
                    xp: completedQuest.xpReward,
                  })
                );
              }

              if (
                cloudEmail &&
                completedQuest.type !== "punishment" &&
                sharedQuestState?.quest &&
                !sharedQuestState.my_completed_today
              ) {
                const effectiveStatus = resolveSharedQuestStatus(
                  sharedQuestState.quest.status,
                  sharedQuestState.mutual_days,
                  sharedQuestState.quest.target_days,
                  sharedQuestState.quest.end_date,
                  todayKey
                );
                const questMinutes = estimateQuestMinutes(completedQuest);
                if (
                  effectiveStatus === "active" &&
                  isQualifyingMinutes(questMinutes, sharedQuestState.quest.min_minutes)
                ) {
                  setPendingSharedReflection({
                    title: completedQuest.title,
                    minutes: questMinutes,
                  });
                }
              }
            }
            return res;
          }}
        />
      )}

      {/* Shared Quest Auto-Prompt / Manual Reflection Modal */}
      {!activeProofQuest && pendingSharedReflection && sharedQuestState?.quest && (
        <SharedQuestReflectionModal
          sharedQuestId={sharedQuestState.quest.id}
          todayKey={todayKey}
          questTitle={pendingSharedReflection.title}
          minutesFocused={pendingSharedReflection.minutes}
          partnerName={sharedQuestState.partner_name}
          partnerCompletedToday={sharedQuestState.partner_completed_today}
          onClose={() => setPendingSharedReflection(null)}
          onSuccess={(nextState) => {
            setSharedQuestState(nextState);
            showBanner(
              "ok",
              nextState.partner_completed_today
                ? lang === "vi"
                  ? "Đã lưu phản tư chung — ghi chú của bạn đồng hành đã mở khóa!"
                  : "Shared reflection logged — your partner's note is now unlocked!"
                : lang === "vi"
                ? "Đã lưu phản tư Nhiệm vụ Chung cho hôm nay."
                : "Shared Quest reflection logged for today."
            );
          }}
        />
      )}

      {/* Planned Rest Day Modal */}
      {showInnModal && (
        <ModalPortal
          onClose={() => setShowInnModal(false)}
          ariaLabel={dict.tavern.restModalTitle}
        >
          <TavernCard variant="elevated" className="my-auto w-full max-w-md p-6">
            <div className="flex items-center gap-2.5">
              <Moon className="h-5 w-5 text-amber-lantern" />
              <h2 className="font-display text-lg font-semibold text-parchment">
                {dict.tavern.restModalTitle}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ash">
              {interpolate(dict.tavern.restModalBody, {
                days: DAYS_PER_INN_REST_TOKEN,
              })}
            </p>
            <div className="mt-4 rounded-xl border border-tavern-border bg-tavern-bg p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-ash">{dict.tavern.availableRestDays}</span>
                <span className="font-mono-num font-semibold text-amber-lantern">
                  {state.innRestTokens} / 3
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-ash">{dict.tavern.nextRestProgress}</span>
                <span className="font-mono-num text-parchment">
                  {interpolate(dict.tavern.daysProgress, {
                    current: state.disciplinedDaysTowardsToken,
                    target: DAYS_PER_INN_REST_TOKEN,
                  })}
                </span>
              </div>
              {hasScheduledRest && state.innRestScheduledForDayKey && (
                <div className="mt-1.5 flex justify-between">
                  <span className="text-ash">{dict.tavern.scheduledRestDate}</span>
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
                className="rounded-xl border border-tavern-border bg-tavern-bg px-3 py-2.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern disabled:opacity-40"
              >
                {dict.tavern.pauseToday}
              </button>
              <button
                type="button"
                disabled={state.innRestTokens <= 0 || hasScheduledRest}
                onClick={() => handleScheduleRest(addDaysToDayKey(todayKey, 1))}
                className="rounded-xl border border-tavern-border bg-tavern-bg px-3 py-2.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern disabled:opacity-40"
              >
                {dict.tavern.pauseTomorrow}
              </button>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInnModal(false)}
                className="rounded-xl px-4 py-1.5 text-xs text-ash hover:text-parchment"
              >
                {dict.common.close}
              </button>
            </div>
          </TavernCard>
        </ModalPortal>
      )}
    </div>
  );
}
