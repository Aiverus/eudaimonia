import type {
  CharacterState,
  ComfortBoundaries,
  DailyLog,
  DailyQuestTemplate,
  JudgmentSummary,
  LedgerEvent,
  Quest,
  QuestProofInput,
  RecentQuestEntry,
} from "./types";
import {
  addDaysToDayKey,
  applyDailyDecay,
  daysBetweenDayKeys,
  getLocalDateKey,
} from "./decay";
import { applySkillXp } from "./xp";
import {
  parseMinutesFromTitle,
  validateBossProof,
  validateDailyProof,
  validateWeeklyProof,
} from "./calibration";
import {
  buildServesGoalLabel,
  getQuestDomainForSkill,
  pruneRecentQuestEntries,
  selectRotatedQuestForSkill,
} from "./questLibrary";
import { getDictionary, interpolate, type Language } from "@/lib/i18n";

export const INN_REST_TOKEN_CAP = 3;
export const DAYS_PER_INN_REST_TOKEN = 10;

export function swearMorningOath(
  state: CharacterState,
  nowIso: string = new Date().toISOString(),
  lang: Language = "en"
): CharacterState {
  if (state.closedDayKey === state.currentDayKey) {
    return state;
  }
  if (state.oathSwornDayKey === state.currentDayKey) {
    return state;
  }

  const dict = getDictionary(lang).engine.judgment;
  const updatedQuests = state.quests.map((q) => {
    if (
      q.type === "daily" &&
      q.dueDate === state.currentDayKey &&
      q.status === "pending"
    ) {
      return { ...q, status: "locked_in" as const };
    }
    return q;
  });

  return {
    ...state,
    oathSwornDayKey: state.currentDayKey,
    quests: updatedQuests,
    events: [
      ...state.events,
      {
        id: `evt_oath_${state.currentDayKey}_${Date.now()}`,
        type: "oath_sworn",
        dayKey: state.currentDayKey,
        timestamp: nowIso,
        title: dict.oathTitle,
        detail: dict.oathDetail,
      },
    ],
  };
}

export function scheduleInnRest(
  state: CharacterState,
  targetDayKey: string,
  nowIso: string = new Date().toISOString(),
  lang: Language = "en"
): { state: CharacterState; error?: string } {
  const dict = getDictionary(lang).engine.judgment;
  if (state.innRestTokens <= 0) {
    return {
      state,
      error: dict.noRestTokens,
    };
  }
  if (targetDayKey < state.currentDayKey) {
    return {
      state,
      error: dict.restPastError,
    };
  }
  if (state.closedDayKey === targetDayKey) {
    return {
      state,
      error: dict.restClosedTodayError,
    };
  }
  if (targetDayKey > addDaysToDayKey(state.currentDayKey, 7)) {
    return {
      state,
      error: dict.restTooFarError,
    };
  }
  if (
    state.innRestScheduledForDayKey &&
    state.innRestScheduledForDayKey >= state.currentDayKey
  ) {
    return {
      state,
      error: interpolate(dict.restAlreadyScheduledError, {
        dayKey: state.innRestScheduledForDayKey,
      }),
    };
  }

  const event: LedgerEvent = {
    id: `evt_rest_use_${targetDayKey}_${Date.now()}`,
    type: "inn_rest_used",
    dayKey: state.currentDayKey,
    timestamp: nowIso,
    title: interpolate(dict.restScheduledTitle, { dayKey: targetDayKey }),
    detail: dict.restScheduledDetail,
  };

  return {
    state: {
      ...state,
      innRestTokens: state.innRestTokens - 1,
      innRestScheduledForDayKey: targetDayKey,
      events: [...state.events, event],
    },
  };
}

export function addSideQuest(
  state: CharacterState,
  input: {
    title: string;
    description: string;
    skillId: string;
    difficulty: "easy" | "medium" | "hard";
  },
  nowIso: string = new Date().toISOString(),
  lang: Language = "en"
): CharacterState {
  const dict = getDictionary(lang).engine.judgment;
  const xpMap = { easy: 25, medium: 45, hard: 75 };
  const trimmedTitle = input.title.trim();
  const quest: Quest = {
    id: `q_side_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: "side",
    title: trimmedTitle,
    description: input.description.trim() || dict.sideDefaultDescription,
    skillId: input.skillId,
    xpReward: xpMap[input.difficulty],
    difficulty: input.difficulty,
    status: "pending",
    dueDate: state.currentDayKey,
    chapterIndex: state.activeChapterIndex,
    estimatedMinutes: parseMinutesFromTitle(trimmedTitle) ?? 25,
    servesGoal: buildServesGoalLabel(state, lang),
    createdAt: nowIso,
  };

  return {
    ...state,
    quests: [quest, ...state.quests],
  };
}

export function completeQuest(
  state: CharacterState,
  questId: string,
  proof: QuestProofInput,
  nowIso: string = new Date().toISOString(),
  todayKey: string = getLocalDateKey(),
  lang: Language = "en"
): { state: CharacterState; events: LedgerEvent[]; error?: string } {
  const dict = getDictionary(lang).engine.judgment;
  const quest = state.quests.find((q) => q.id === questId);
  if (!quest) {
    return { state, events: [], error: dict.questNotFound };
  }
  if (quest.status === "completed") {
    return { state, events: [], error: dict.questAlreadyCompleted };
  }
  if (quest.status === "missed") {
    return { state, events: [], error: dict.questMissedClosed };
  }

  // Real-time day lock & future-date guard for Daily Quests
  if (quest.type === "daily" && quest.dueDate > todayKey) {
    return {
      state,
      events: [],
      error: interpolate(dict.questFutureError, { dueDate: quest.dueDate }),
    };
  }
  if (
    quest.type === "daily" &&
    (state.closedDayKey === todayKey ||
      state.closedDayKey === state.currentDayKey ||
      state.closedDayKey === quest.dueDate)
  ) {
    return {
      state,
      events: [],
      error: interpolate(dict.questDayClosedError, {
        closedDayKey: state.closedDayKey ?? todayKey,
      }),
    };
  }

  // Enforce Progression Lock during active Restart Momentum step
  if (state.punishmentLocked && (quest.type === "boss" || quest.type === "weekly")) {
    return {
      state,
      events: [],
      error:
        lang === "vi"
          ? "Tiến độ Cột mốc Chương và Thử thách Tuần đang tạm khóa cho đến khi bạn hoàn thành bước Khởi động lại 5 phút kèm ghi chú ngắn."
          : "Chapter Milestone and Weekly Challenge progress is locked until you complete your 5-minute Restart Momentum step with a quick proof note.",
    };
  }

  const trimmedProof = proof.proofText.trim();
  let bossCriteriaMet: number | undefined;
  let bossCriteriaTotal: number | undefined;

  if (quest.type === "boss") {
    const bossCheck = validateBossProof(state, quest, proof, lang);
    if (!bossCheck.valid) {
      return {
        state,
        events: [],
        error: bossCheck.error,
      };
    }
    bossCriteriaMet = bossCheck.status.metCount;
    bossCriteriaTotal = bossCheck.status.totalCount;
  } else if (quest.type === "weekly") {
    const weeklyCheck = validateWeeklyProof(state, quest, proof, lang);
    if (!weeklyCheck.valid) {
      return {
        state,
        events: [],
        error: weeklyCheck.error,
      };
    }
  } else {
    const dailyCheck = validateDailyProof(trimmedProof, lang);
    if (!dailyCheck.valid) {
      return {
        state,
        events: [],
        error: dailyCheck.error,
      };
    }
  }

  const newEvents: LedgerEvent[] = [];
  let updatedSkills = [...state.skills];
  let dailyTemplates = state.dailyTemplates;
  const targetSkillIdx = updatedSkills.findIndex((s) => s.id === quest.skillId);

  if (targetSkillIdx >= 0) {
    const applied = applySkillXp(
      updatedSkills[targetSkillIdx],
      quest.xpReward,
      state.currentDayKey,
      nowIso
    );
    updatedSkills[targetSkillIdx] = applied.skill;
    newEvents.push(...applied.events);
  }

  const updatedQuests = state.quests.map((q) =>
    q.id === questId
      ? {
          ...q,
          status: "completed" as const,
          proofText: trimmedProof,
          proofUrl: proof.proofUrl?.trim() || undefined,
          proofImageDataUrl: proof.proofImageDataUrl || undefined,
          proofImageBytes:
            typeof proof.proofImageBytes === "number"
              ? proof.proofImageBytes
              : undefined,
          proofOutcomeMetric: proof.proofOutcomeMetric?.trim() || undefined,
          proofPrerequisiteOverride: proof.proofPrerequisiteOverride?.trim() || undefined,
          proofReflection: proof.proofReflection?.trim() || undefined,
          proofCriteriaMet: bossCriteriaMet ?? q.proofCriteriaMet,
          proofCriteriaTotal: bossCriteriaTotal ?? q.proofCriteriaTotal,
          completedAt: nowIso,
        }
      : q
  );

  let punishmentLocked = state.punishmentLocked;
  let activePunishmentQuestId = state.activePunishmentQuestId;
  let chapters = [...state.chapters];
  let activeChapterIndex = state.activeChapterIndex;

  if (quest.type === "punishment") {
    punishmentLocked = false;
    activePunishmentQuestId = undefined;
    newEvents.push({
      id: `evt_pun_clr_${Date.now()}`,
      type: "punishment_cleared",
      dayKey: state.currentDayKey,
      timestamp: nowIso,
      title:
        lang === "vi"
          ? `Đã hoàn thành Khởi động lại: ${quest.title}`
          : `Restart Momentum Cleared: ${quest.title}`,
      detail:
        lang === "vi"
          ? "Đã lấy lại nhịp! Cột mốc Chương và Thử thách Tuần đã mở khóa trở lại."
          : "Momentum restored! Chapter Milestones and Weekly Challenges are unlocked again.",
      skillId: quest.skillId,
      xpDelta: quest.xpReward,
    });
  }

  if (quest.type === "boss") {
    newEvents.push({
      id: `evt_boss_${Date.now()}`,
      type: "boss_defeated",
      dayKey: state.currentDayKey,
      timestamp: nowIso,
      title: interpolate(dict.bossDefeatedTitle, { title: quest.title }),
      detail: trimmedProof.slice(0, 140),
      skillId: quest.skillId,
      xpDelta: quest.xpReward,
    });

    // Advance chapter if all bosses in current chapter are defeated
    const remainingChapterBosses = updatedQuests.filter(
      (q) =>
        q.type === "boss" &&
        q.chapterIndex === state.activeChapterIndex &&
        q.status !== "completed"
    );
    if (remainingChapterBosses.length === 0) {
      const nextIndex = state.activeChapterIndex + 1;
      const hasNext = chapters.some((c) => c.index === nextIndex);
      chapters = chapters.map((ch) => {
        if (ch.index === state.activeChapterIndex) {
          return { ...ch, status: "completed", completedAt: nowIso };
        }
        if (hasNext && ch.index === nextIndex) {
          return { ...ch, status: "active", startedAt: nowIso };
        }
        return ch;
      });
      if (hasNext) {
        activeChapterIndex = nextIndex;

        // Newly unlocked skills start fresh (no instant decay from months of idle time) and get a
        // default daily quest so the player actually has a way to practice them.
        const addedTemplates: DailyQuestTemplate[] = [];
        updatedSkills = updatedSkills.map((s) => {
          if (s.chapterIndex !== nextIndex) return s;
          if (!dailyTemplates.some((t) => t.skillId === s.id)) {
            addedTemplates.push({
              id: `tpl_auto_${s.id}`,
              title: interpolate(dict.autoTemplateTitle, { skillName: s.name }),
              description: s.description,
              skillId: s.id,
              xpReward: 40,
              difficulty: "medium",
              chapterIndex: nextIndex,
            });
          }
          return { ...s, lastPracticedDate: state.currentDayKey };
        });
        dailyTemplates = [...dailyTemplates, ...addedTemplates];

        const unlocked = chapters.find((c) => c.index === nextIndex);
        newEvents.push({
          id: `evt_ch_unlock_${nextIndex}_${Date.now()}`,
          type: "chapter_unlocked",
          dayKey: state.currentDayKey,
          timestamp: nowIso,
          title: interpolate(dict.chapterUnlockedTitle, {
            index: nextIndex,
            title: unlocked?.title ?? dict.chapterUnlockedFallback,
          }),
          detail: dict.chapterUnlockedDetail,
        });
      }
    }
  }

  return {
    state: {
      ...state,
      skills: updatedSkills,
      quests: updatedQuests,
      punishmentLocked,
      activePunishmentQuestId,
      chapters,
      activeChapterIndex,
      dailyTemplates,
      events: [...state.events, ...newEvents],
    },
    events: newEvents,
  };
}

export function buildDefaultPunishmentQuest(
  _boundaries: ComfortBoundaries,
  missedSkillName: string,
  missedSkillId: string,
  dayKey: string,
  chapterIndex: number,
  nowIso: string = new Date().toISOString(),
  lang: Language = "en",
  chapterContext?: { chapterTitle?: string; bossTitle?: string }
): Quest {
  const dict = getDictionary(lang).engine.judgment;
  const cleanSkill = missedSkillName.trim();
  const isGenericSkill = !cleanSkill || cleanSkill === dict.defaultCoreCraft;
  const chapterTitle = chapterContext?.chapterTitle?.trim();
  const bossTitle = chapterContext?.bossTitle?.trim();
  const targetGoal = bossTitle || chapterTitle;

  const title =
    lang === "vi"
      ? !isGenericSkill
        ? `5p Khởi động lại nhịp độ: Bước nhỏ cho ${cleanSkill}`
        : chapterTitle
        ? `5p Khởi động lại nhịp độ: Bước nhỏ cho ${chapterTitle}`
        : "5p Khởi động lại nhịp độ: Bước nhỏ đầu tiên"
      : !isGenericSkill
      ? `5m Restart Momentum: Open ${cleanSkill}`
      : chapterTitle
      ? `5m Restart Momentum: First Small Step on ${chapterTitle}`
      : "5m Restart Momentum: First Small Step";

  const description =
    lang === "vi"
      ? targetGoal
        ? `Chào mừng quay lại. Dành 5 phút nhẹ nhàng làm một bước thật nhỏ cho "${targetGoal}" (gạch 3 ý đầu dòng, mở tài liệu hoặc viết đoạn nháp đầu tiên) để có ngay một chiến thắng trung thực và mở khóa bảng hôm nay.`
        : `Chào mừng quay lại. Dành 5 phút nhẹ nhàng làm một bước thật nhỏ cho ${cleanSkill || dict.defaultCoreCraft} (gạch 3 ý đầu dòng, mở tài liệu hoặc viết đoạn nháp đầu tiên) để có ngay một chiến thắng trung thực và mở khóa bảng hôm nay.`
      : targetGoal
      ? `Welcome back. Spend 5 calm minutes on one tiny, real step toward "${targetGoal}" (outline 3 bullets, open your workspace, or write one rough draft) to earn an immediate win and unlock today's board.`
      : `Welcome back. Spend 5 calm minutes on one tiny, real step in ${cleanSkill || dict.defaultCoreCraft} (outline 3 bullets, open your workspace, or write one rough draft) to earn an immediate win and unlock today's board.`;

  return {
    id: `q_pun_${dayKey}_${Date.now()}`,
    type: "punishment",
    title,
    description,
    skillId: missedSkillId,
    xpReward: 40,
    difficulty: "easy",
    status: "locked_in",
    dueDate: addDaysToDayKey(dayKey, 1),
    chapterIndex,
    estimatedMinutes: 5,
    baseEstimatedMinutes: 5,
    servesGoal: targetGoal
      ? lang === "vi"
        ? `Chương ${chapterIndex}: ${targetGoal}`
        : `Chapter ${chapterIndex}: ${targetGoal}`
      : undefined,
    createdAt: nowIso,
  };
}

/**
 * Spawns rotated daily quests for `targetDayKey` using the anti-repetition quest library
 * and records chosen templates into `recentQuestIds` (pruning entries older than 14 days).
 */
export function spawnDailyQuestsForDay(
  state: CharacterState,
  targetDayKey: string,
  nowIso: string = new Date().toISOString(),
  lang: Language = "en"
): { quests: Quest[]; recentQuestIds: Record<string, RecentQuestEntry[]> } {
  const existingSkillIds = new Set(
    state.quests
      .filter((q) => q.type === "daily" && q.dueDate === targetDayKey)
      .map((q) => q.skillId)
  );
  const existingTemplateIds = new Set(
    state.quests
      .filter((q) => q.type === "daily" && q.dueDate === targetDayKey && q.templateId)
      .map((q) => q.templateId!)
  );

  const activeTemplates = state.dailyTemplates.filter(
    (t) => t.chapterIndex <= state.activeChapterIndex
  );

  const nextRecentQuestIds: Record<string, RecentQuestEntry[]> = {};
  for (const [domain, entries] of Object.entries(state.recentQuestIds ?? {})) {
    nextRecentQuestIds[domain] = pruneRecentQuestEntries(entries, targetDayKey, 14);
  }

  let workingState: CharacterState = {
    ...state,
    recentQuestIds: nextRecentQuestIds,
  };

  const newQuests: Quest[] = [];
  const usedTodayTemplateIds = Array.from(existingTemplateIds);

  for (const tpl of activeTemplates) {
    if (existingSkillIds.has(tpl.skillId)) continue;
    existingSkillIds.add(tpl.skillId);

    const skill = state.skills.find((s) => s.id === tpl.skillId);
    if (skill) {
      const rotated = selectRotatedQuestForSkill(
        workingState,
        skill,
        targetDayKey,
        usedTodayTemplateIds,
        { nowIso, lang }
      );
      newQuests.push(rotated);

      if (rotated.templateId && rotated.mechanic) {
        usedTodayTemplateIds.push(rotated.templateId);
        const domain = getQuestDomainForSkill(skill);
        const prevDomainEntries = nextRecentQuestIds[domain] ?? [];
        nextRecentQuestIds[domain] = pruneRecentQuestEntries(
          [
            ...prevDomainEntries,
            {
              templateId: rotated.templateId,
              mechanic: rotated.mechanic,
              dayKey: targetDayKey,
            },
          ],
          targetDayKey,
          14
        );
        workingState = {
          ...workingState,
          recentQuestIds: nextRecentQuestIds,
        };
      }
    } else {
      const fallbackMinutes = parseMinutesFromTitle(tpl.title) ?? 25;
      newQuests.push({
        id: `q_day_${targetDayKey}_${tpl.id}`,
        templateId: tpl.id,
        type: "daily",
        title: tpl.title,
        description: tpl.description,
        skillId: tpl.skillId,
        xpReward: tpl.xpReward,
        difficulty: tpl.difficulty,
        status: "pending",
        dueDate: targetDayKey,
        chapterIndex: tpl.chapterIndex,
        estimatedMinutes: fallbackMinutes,
        baseEstimatedMinutes: fallbackMinutes,
        servesGoal: buildServesGoalLabel(state, lang),
        createdAt: nowIso,
      });
    }
  }

  return {
    quests: newQuests,
    recentQuestIds: nextRecentQuestIds,
  };
}

/**
 * Rerolls a single pending/locked_in daily quest for `todayKey` (max 1 reroll per quest per day),
 * pulling a fresh unused template from the same domain and adaptive tier.
 */
export function rerollDailyQuest(
  state: CharacterState,
  questId: string,
  todayKey: string = getLocalDateKey(),
  nowIso: string = new Date().toISOString(),
  lang: Language = "en"
): { state: CharacterState; error?: string } {
  const dict = getDictionary(lang).engine.judgment;
  if (state.closedDayKey === todayKey) {
    return {
      state,
      error: dict.rerollClosedError,
    };
  }

  const quest = state.quests.find((q) => q.id === questId);
  if (!quest) {
    return { state, error: dict.questNotFound };
  }
  if (quest.type !== "daily") {
    return { state, error: dict.rerollDailyOnlyError };
  }
  if (quest.dueDate !== todayKey) {
    return { state, error: dict.rerollTodayOnlyError };
  }
  if (quest.status === "completed" || quest.status === "missed") {
    return { state, error: dict.rerollStatusError };
  }

  const rerolledToday = state.rerollsUsedByDay?.[todayKey] ?? [];
  if (quest.rerolled || rerolledToday.includes(quest.id)) {
    return {
      state,
      error: dict.rerollLimitError,
    };
  }

  const skill = state.skills.find((s) => s.id === quest.skillId);
  if (!skill) {
    return { state, error: dict.rerollSkillNotFound };
  }

  const excludeTemplateIds = state.quests
    .filter((q) => q.type === "daily" && q.dueDate === todayKey && q.templateId)
    .map((q) => q.templateId!);

  const replacement = selectRotatedQuestForSkill(
    state,
    skill,
    todayKey,
    excludeTemplateIds,
    {
      avoidMechanic: quest.mechanic,
      preferredTier: quest.tier,
      nowIso,
      lang,
    }
  );

  const updatedQuest: Quest = {
    ...replacement,
    id: quest.id,
    status: quest.status,
    rerolled: true,
  };

  const domain = getQuestDomainForSkill(skill);
  const nextRecentQuestIds: Record<string, RecentQuestEntry[]> = {};
  for (const [dom, entries] of Object.entries(state.recentQuestIds ?? {})) {
    nextRecentQuestIds[dom] = pruneRecentQuestEntries(entries, todayKey, 14);
  }
  if (updatedQuest.templateId && updatedQuest.mechanic) {
    nextRecentQuestIds[domain] = pruneRecentQuestEntries(
      [
        ...(nextRecentQuestIds[domain] ?? []),
        {
          templateId: updatedQuest.templateId,
          mechanic: updatedQuest.mechanic,
          dayKey: todayKey,
        },
      ],
      todayKey,
      14
    );
  }

  const nextRerollsByDay: Record<string, string[]> = {};
  for (const [day, ids] of Object.entries(state.rerollsUsedByDay ?? {})) {
    const age = daysBetweenDayKeys(day, todayKey);
    if (age >= 0 && age <= 14) {
      nextRerollsByDay[day] = ids;
    }
  }
  nextRerollsByDay[todayKey] = [...(nextRerollsByDay[todayKey] ?? []), quest.id];

  return {
    state: {
      ...state,
      quests: state.quests.map((q) => (q.id === quest.id ? updatedQuest : q)),
      recentQuestIds: nextRecentQuestIds,
      rerollsUsedByDay: nextRerollsByDay,
    },
  };
}

const MAX_EVENTS = 1200;
const STALE_QUEST_DAYS = 30;

/** Keeps the ledger bounded: drops the oldest low-value events first, never boss/level/trial history. */
function capEvents(events: LedgerEvent[]): LedgerEvent[] {
  if (events.length <= MAX_EVENTS) return events;
  let excess = events.length - MAX_EVENTS;
  return events.filter((e) => {
    if (excess > 0 && (e.type === "xp_gain" || e.type === "oath_sworn")) {
      excess -= 1;
      return false;
    }
    return true;
  });
}

/**
 * Weekly challenges are generated once at onboarding, so they must be renewed: when the
 * current one's week has elapsed it is closed (missed if unfinished) and a fresh copy is issued.
 */
function rollWeeklyQuests(quests: Quest[], nextDayKey: string, nowIso: string): Quest[] {
  const weeklies = quests
    .filter((q) => q.type === "weekly")
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  if (weeklies.length === 0) return quests;

  const latest = weeklies[0];
  if (latest.dueDate >= nextDayKey) return quests;

  const closed = quests.map((q) =>
    q.type === "weekly" &&
    q.status !== "completed" &&
    q.status !== "missed" &&
    q.dueDate < nextDayKey
      ? { ...q, status: "missed" as const }
      : q
  );

  const newId = `q_week_${nextDayKey}`;
  if (closed.some((q) => q.id === newId)) return closed;

  return [
    ...closed,
    {
      ...latest,
      id: newId,
      status: "pending",
      dueDate: addDaysToDayKey(nextDayKey, 6),
      proofText: undefined,
      proofUrl: undefined,
      proofImageDataUrl: undefined,
      proofImageBytes: undefined,
      proofOutcomeMetric: undefined,
      proofPrerequisiteOverride: undefined,
      proofReflection: undefined,
      completedAt: undefined,
      createdAt: nowIso,
    },
  ];
}

function pruneStaleQuests(quests: Quest[], referenceDayKey: string): Quest[] {
  const staleCutoff = addDaysToDayKey(referenceDayKey, -STALE_QUEST_DAYS);
  return quests.filter(
    (q) =>
      !(
        (q.type === "daily" || q.type === "side") &&
        q.status !== "completed" &&
        q.dueDate < staleCutoff
      )
  );
}

/**
 * Cleanly rolls a previously-closed day forward to `nextDayKey` without double-judging it,
 * renewing weekly challenges and spawning fresh rotated dailies for `nextDayKey`.
 */
function advanceClosedDayToNext(
  state: CharacterState,
  nowIso: string,
  lang: Language = "en"
): CharacterState {
  const nextDayKey = addDaysToDayKey(state.currentDayKey, 1);
  let quests = rollWeeklyQuests(state.quests, nextDayKey, nowIso);
  quests = pruneStaleQuests(quests, nextDayKey);

  const advancedBase: CharacterState = {
    ...state,
    currentDayKey: nextDayKey,
    closedDayKey: undefined,
    oathSwornDayKey: undefined,
    quests,
  };

  const spawned = spawnDailyQuestsForDay(advancedBase, nextDayKey, nowIso, lang);
  return {
    ...advancedBase,
    recentQuestIds: spawned.recentQuestIds,
    quests: [...spawned.quests, ...advancedBase.quests],
  };
}

export interface JudgmentOptions {
  /** Treat the day as a penalty-free rest day without spending a Rest Shield (used for Day 1). */
  grace?: boolean;
  /** Lock currentDayKey to real-time today (default true). When true, closes today without advancing to tomorrow. */
  realTimeLock?: boolean;
  /** Internal rollover flag used by reconcileToToday/settleOverdueDays to advance to nextDayKey and spawn dailies. */
  advanceDay?: boolean;
  /** Explicit local today date key (defaults to getLocalDateKey()). */
  todayKey?: string;
  /** Language for generated quest/event messages (defaults to "en"). */
  lang?: Language;
}

function buildEmptySummary(judgedDayKey: string, state: CharacterState): JudgmentSummary {
  return {
    judgedDayKey,
    nextDayKey: judgedDayKey,
    dayStatus: "partial",
    completedCount: 0,
    missedCount: 0,
    xpEarnedToday: 0,
    xpDecayed: 0,
    deLeveledSkills: [],
    punishmentTriggered: false,
    innRestProtected: false,
    innRestEarned: false,
    newStreak: state.disciplinedStreak,
  };
}

/**
 * Executes strict Midnight Judgment for state.currentDayKey.
 * With default real-time locking (`options.realTimeLock !== false` and `!options.advanceDay`),
 * seals `closedDayKey = judgedDayKey` without advancing `currentDayKey` to tomorrow or spawning tomorrow's quests.
 */
export function runMidnightJudgment(
  state: CharacterState,
  reflection?: {
    winNote: string;
    obstacleNote: string;
    disciplineRating: number;
    verdictNote?: string;
  },
  punishmentOverride?: {
    title: string;
    description: string;
    skillId?: string;
  },
  nowIso: string = new Date().toISOString(),
  options: JudgmentOptions = {}
): { state: CharacterState; summary: JudgmentSummary; error?: string } {
  const lang: Language = options.lang ?? "en";
  const dict = getDictionary(lang).engine.judgment;
  const judgedDayKey = state.currentDayKey;
  const realTodayKey = options.todayKey ?? getLocalDateKey();
  const shouldAdvance = options.advanceDay === true || options.realTimeLock === false;

  if (options.realTimeLock !== false && judgedDayKey > realTodayKey) {
    return {
      state,
      summary: buildEmptySummary(judgedDayKey, state),
      error: interpolate(dict.closeFutureError, {
        judgedDayKey,
        todayKey: realTodayKey,
      }),
    };
  }

  if (state.closedDayKey === judgedDayKey) {
    return {
      state,
      summary: buildEmptySummary(judgedDayKey, state),
      error: interpolate(dict.closeAlreadyClosedError, { judgedDayKey }),
    };
  }

  const nextDayKey = addDaysToDayKey(judgedDayKey, 1);

  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === judgedDayKey
  );
  const completedMandatory = todaysDailies.filter((q) => q.status === "completed");
  const missedMandatory = todaysDailies.filter((q) => q.status !== "completed");

  const hasScheduledRest = state.innRestScheduledForDayKey === judgedDayKey;
  const graceApplied = Boolean(options.grace) && missedMandatory.length > 0;
  const isInnRestDay = hasScheduledRest || graceApplied;

  // XP comes from the event ledger so Boss/Weekly/Side/Punishment XP earned today is all counted
  // (those quests have due dates that don't match today's date).
  const xpEarnedToday = state.events
    .filter((e) => e.type === "xp_gain" && e.dayKey === judgedDayKey)
    .reduce((sum, e) => sum + Math.max(0, e.xpDelta ?? 0), 0);

  // Close out today's unfinished dailies: on a rest day they simply vanish (no penalty),
  // otherwise they are permanently sealed as missed.
  let updatedQuests: Quest[] = isInnRestDay
    ? state.quests.filter(
        (q) => !(q.type === "daily" && q.dueDate === judgedDayKey && q.status !== "completed")
      )
    : state.quests.map((q) =>
        q.type === "daily" && q.dueDate === judgedDayKey && q.status !== "completed"
          ? { ...q, status: "missed" as const }
          : q
      );

  let updatedSkills = state.skills;
  let xpDecayed = 0;
  let deLeveledSkills: string[] = [];
  const newEvents: LedgerEvent[] = [];

  if (isInnRestDay) {
    // A rest day must freeze the decay clock too: push every "last practiced" date forward one day
    // so the rest day doesn't count as neglect the moment the shield ends.
    updatedSkills = state.skills.map((s) => {
      const shifted = addDaysToDayKey(s.lastPracticedDate, 1);
      return {
        ...s,
        lastPracticedDate: shifted > judgedDayKey ? judgedDayKey : shifted,
      };
    });
  } else {
    // Only skills the player can actually train (daily template or weekly challenge) may decay.
    const practiceableSkillIds = new Set<string>([
      ...state.dailyTemplates
        .filter((t) => t.chapterIndex <= state.activeChapterIndex)
        .map((t) => t.skillId),
      ...state.quests
        .filter((q) => q.type === "weekly" && q.chapterIndex <= state.activeChapterIndex)
        .map((q) => q.skillId),
    ]);

    const decay = applyDailyDecay(
      state.skills,
      state.activeChapterIndex,
      judgedDayKey,
      nowIso,
      practiceableSkillIds
    );
    updatedSkills = decay.skills;
    xpDecayed = decay.totalXpDecayed;
    deLeveledSkills = decay.deLeveledSkills;
    newEvents.push(...decay.events);
  }

  let dayStatus: DailyLog["status"];
  let disciplinedStreak = state.disciplinedStreak;
  let bestStreak = state.bestStreak;
  let totalDisciplinedDays = state.totalDisciplinedDays;
  let disciplinedDaysTowardsToken = state.disciplinedDaysTowardsToken;
  let innRestTokens = state.innRestTokens;
  let innRestEarned = false;

  let punishmentLocked = state.punishmentLocked;
  let activePunishmentQuestId = state.activePunishmentQuestId;
  let punishmentTriggered = false;
  let punishmentQuestTitle: string | undefined;

  if (isInnRestDay) {
    dayStatus = "inn_rest";
  } else if (todaysDailies.length === 0) {
    // Nothing was assigned today, so there was nothing to keep or break: leave the streak alone.
    dayStatus = "partial";
  } else if (missedMandatory.length === 0) {
    dayStatus = "disciplined";
    disciplinedStreak += 1;
    bestStreak = Math.max(bestStreak, disciplinedStreak);
    totalDisciplinedDays += 1;
    disciplinedDaysTowardsToken += 1;

    if (disciplinedDaysTowardsToken >= DAYS_PER_INN_REST_TOKEN) {
      disciplinedDaysTowardsToken = 0;
      if (innRestTokens < INN_REST_TOKEN_CAP) {
        innRestTokens += 1;
        innRestEarned = true;
        newEvents.push({
          id: `evt_rest_earn_${judgedDayKey}_${Date.now()}`,
          type: "inn_rest_earned",
          dayKey: judgedDayKey,
          timestamp: nowIso,
          title: dict.restEarnedTitle,
          detail: dict.restEarnedDetail,
        });
      }
    }
  } else {
    dayStatus = completedMandatory.length > 0 ? "partial" : "missed";
    disciplinedStreak = 0;

    if (!punishmentLocked) {
      const primaryMissed = missedMandatory[0];
      const missedSkill =
        updatedSkills.find((s) => s.id === primaryMissed.skillId) ?? updatedSkills[0];
      const activeChapter = state.chapters.find((c) => c.index === state.activeChapterIndex);
      const overrideMinutes = punishmentOverride
        ? parseMinutesFromTitle(punishmentOverride.title) ?? 5
        : 5;

      const punQuest: Quest = punishmentOverride
        ? {
            id: `q_pun_${judgedDayKey}_${Date.now()}`,
            type: "punishment",
            title: punishmentOverride.title,
            description: punishmentOverride.description,
            skillId: punishmentOverride.skillId ?? missedSkill?.id ?? primaryMissed.skillId,
            xpReward: 40,
            difficulty: "easy",
            status: "locked_in",
            dueDate: nextDayKey,
            chapterIndex: state.activeChapterIndex,
            estimatedMinutes: overrideMinutes,
            baseEstimatedMinutes: overrideMinutes,
            createdAt: nowIso,
          }
        : buildDefaultPunishmentQuest(
            state.comfortBoundaries,
            missedSkill?.name ?? dict.defaultCoreCraft,
            missedSkill?.id ?? primaryMissed.skillId,
            judgedDayKey,
            state.activeChapterIndex,
            nowIso,
            lang,
            {
              chapterTitle: activeChapter?.title,
              bossTitle: activeChapter?.bossTitle,
            }
          );

      updatedQuests = [punQuest, ...updatedQuests];
      punishmentLocked = true;
      activePunishmentQuestId = punQuest.id;
      punishmentTriggered = true;
      punishmentQuestTitle = punQuest.title;

      newEvents.push({
        id: `evt_pun_iss_${judgedDayKey}_${Date.now()}`,
        type: "punishment_issued",
        dayKey: judgedDayKey,
        timestamp: nowIso,
        title:
          lang === "vi"
            ? `Sẵn sàng khởi động lại: ${punQuest.title}`
            : `Restart Momentum Ready: ${punQuest.title}`,
        detail:
          lang === "vi"
            ? "Chào mừng quay lại — hoàn thành bước nhỏ 5 phút trung thực này để mở khóa lại Cột mốc Chương và Thử thách Tuần."
            : "Welcome back — complete this 5-minute honest win to unlock Chapter Milestones and Weekly Challenges.",
        skillId: punQuest.skillId,
      });
    }
  }

  const dailyLog: DailyLog = {
    dayKey: judgedDayKey,
    status: dayStatus,
    winNote:
      reflection?.winNote?.trim() ||
      (graceApplied
        ? dict.day1GraceNote
        : isInnRestDay
        ? dict.restDayNote
        : dict.noCheckInNote),
    obstacleNote: reflection?.obstacleNote?.trim() || dict.noObstacleNote,
    disciplineRating: Math.max(
      1,
      Math.min(5, reflection?.disciplineRating ?? (dayStatus === "disciplined" ? 5 : 2))
    ),
    xpEarned: xpEarnedToday,
    xpDecayed,
    completedCount: completedMandatory.length,
    missedCount: isInnRestDay ? 0 : missedMandatory.length,
    oathSwornAt: state.oathSwornDayKey === judgedDayKey ? nowIso : undefined,
    judgedAt: nowIso,
    verdictNote: reflection?.verdictNote,
  };

  const scheduledRestConsumed =
    hasScheduledRest ||
    (state.innRestScheduledForDayKey !== undefined &&
      state.innRestScheduledForDayKey < judgedDayKey);

  let finalState: CharacterState;

  if (shouldAdvance) {
    updatedQuests = rollWeeklyQuests(updatedQuests, nextDayKey, nowIso);
    updatedQuests = pruneStaleQuests(updatedQuests, nextDayKey);

    const nextStateBase: CharacterState = {
      ...state,
      currentDayKey: nextDayKey,
      closedDayKey: undefined,
      innRestTokens,
      innRestScheduledForDayKey: scheduledRestConsumed
        ? undefined
        : state.innRestScheduledForDayKey,
      disciplinedStreak,
      bestStreak,
      disciplinedDaysTowardsToken,
      totalDisciplinedDays,
      punishmentLocked,
      activePunishmentQuestId,
      oathSwornDayKey: undefined,
      skills: updatedSkills,
      quests: updatedQuests,
      dailyLogs: [...state.dailyLogs.filter((l) => l.dayKey !== judgedDayKey), dailyLog],
      events: capEvents([...state.events, ...newEvents]),
    };

    const spawnedNext = spawnDailyQuestsForDay(nextStateBase, nextDayKey, nowIso, lang);
    finalState = {
      ...nextStateBase,
      recentQuestIds: spawnedNext.recentQuestIds,
      quests: [...spawnedNext.quests, ...nextStateBase.quests],
    };
  } else {
    // Real-time lock: seal today without advancing calendar date or spawning tomorrow's quests
    finalState = {
      ...state,
      currentDayKey: judgedDayKey,
      closedDayKey: judgedDayKey,
      innRestTokens,
      innRestScheduledForDayKey: scheduledRestConsumed
        ? undefined
        : state.innRestScheduledForDayKey,
      disciplinedStreak,
      bestStreak,
      disciplinedDaysTowardsToken,
      totalDisciplinedDays,
      punishmentLocked,
      activePunishmentQuestId,
      skills: updatedSkills,
      quests: updatedQuests,
      dailyLogs: [...state.dailyLogs.filter((l) => l.dayKey !== judgedDayKey), dailyLog],
      events: capEvents([...state.events, ...newEvents]),
    };
  }

  return {
    state: finalState,
    summary: {
      judgedDayKey,
      nextDayKey: shouldAdvance ? nextDayKey : judgedDayKey,
      dayStatus,
      completedCount: completedMandatory.length,
      missedCount: isInnRestDay ? 0 : missedMandatory.length,
      xpEarnedToday,
      xpDecayed,
      deLeveledSkills,
      punishmentTriggered,
      punishmentQuestTitle,
      innRestProtected: isInnRestDay,
      innRestEarned,
      newStreak: disciplinedStreak,
    },
  };
}

/**
 * Bulk-settles gaps exceeding `maxDays` (e.g. >120 days of absence) without allocating
 * per-day quests or events, while still applying skill decay, resetting streak,
 * rolling weekly quests, and advancing `currentDayKey` cleanly to `todayKey`.
 */
function bulkSettleOverdueGap(
  state: CharacterState,
  todayKey: string,
  nowIso: string,
  lang: Language = "en"
): { state: CharacterState; summaries: JudgmentSummary[] } {
  const dict = getDictionary(lang).engine.judgment;
  let current = state;
  const summaries: JudgmentSummary[] = [];

  // If Day 1 is unclosed, judge Day 1 cleanly first (preserves Day 1 completion/grace semantics)
  if (
    current.currentDayKey === current.day1Snapshot.dayKey &&
    current.closedDayKey !== current.currentDayKey &&
    current.currentDayKey < todayKey
  ) {
    const day1Result = runMidnightJudgment(current, undefined, undefined, nowIso, {
      grace: true,
      advanceDay: true,
      todayKey,
      lang,
    });
    current = day1Result.state;
    summaries.push(day1Result.summary);
  }

  if (current.currentDayKey >= todayKey) {
    return { state: current, summaries };
  }

  const lastMissedDayKey = addDaysToDayKey(todayKey, -1);
  const startDayKey =
    current.closedDayKey === current.currentDayKey
      ? addDaysToDayKey(current.currentDayKey, 1)
      : current.currentDayKey;

  const practiceableSkillIds = new Set<string>([
    ...current.dailyTemplates
      .filter((t) => t.chapterIndex <= current.activeChapterIndex)
      .map((t) => t.skillId),
    ...current.quests
      .filter((q) => q.type === "weekly" && q.chapterIndex <= current.activeChapterIndex)
      .map((q) => q.skillId),
  ]);

  // Fast-forward daily decay in-memory without generating hundreds of per-day ledger events
  let simulatedSkills = current.skills;
  let totalXpDecayed = 0;
  const xpLostBySkill = new Map<string, number>();
  const startLevelBySkill = new Map<string, number>(
    current.skills.map((s) => [s.id, s.level])
  );

  const totalGapDays = Math.max(0, daysBetweenDayKeys(startDayKey, todayKey));
  for (let offset = 0; offset < totalGapDays; offset += 1) {
    const anyDecayable = simulatedSkills.some(
      (s) =>
        s.chapterIndex <= current.activeChapterIndex &&
        practiceableSkillIds.has(s.id) &&
        !(s.level === 1 && s.currentXp === 0)
    );
    if (!anyDecayable) break;

    const simDayKey = addDaysToDayKey(startDayKey, offset);
    const decay = applyDailyDecay(
      simulatedSkills,
      current.activeChapterIndex,
      simDayKey,
      nowIso,
      practiceableSkillIds
    );
    simulatedSkills = decay.skills;
    if (decay.totalXpDecayed > 0) {
      totalXpDecayed += decay.totalXpDecayed;
      for (const evt of decay.events) {
        if (evt.type === "decay" && evt.skillId && typeof evt.xpDelta === "number") {
          xpLostBySkill.set(
            evt.skillId,
            (xpLostBySkill.get(evt.skillId) ?? 0) + Math.abs(evt.xpDelta)
          );
        }
      }
    }
  }

  const newEvents: LedgerEvent[] = [];
  const deLeveledSkills: string[] = [];
  for (const skill of simulatedSkills) {
    const lost = xpLostBySkill.get(skill.id) ?? 0;
    if (lost > 0) {
      newEvents.push({
        id: `evt_dec_bulk_${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: "decay",
        dayKey: lastMissedDayKey,
        timestamp: nowIso,
        title:
          lang === "vi"
            ? `${skill.name} hạ nhịp (-${lost} XP)`
            : `${skill.name} cooled down (-${lost} XP)`,
        detail:
          lang === "vi"
            ? `Sau ${totalGapDays} ngày tạm nghỉ, kỹ năng cần một bước khởi động nhẹ để lấy lại nhịp.`
            : `After ${totalGapDays} days away, this skill cooled down. A 5-minute restart builds momentum back.`,
        skillId: skill.id,
        xpDelta: -lost,
      });
    }
    const startLevel = startLevelBySkill.get(skill.id) ?? skill.level;
    if (skill.level < startLevel) {
      deLeveledSkills.push(skill.name);
      newEvents.push({
        id: `evt_dlvl_bulk_${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: "de_level",
        dayKey: lastMissedDayKey,
        timestamp: nowIso,
        title:
          lang === "vi"
            ? `${skill.name} về Cấp ${skill.level}`
            : `${skill.name} settled at Level ${skill.level}`,
        detail:
          lang === "vi"
            ? `${totalGapDays} ngày tạm nghỉ khiến ${skill.name} giảm ${startLevel - skill.level} cấp. Bạn có thể nhanh chóng lấy lại nhịp từ hôm nay.`
            : `Time away (${totalGapDays} days) lowered ${skill.name} by ${startLevel - skill.level} level(s). A quick restart builds momentum back.`,
        skillId: skill.id,
        levelDelta: skill.level - startLevel,
      });
    }
  }

  // Seal unfinished past dailies as missed
  let updatedQuests = current.quests.map((q) =>
    q.type === "daily" &&
    q.dueDate < todayKey &&
    q.status !== "completed" &&
    q.status !== "missed"
      ? { ...q, status: "missed" as const }
      : q
  );

  let punishmentLocked = current.punishmentLocked;
  let activePunishmentQuestId = current.activePunishmentQuestId;
  let punishmentTriggered = false;
  let punishmentQuestTitle: string | undefined;

  const activeTemplates = current.dailyTemplates.filter(
    (t) => t.chapterIndex <= current.activeChapterIndex
  );
  if (!punishmentLocked && activeTemplates.length > 0) {
    const primaryTpl = activeTemplates[0];
    const missedSkill =
      simulatedSkills.find((s) => s.id === primaryTpl.skillId) ?? simulatedSkills[0];
    const activeChapter = current.chapters.find((c) => c.index === current.activeChapterIndex);
    const punQuest = buildDefaultPunishmentQuest(
      current.comfortBoundaries,
      missedSkill?.name ?? dict.defaultCoreCraft,
      missedSkill?.id ?? primaryTpl.skillId,
      lastMissedDayKey,
      current.activeChapterIndex,
      nowIso,
      lang,
      {
        chapterTitle: activeChapter?.title,
        bossTitle: activeChapter?.bossTitle,
      }
    );
    updatedQuests = [punQuest, ...updatedQuests];
    punishmentLocked = true;
    activePunishmentQuestId = punQuest.id;
    punishmentTriggered = true;
    punishmentQuestTitle = punQuest.title;
    newEvents.push({
      id: `evt_pun_iss_${lastMissedDayKey}_${Date.now()}`,
      type: "punishment_issued",
      dayKey: lastMissedDayKey,
      timestamp: nowIso,
      title:
        lang === "vi"
          ? `Sẵn sàng khởi động lại: ${punQuest.title}`
          : `Restart Momentum Ready: ${punQuest.title}`,
      detail:
        lang === "vi"
          ? `Chào mừng quay lại sau ${totalGapDays} ngày tạm nghỉ. Hoàn thành bước nhỏ 5 phút trung thực này để mở khóa lại Cột mốc Chương và Thử thách Tuần.`
          : `Welcome back after ${totalGapDays} days away. Complete this 5-minute honest win to unlock Chapter Milestones and Weekly Challenges.`,
      skillId: punQuest.skillId,
    });
  }

  updatedQuests = rollWeeklyQuests(updatedQuests, todayKey, nowIso);
  updatedQuests = pruneStaleQuests(updatedQuests, todayKey);

  const scheduledRestExpired =
    current.innRestScheduledForDayKey !== undefined &&
    current.innRestScheduledForDayKey < todayKey;

  const nextStateBase: CharacterState = {
    ...current,
    currentDayKey: todayKey,
    closedDayKey: undefined,
    oathSwornDayKey: undefined,
    innRestScheduledForDayKey: scheduledRestExpired
      ? undefined
      : current.innRestScheduledForDayKey,
    disciplinedStreak: 0,
    punishmentLocked,
    activePunishmentQuestId,
    skills: simulatedSkills,
    quests: updatedQuests,
    events: capEvents([...current.events, ...newEvents]),
  };

  const spawnedToday = spawnDailyQuestsForDay(nextStateBase, todayKey, nowIso, lang);
  const finalState: CharacterState = {
    ...nextStateBase,
    recentQuestIds: spawnedToday.recentQuestIds,
    quests: [...spawnedToday.quests, ...nextStateBase.quests],
  };

  summaries.push({
    judgedDayKey: lastMissedDayKey,
    nextDayKey: todayKey,
    dayStatus: "missed",
    completedCount: 0,
    missedCount: activeTemplates.length,
    xpEarnedToday: 0,
    xpDecayed: totalXpDecayed,
    deLeveledSkills,
    punishmentTriggered,
    punishmentQuestTitle,
    innRestProtected: false,
    innRestEarned: false,
    newStreak: 0,
  });

  return { state: finalState, summaries };
}

/**
 * Enforces the "strict midnight" rule even when the app was closed: every day older than
 * `todayKey` that was never closed is judged automatically (unfinished dailies = missed).
 * The first day is penalty-free so a late-evening signup isn't punished at midnight.
 * Gaps exceeding `maxDays` (default 120) are bulk-settled cleanly so `currentDayKey`
 * always reaches `todayKey` without allocating >120 days of per-day quests/events.
 */
export function settleOverdueDays(
  state: CharacterState,
  todayKey: string,
  nowIso: string = new Date().toISOString(),
  maxDays: number = 120,
  lang: Language = "en"
): { state: CharacterState; summaries: JudgmentSummary[] } {
  if (state.currentDayKey >= todayKey) {
    return { state, summaries: [] };
  }

  if (daysBetweenDayKeys(state.currentDayKey, todayKey) > maxDays) {
    return bulkSettleOverdueGap(state, todayKey, nowIso, lang);
  }

  let current = state;
  const summaries: JudgmentSummary[] = [];
  let guard = 0;

  while (current.currentDayKey < todayKey && guard < maxDays) {
    if (current.closedDayKey === current.currentDayKey) {
      current = advanceClosedDayToNext(current, nowIso, lang);
      guard += 1;
      continue;
    }

    const isFirstDay = current.currentDayKey === current.day1Snapshot.dayKey;
    const result = runMidnightJudgment(current, undefined, undefined, nowIso, {
      grace: isFirstDay,
      advanceDay: true,
      todayKey,
      lang,
    });
    current = result.state;
    summaries.push(result.summary);
    guard += 1;
  }

  return { state: current, summaries };
}

/**
 * Reconciles persisted CharacterState to real-time local `todayKey`:
 * - Clamps stale future dates safely without losing past history or completed quests.
 * - Advances a closed past day cleanly without double-judging, then settles any unclosed overdue days.
 * - Ensures today's rotated dailies exist when today is open.
 */
export function reconcileToToday(
  state: CharacterState,
  todayKey: string = getLocalDateKey(),
  nowIso: string = new Date().toISOString(),
  lang: Language = "en"
): { state: CharacterState; changed: boolean; summaries: JudgmentSummary[] } {
  // Case 1: Stale future state from pre-lock bug -> clamp safely back to todayKey
  if (state.currentDayKey > todayKey) {
    const cleanedQuests = state.quests.filter(
      (q) => !(q.type === "daily" && q.dueDate > todayKey && q.status !== "completed")
    );
    const hasTodayLog = state.dailyLogs.some((l) => l.dayKey === todayKey);
    const closedDayKey = hasTodayLog ? todayKey : undefined;

    let clamped: CharacterState = {
      ...state,
      currentDayKey: todayKey,
      closedDayKey,
      oathSwornDayKey:
        state.oathSwornDayKey && state.oathSwornDayKey > todayKey
          ? undefined
          : state.oathSwornDayKey,
      quests: cleanedQuests,
    };

    if (closedDayKey !== todayKey) {
      const spawned = spawnDailyQuestsForDay(clamped, todayKey, nowIso, lang);
      if (spawned.quests.length > 0) {
        clamped = {
          ...clamped,
          recentQuestIds: spawned.recentQuestIds,
          quests: [...spawned.quests, ...clamped.quests],
        };
      }
    }

    return { state: clamped, changed: true, summaries: [] };
  }

  // Case 2: Past day(s) -> advance closed day cleanly without double-judging, settle remaining overdue days
  if (state.currentDayKey < todayKey) {
    let current = state;
    const summaries: JudgmentSummary[] = [];

    if (current.closedDayKey === current.currentDayKey) {
      current = advanceClosedDayToNext(current, nowIso, lang);
    }

    if (current.currentDayKey < todayKey) {
      const settled = settleOverdueDays(current, todayKey, nowIso, 120, lang);
      current = settled.state;
      summaries.push(...settled.summaries);
    }

    if (current.closedDayKey && current.closedDayKey < todayKey) {
      current = { ...current, closedDayKey: undefined };
    }

    if (current.currentDayKey === todayKey && current.closedDayKey !== todayKey) {
      const spawned = spawnDailyQuestsForDay(current, todayKey, nowIso, lang);
      if (spawned.quests.length > 0) {
        current = {
          ...current,
          recentQuestIds: spawned.recentQuestIds,
          quests: [...spawned.quests, ...current.quests],
        };
      }
    }

    return { state: current, changed: true, summaries };
  }

  // Case 3: Already on todayKey -> ensure strict no-op unless hygiene/sync is needed
  let current = state;
  let changed = false;

  const hasStrayFutureDailies = current.quests.some(
    (q) => q.type === "daily" && q.dueDate > todayKey && q.status !== "completed"
  );
  if (hasStrayFutureDailies) {
    current = {
      ...current,
      quests: current.quests.filter(
        (q) => !(q.type === "daily" && q.dueDate > todayKey && q.status !== "completed")
      ),
    };
    changed = true;
  }

  const hasTodayLog = current.dailyLogs.some((l) => l.dayKey === todayKey);
  if (hasTodayLog && current.closedDayKey !== todayKey) {
    current = { ...current, closedDayKey: todayKey };
    changed = true;
  }

  if (current.closedDayKey !== todayKey) {
    const hasTodayDailies = current.quests.some(
      (q) => q.type === "daily" && q.dueDate === todayKey
    );
    const hasActiveTemplates = current.dailyTemplates.some(
      (t) => t.chapterIndex <= current.activeChapterIndex
    );
    if (!hasTodayDailies && hasActiveTemplates) {
      const spawned = spawnDailyQuestsForDay(current, todayKey, nowIso, lang);
      if (spawned.quests.length > 0) {
        current = {
          ...current,
          recentQuestIds: spawned.recentQuestIds,
          quests: [...spawned.quests, ...current.quests],
        };
        changed = true;
      }
    }
  }

  return { state: current, changed, summaries: [] };
}

export const selectDailyQuestsForDay = spawnDailyQuestsForDay;
export const rerollQuestForDay = rerollDailyQuest;
