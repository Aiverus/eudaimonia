import type {
  CharacterState,
  ComfortBoundaries,
  DailyLog,
  JudgmentSummary,
  LedgerEvent,
  Quest,
} from "./types";
import { addDaysToDayKey, applyDailyDecay } from "./decay";
import { applySkillXp } from "./xp";

export const INN_REST_TOKEN_CAP = 3;
export const DAYS_PER_INN_REST_TOKEN = 10;

export function swearMorningOath(
  state: CharacterState,
  nowIso: string = new Date().toISOString()
): CharacterState {
  if (state.oathSwornDayKey === state.currentDayKey) {
    return state;
  }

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
        type: "xp_gain",
        dayKey: state.currentDayKey,
        timestamp: nowIso,
        title: "Morning Oath Sworn",
        detail: "Today's mandatory Daily Quests are locked in until Midnight Judgment.",
      },
    ],
  };
}

export function scheduleInnRest(
  state: CharacterState,
  targetDayKey: string,
  nowIso: string = new Date().toISOString()
): { state: CharacterState; error?: string } {
  if (state.innRestTokens <= 0) {
    return { state, error: "You have no Inn Rest Tokens available. Earn 1 per 10 disciplined days." };
  }
  if (targetDayKey < state.currentDayKey) {
    return { state, error: "Inn Rest Tokens must be activated in advance — never retroactively." };
  }
  if (state.innRestScheduledForDayKey === targetDayKey) {
    return { state, error: "An Inn Rest Token is already scheduled for that day." };
  }

  const event: LedgerEvent = {
    id: `evt_rest_use_${targetDayKey}_${Date.now()}`,
    type: "inn_rest_used",
    dayKey: state.currentDayKey,
    timestamp: nowIso,
    title: `Inn Rest Scheduled (${targetDayKey})`,
    detail: "Decay and Midnight Penalties are frozen for this rest day.",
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
  nowIso: string = new Date().toISOString()
): CharacterState {
  const xpMap = { easy: 25, medium: 45, hard: 75 };
  const quest: Quest = {
    id: `q_side_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: "side",
    title: input.title.trim(),
    description: input.description.trim() || "Optional side quest added at the Tavern board.",
    skillId: input.skillId,
    xpReward: xpMap[input.difficulty],
    difficulty: input.difficulty,
    status: "pending",
    dueDate: state.currentDayKey,
    chapterIndex: state.activeChapterIndex,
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
  proof: {
    proofText: string;
    proofUrl?: string;
    proofImageDataUrl?: string;
  },
  nowIso: string = new Date().toISOString()
): { state: CharacterState; events: LedgerEvent[]; error?: string } {
  const quest = state.quests.find((q) => q.id === questId);
  if (!quest) {
    return { state, events: [], error: "Quest not found." };
  }
  if (quest.status === "completed") {
    return { state, events: [], error: "Quest is already completed." };
  }
  if (quest.status === "missed") {
    return { state, events: [], error: "Missed quests are sealed after Midnight Judgment." };
  }

  // Enforce Progression Lock during active Punishment Quest
  if (state.punishmentLocked && (quest.type === "boss" || quest.type === "weekly")) {
    return {
      state,
      events: [],
      error:
        "Main & Boss Quest progression is locked! Complete your active Punishment Trial with proof first.",
    };
  }

  const trimmedProof = proof.proofText.trim();
  if (quest.type === "boss") {
    const hasAttachment = Boolean(proof.proofUrl?.trim() || proof.proofImageDataUrl);
    if (trimmedProof.length < 20 && !hasAttachment) {
      return {
        state,
        events: [],
        error:
          "Boss Quests require deeper proof: write at least 20 characters explaining your deliverable or attach a link/photo.",
      };
    }
  } else if (trimmedProof.length < 6) {
    return {
      state,
      events: [],
      error: "Write a brief 1-line proof note of what you actually did to claim XP.",
    };
  }

  const newEvents: LedgerEvent[] = [];
  let updatedSkills = [...state.skills];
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
      title: `Punishment Trial Cleared: ${quest.title}`,
      detail: "Progression lock lifted. Main and Boss Quests are open once more.",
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
      title: `Boss Defeated: ${quest.title}`,
      detail: trimmedProof.slice(0, 140),
      skillId: quest.skillId,
      xpDelta: quest.xpReward,
    });

    // Advance chapter if all bosses in current chapter are defeated
    const remainingChapterBosses = updatedQuests.filter(
      (q) => q.type === "boss" && q.chapterIndex === state.activeChapterIndex && q.status !== "completed"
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
        const unlocked = chapters.find((c) => c.index === nextIndex);
        newEvents.push({
          id: `evt_ch_unlock_${nextIndex}_${Date.now()}`,
          type: "chapter_unlocked",
          dayKey: state.currentDayKey,
          timestamp: nowIso,
          title: `Chapter ${nextIndex} Unlocked: ${unlocked?.title ?? "Next Arc"}`,
          detail: "Defeating the Chapter Boss opened the next 90-day arc of your 5-year vision.",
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
      events: [...state.events, ...newEvents],
    },
    events: newEvents,
  };
}

export function buildDefaultPunishmentQuest(
  boundaries: ComfortBoundaries,
  missedSkillName: string,
  missedSkillId: string,
  dayKey: string,
  chapterIndex: number,
  nowIso: string = new Date().toISOString()
): Quest {
  const intensityLabel =
    boundaries.intensity === "spartan"
      ? "Spartan"
      : boundaries.intensity === "demanding"
      ? "Demanding"
      : "Focused";

  const pool: Array<{ category: "focus" | "physical" | "social"; title: string; description: string }> = [
    {
      category: "focus",
      title: `Trial of Unbroken Focus (${intensityLabel})`,
      description: `Phone in another room. Complete one uninterrupted ${
        boundaries.intensity === "spartan" ? "90" : boundaries.intensity === "demanding" ? "60" : "45"
      }-minute deep work block dedicated strictly to ${missedSkillName}, then log exact output.`,
    },
    {
      category: "physical",
      title: `Trial of Iron Will (${intensityLabel})`,
      description: `Step away from comfort: complete a ${
        boundaries.intensity === "spartan" ? "35" : boundaries.intensity === "demanding" ? "25" : "20"
      }-minute brisk outdoor run or bodyweight circuit with zero headphones/scrolling, then review ${missedSkillName} for 15 minutes.`,
    },
    {
      category: "social",
      title: `Trial of the Guild Herald (${intensityLabel})`,
      description: `Step out of your comfort zone: message one peer, mentor, or professor sharing a concrete question or piece of work related to ${missedSkillName} and ask for honest feedback.`,
    },
  ];

  const allowed = pool.filter((item) => boundaries[item.category]);
  const chosen = (allowed.length > 0 ? allowed : [pool[0]])[
    Math.abs(dayKey.split("").reduce((a, c) => a + c.charCodeAt(0), 0)) %
      Math.max(1, allowed.length)
  ];

  return {
    id: `q_pun_${dayKey}_${Date.now()}`,
    type: "punishment",
    title: chosen.title,
    description: chosen.description,
    skillId: missedSkillId,
    xpReward: 40,
    difficulty: "hard",
    status: "locked_in",
    dueDate: addDaysToDayKey(dayKey, 1),
    chapterIndex,
    createdAt: nowIso,
  };
}

export function spawnDailyQuestsForDay(
  state: CharacterState,
  targetDayKey: string,
  nowIso: string = new Date().toISOString()
): Quest[] {
  const existingTemplates = new Set(
    state.quests
      .filter((q) => q.type === "daily" && q.dueDate === targetDayKey && q.templateId)
      .map((q) => q.templateId)
  );

  const activeTemplates = state.dailyTemplates.filter(
    (t) => t.chapterIndex <= state.activeChapterIndex
  );

  const newQuests: Quest[] = [];
  for (const tpl of activeTemplates) {
    if (existingTemplates.has(tpl.id)) continue;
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
      createdAt: nowIso,
    });
  }
  return newQuests;
}

/**
 * Executes strict Midnight Judgment for state.currentDayKey and advances to the next calendar day.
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
  nowIso: string = new Date().toISOString()
): { state: CharacterState; summary: JudgmentSummary } {
  const judgedDayKey = state.currentDayKey;
  const nextDayKey = addDaysToDayKey(judgedDayKey, 1);
  const isInnRestDay = state.innRestScheduledForDayKey === judgedDayKey;

  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === judgedDayKey
  );
  const completedToday = state.quests.filter(
    (q) => q.status === "completed" && q.dueDate === judgedDayKey
  );
  const completedMandatory = todaysDailies.filter((q) => q.status === "completed");
  const missedMandatory = todaysDailies.filter((q) => q.status !== "completed");

  const xpEarnedToday = completedToday.reduce((sum, q) => sum + q.xpReward, 0);

  let updatedQuests = state.quests.map((q) => {
    if (q.type === "daily" && q.dueDate === judgedDayKey && q.status !== "completed") {
      return { ...q, status: isInnRestDay ? ("completed" as const) : ("missed" as const) };
    }
    return q;
  });

  // Restore status to pending/closed cleanly for Inn Rest (don't fake-complete, mark missed=0 without XP)
  if (isInnRestDay) {
    updatedQuests = state.quests.filter(
      (q) => !(q.type === "daily" && q.dueDate === judgedDayKey && q.status !== "completed")
    );
  }

  let updatedSkills = state.skills;
  let xpDecayed = 0;
  let deLeveledSkills: string[] = [];
  const newEvents: LedgerEvent[] = [];

  if (!isInnRestDay) {
    const decay = applyDailyDecay(
      state.skills,
      state.activeChapterIndex,
      judgedDayKey,
      nowIso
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
  } else if (missedMandatory.length === 0 && todaysDailies.length > 0) {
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
          title: "Earned 1 Inn Rest Token!",
          detail: "10 disciplined days rewarded with a rest shield for exams or sick days.",
        });
      }
    }
  } else {
    dayStatus = completedMandatory.length > 0 ? "partial" : "missed";
    disciplinedStreak = 0;

    if (missedMandatory.length > 0 && !punishmentLocked) {
      const primaryMissed = missedMandatory[0];
      const missedSkill =
        updatedSkills.find((s) => s.id === primaryMissed.skillId) ?? updatedSkills[0];

      const punQuest: Quest = punishmentOverride
        ? {
            id: `q_pun_${judgedDayKey}_${Date.now()}`,
            type: "punishment",
            title: punishmentOverride.title,
            description: punishmentOverride.description,
            skillId: punishmentOverride.skillId ?? missedSkill?.id ?? primaryMissed.skillId,
            xpReward: 40,
            difficulty: "hard",
            status: "locked_in",
            dueDate: nextDayKey,
            chapterIndex: state.activeChapterIndex,
            createdAt: nowIso,
          }
        : buildDefaultPunishmentQuest(
            state.comfortBoundaries,
            missedSkill?.name ?? "your core craft",
            missedSkill?.id ?? primaryMissed.skillId,
            judgedDayKey,
            state.activeChapterIndex,
            nowIso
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
        title: `Punishment Lock: ${punQuest.title}`,
        detail: `Missed ${missedMandatory.length} mandatory daily quest(s). Main & Boss XP locked until trial is cleared.`,
        skillId: punQuest.skillId,
      });
    }
  }

  const dailyLog: DailyLog = {
    dayKey: judgedDayKey,
    status: dayStatus,
    winNote: reflection?.winNote?.trim() || (isInnRestDay ? "Rested at the Inn." : "Logged at Midnight Judgment."),
    obstacleNote: reflection?.obstacleNote?.trim() || (missedMandatory.length > 0 ? "Missed mandatory dailies before midnight." : "None noted."),
    disciplineRating: Math.max(1, Math.min(5, reflection?.disciplineRating ?? (dayStatus === "disciplined" ? 5 : 2))),
    xpEarned: xpEarnedToday,
    xpDecayed,
    completedCount: completedMandatory.length,
    missedCount: isInnRestDay ? 0 : missedMandatory.length,
    oathSwornAt: state.oathSwornDayKey === judgedDayKey ? nowIso : undefined,
    judgedAt: nowIso,
    verdictNote: reflection?.verdictNote,
  };

  const nextStateBase: CharacterState = {
    ...state,
    currentDayKey: nextDayKey,
    innRestTokens,
    innRestScheduledForDayKey: isInnRestDay ? undefined : state.innRestScheduledForDayKey,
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
    events: [...state.events, ...newEvents],
  };

  const spawnedNextDailies = spawnDailyQuestsForDay(nextStateBase, nextDayKey, nowIso);

  const finalState: CharacterState = {
    ...nextStateBase,
    quests: [...spawnedNextDailies, ...nextStateBase.quests],
  };

  return {
    state: finalState,
    summary: {
      judgedDayKey,
      nextDayKey,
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
