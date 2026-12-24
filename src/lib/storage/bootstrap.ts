import {
  addDaysToDayKey,
  buildServesGoalLabel,
  createDay1Snapshot,
  DEFAULT_REALITY_CALIBRATION,
  getLocalDateKey,
  spawnDailyQuestsForDay,
  type CharacterState,
  type ComfortBoundaries,
  type DailyQuestTemplate,
  type MilestoneTier,
  type PlanTier,
  type PsychProfile,
  type Quest,
  type RealityCalibration,
  type Skill,
  type WorkingStyleProfile,
} from "@/lib/engine";
import type { ForgedBuild } from "@/lib/ai/schemas";
import { generateFallbackBuild } from "@/lib/ai/fallback";
import { getDictionary, interpolate, type Language } from "@/lib/i18n";

export function buildCharacterFromForge(
  params: {
    displayName: string;
    vision5Yr: string;
    currentBaseline: string;
    day1Oath: string;
    comfortBoundaries: ComfortBoundaries;
    forged: ForgedBuild;
    mode?: "guest" | "cloud";
    calibration?: Partial<RealityCalibration>;
    workingStyleProfile?: WorkingStyleProfile;
    planTier?: PlanTier;
    psychProfile?: PsychProfile;
    lang?: Language;
  },
  calibrationOverride?: Partial<RealityCalibration>
): CharacterState {
  const lang: Language = params.lang ?? "en";
  const dict = getDictionary(lang).engine;
  const nowIso = new Date().toISOString();
  const todayKey = getLocalDateKey();

  const skills: Skill[] = params.forged.skills.map((s) => ({
    id: s.id,
    name: s.name,
    icon: s.icon,
    description: s.description,
    primaryAttribute: s.primaryAttribute,
    secondaryAttribute: s.secondaryAttribute,
    level: 1,
    currentXp: 0,
    totalXpEarned: 0,
    decayGraceDays: s.decayGraceDays ?? 3,
    lastPracticedDate: todayKey,
    chapterIndex: s.chapterIndex ?? 1,
  }));

  const chapters = params.forged.chapters.map((ch) => ({
    index: ch.index,
    yearHorizon: ch.yearHorizon,
    title: ch.title,
    subtitle: ch.subtitle,
    theme: ch.theme,
    milestoneSummary: ch.milestoneSummary,
    status: ch.index === 1 ? ("active" as const) : ("locked" as const),
    durationDays: ch.durationDays ?? 90,
    requiredSkillIds: skills
      .filter((s) => s.chapterIndex <= ch.index)
      .map((s) => s.id),
    bossTitle: ch.bossTitle,
    startedAt: ch.index === 1 ? nowIso : undefined,
  }));

  const calibrationInput = params.calibration ?? calibrationOverride;
  const dailyBudget =
    calibrationInput?.dailyBudgetMinutes ?? DEFAULT_REALITY_CALIBRATION.dailyBudgetMinutes;

  const realityCalibration: RealityCalibration = {
    ...DEFAULT_REALITY_CALIBRATION,
    ...calibrationInput,
    dailyBudgetMinutes: dailyBudget,
    weekdayCapacityMinutes: calibrationInput?.weekdayCapacityMinutes ?? dailyBudget,
    weekendCapacityMinutes:
      calibrationInput?.weekendCapacityMinutes ?? Math.min(240, Math.round(dailyBudget * 1.25)),
    domainBaselines: {
      ...DEFAULT_REALITY_CALIBRATION.domainBaselines,
      ...(calibrationInput?.domainBaselines ?? {}),
    },
    constraints:
      calibrationInput?.constraints !== undefined
        ? calibrationInput.constraints.trim()
        : params.comfortBoundaries.exclusions.trim(),
    target90DayOutcome:
      calibrationInput?.target90DayOutcome?.trim() ||
      chapters[0]?.bossTitle ||
      DEFAULT_REALITY_CALIBRATION.target90DayOutcome,
  };

  const chapter1Goal = chapters[0]
    ? interpolate(dict.questContext.servesChapterWithBoss, {
        index: chapters[0].index,
        bossTitle: chapters[0].bossTitle,
      })
    : dict.bootstrap.chapter1FallbackGoal;

  const weeklyQuest: Quest = {
    id: `q_week_${todayKey}`,
    type: "weekly",
    title: params.forged.weeklyChallenge.title,
    description: params.forged.weeklyChallenge.description,
    skillId: params.forged.weeklyChallenge.skillId,
    xpReward: params.forged.weeklyChallenge.xpReward,
    difficulty: "hard",
    status: "pending",
    dueDate: addDaysToDayKey(todayKey, 6),
    chapterIndex: 1,
    tier: 2,
    estimatedMinutes: 60,
    servesGoal: chapter1Goal,
    promptHint: dict.bootstrap.weeklyPromptHint,
    createdAt: nowIso,
  };

  const bossQuests: Quest[] = params.forged.chapters.map((ch) => ({
    id: `q_boss_ch_${ch.index}`,
    type: "boss",
    title: ch.bossTitle,
    description: ch.bossDescription,
    skillId: ch.bossSkillId,
    xpReward: 260 + ch.index * 40,
    difficulty: "boss",
    status: "pending",
    dueDate: addDaysToDayKey(todayKey, ch.index * 90),
    chapterIndex: ch.index,
    tier: Math.min(4, Math.max(1, ch.index)) as MilestoneTier,
    estimatedMinutes: 90,
    servesGoal: interpolate(dict.questContext.servesChapterWithBoss, {
      index: ch.index,
      bossTitle: ch.bossTitle,
    }),
    promptHint: dict.bootstrap.bossPromptHint,
    proofCriteriaTotal: 4,
    createdAt: nowIso,
  }));

  const day1Snapshot = createDay1Snapshot({
    dayKey: todayKey,
    vision5Yr: params.vision5Yr,
    day1Oath: params.day1Oath,
    archetypeClass: params.forged.archetypeClass,
    skills,
    nowIso,
  });

  const draftState: CharacterState = {
    id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    displayName: params.displayName.trim(),
    mode: params.mode ?? "guest",
    createdAt: nowIso,
    currentDayKey: todayKey,
    vision5Yr: params.vision5Yr.trim(),
    currentBaseline: params.currentBaseline.trim(),
    day1Oath: params.day1Oath.trim(),
    archetypeClass: params.forged.archetypeClass,
    archetypeTitle: params.forged.archetypeTitle,
    archetypeBio: params.forged.archetypeBio,
    comfortBoundaries: params.comfortBoundaries,
    realityCalibration,
    ...(params.planTier ? { planTier: params.planTier } : {}),
    ...(params.workingStyleProfile
      ? { workingStyleProfile: params.workingStyleProfile }
      : {}),
    ...(params.psychProfile ? { psychProfile: params.psychProfile } : {}),
    recentQuestIds: {},
    rerollsUsedByDay: {},
    innRestTokens: 1, // Start with 1 emergency token earned at onboarding
    disciplinedStreak: 0,
    bestStreak: 0,
    disciplinedDaysTowardsToken: 0,
    totalDisciplinedDays: 0,
    punishmentLocked: false,
    activeChapterIndex: 1,
    chapters,
    skills,
    dailyTemplates: params.forged.dailyTemplates,
    quests: [weeklyQuest, ...bossQuests],
    dailyLogs: [],
    events: [
      {
        id: `evt_birth_${Date.now()}`,
        type: "chapter_unlocked",
        dayKey: todayKey,
        timestamp: nowIso,
        title: interpolate(dict.bootstrap.birthTitle, {
          archetype: params.forged.archetypeClass,
        }),
        detail: interpolate(dict.bootstrap.birthDetail, {
          chapterTitle: chapters[0]?.title ?? dict.bootstrap.birthChapterFallback,
        }),
      },
    ],
    day1Snapshot,
  };

  // Seed initial Day 1 rotated daily quests with servesGoal, mechanic, tier, estimatedMinutes, promptHint
  const spawned = spawnDailyQuestsForDay(draftState, todayKey, nowIso, lang);

  // Propagate optional questRole from dailyTemplates onto spawned Day 1 quests
  const roleByTemplateId = new Map<string, DailyQuestTemplate["questRole"]>();
  const roleBySkillId = new Map<string, DailyQuestTemplate["questRole"]>();
  for (const tpl of draftState.dailyTemplates) {
    const role = (tpl as DailyQuestTemplate).questRole;
    if (!role) continue;
    roleByTemplateId.set(tpl.id, role);
    if (!roleBySkillId.has(tpl.skillId)) {
      roleBySkillId.set(tpl.skillId, role);
    }
  }

  const spawnedQuestsWithRoles: Quest[] = spawned.quests.map((q) => {
    const questRole =
      (q.templateId ? roleByTemplateId.get(q.templateId) : undefined) ??
      roleBySkillId.get(q.skillId);
    return questRole ? { ...q, questRole } : q;
  });

  return {
    ...draftState,
    recentQuestIds: spawned.recentQuestIds,
    quests: [...spawnedQuestsWithRoles, ...draftState.quests],
  };
}

/**
 * Generates a realistic 14-day veteran sample profile so testers can immediately inspect
 * a populated Growth Log, Then-vs-Now Radar, Heatmap, Reality Calibration, and active Tavern loop.
 */
export function buildSampleVeteranCharacter(lang: Language = "en"): CharacterState {
  const vision =
    "In 5 years I want to be a sharp systems software engineer shipping my own tools, strong enough to run a half-marathon, and fearless sharing my work publicly.";
  const baseline =
    "21-year-old CS junior struggling with late-night scrolling and inconsistent workouts.";
  const oath =
    "No zero days. Make real progress before checking feeds and finish each evening check-in honestly.";
  const forged = generateFallbackBuild(vision, baseline);
  const base = buildCharacterFromForge({
    displayName: "Alex",
    vision5Yr: vision,
    currentBaseline: baseline,
    day1Oath: oath,
    comfortBoundaries: {
      physical: true,
      social: true,
      focus: true,
      intensity: "demanding",
      exclusions: "No late-night outdoor runs past 10pm",
    },
    calibration: {
      dailyBudgetMinutes: 105,
      weekdayCapacityMinutes: 105,
      weekendCapacityMinutes: 150,
      capacityMode: "standard",
      domainBaselines: {
        craft: "intermediate",
        charisma: "beginner",
        vitality: "intermediate",
        intellect: "intermediate",
        willpower: "intermediate",
      },
      constraints: "CS lectures 9am-2pm; gym before 7pm; no outdoor runs past 10pm",
      target90DayOutcome: "Ship v1 CLI tool with 25 active testers & run 10km under 55m",
    },
    forged,
    mode: "guest",
    lang,
  });

  const today = getLocalDateKey();
  const startDay = addDaysToDayKey(today, -14);

  // Override Day 1 snapshot & birth event dates to 14 days ago (zero future dates)
  base.day1Snapshot.dayKey = startDay;
  base.events = base.events.map((evt) =>
    evt.id.startsWith("evt_birth_")
      ? { ...evt, dayKey: startDay, timestamp: `${startDay}T08:00:00.000Z` }
      : evt
  );

  // Give realistic progress across skills (including one slightly rusty skill so decay warning shows)
  base.skills = base.skills.map((s, idx) => {
    if (idx === 0) {
      return {
        ...s,
        level: 4,
        currentXp: 165,
        totalXpEarned: 920,
        lastPracticedDate: addDaysToDayKey(today, -1),
      };
    }
    if (idx === 1) {
      return {
        ...s,
        level: 3,
        currentXp: 120,
        totalXpEarned: 580,
        lastPracticedDate: addDaysToDayKey(today, -1),
      };
    }
    if (idx === 2) {
      return {
        ...s,
        level: 3,
        currentXp: 85,
        totalXpEarned: 510,
        lastPracticedDate: addDaysToDayKey(today, -3), // Rusty!
      };
    }
    if (idx === 3) {
      return {
        ...s,
        level: 2,
        currentXp: 90,
        totalXpEarned: 260,
        lastPracticedDate: addDaysToDayKey(today, -2),
      };
    }
    return { ...s, level: 1, currentXp: 35, totalXpEarned: 35, lastPracticedDate: today };
  });

  base.disciplinedStreak = 5;
  base.bestStreak = 6;
  base.totalDisciplinedDays = 11;
  base.disciplinedDaysTowardsToken = 1;
  base.innRestTokens = 2;

  const sampleStatuses: Array<{
    offset: number;
    status: "disciplined" | "partial" | "missed" | "inn_rest";
    xpEarned: number;
    xpDecayed: number;
    win: string;
    obstacle: string;
    rating: number;
  }> = [
    {
      offset: -14,
      status: "disciplined",
      xpEarned: 135,
      xpDecayed: 0,
      win: "Started my Day 1 journey and finished my first 60m phone-free coding block.",
      obstacle: "Urge to check phone at minute 20.",
      rating: 4,
    },
    {
      offset: -13,
      status: "disciplined",
      xpEarned: 135,
      xpDecayed: 0,
      win: "Completed algorithms drill + 5km jog.",
      obstacle: "Tired after morning lectures.",
      rating: 5,
    },
    {
      offset: -12,
      status: "disciplined",
      xpEarned: 180,
      xpDecayed: 0,
      win: "Built auth flow + hit leg day.",
      obstacle: "Late dinner delayed evening check-in.",
      rating: 5,
    },
    {
      offset: -11,
      status: "disciplined",
      xpEarned: 135,
      xpDecayed: 0,
      win: "Finished weekly build log and sent to friend.",
      obstacle: "Perfectionism before hitting publish.",
      rating: 4,
    },
    {
      offset: -10,
      status: "disciplined",
      xpEarned: 145,
      xpDecayed: 0,
      win: "Refactored storage layer cleanly.",
      obstacle: "Distracted roommate.",
      rating: 4,
    },
    {
      offset: -9,
      status: "disciplined",
      xpEarned: 135,
      xpDecayed: 0,
      win: "6-day streak locked in!",
      obstacle: "Rainy run felt tough.",
      rating: 5,
    },
    {
      offset: -8,
      status: "partial",
      xpEarned: 55,
      xpDecayed: 25,
      win: "Got coding session done before midnight.",
      obstacle: "Skipped workout and reading after gaming too late.",
      rating: 2,
    },
    {
      offset: -7,
      status: "disciplined",
      xpEarned: 175,
      xpDecayed: 0,
      win: "Completed 60m Uninterrupted Focus Recovery Step and unlocked Chapter Milestone!",
      obstacle: "Felt resistance at first, then momentum hit.",
      rating: 5,
    },
    {
      offset: -6,
      status: "inn_rest",
      xpEarned: 0,
      xpDecayed: 0,
      win: "Used a Planned Rest Day ahead of midterm exam.",
      obstacle: "Heavy midterm exam day.",
      rating: 4,
    },
    {
      offset: -5,
      status: "disciplined",
      xpEarned: 135,
      xpDecayed: 0,
      win: "Bounced right back after exams.",
      obstacle: "Low sleep.",
      rating: 4,
    },
    {
      offset: -4,
      status: "disciplined",
      xpEarned: 150,
      xpDecayed: 0,
      win: "Systems Craft reached Level 4!",
      obstacle: "Debugging took longer than planned.",
      rating: 5,
    },
    {
      offset: -3,
      status: "disciplined",
      xpEarned: 135,
      xpDecayed: 0,
      win: "Finished 3 tough tree problems without hints.",
      obstacle: "Skipped gym stretch.",
      rating: 4,
    },
    {
      offset: -2,
      status: "disciplined",
      xpEarned: 135,
      xpDecayed: 0,
      win: "Kept phone in hallway all evening.",
      obstacle: "Tempted to browse YouTube.",
      rating: 5,
    },
    {
      offset: -1,
      status: "disciplined",
      xpEarned: 165,
      xpDecayed: 0,
      win: "Shipped clean UI prototype and drafted capstone docs.",
      obstacle: "Almost forgot evening check-in.",
      rating: 5,
    },
  ];

  base.dailyLogs = sampleStatuses.map((item) => {
    const dk = addDaysToDayKey(today, item.offset);
    return {
      dayKey: dk,
      status: item.status,
      winNote: item.win,
      obstacleNote: item.obstacle,
      disciplineRating: item.rating,
      xpEarned: item.xpEarned,
      xpDecayed: item.xpDecayed,
      completedCount: item.status === "disciplined" ? 3 : item.status === "partial" ? 1 : 0,
      missedCount: item.status === "partial" ? 2 : 0,
      judgedAt: `${dk}T23:55:00.000Z`,
    };
  });

  base.events = [
    ...base.events,
    {
      id: "evt_sample_dec",
      type: "decay",
      dayKey: addDaysToDayKey(today, -8),
      timestamp: `${addDaysToDayKey(today, -8)}T23:59:00.000Z`,
      title: "Physical Stamina slipped (-25 XP)",
      detail: "Skipped workout quests after a couple of late nights.",
      skillId: base.skills[2]?.id,
      xpDelta: -25,
    },
    {
      id: "evt_sample_pun_iss",
      type: "punishment_issued",
      dayKey: addDaysToDayKey(today, -8),
      timestamp: `${addDaysToDayKey(today, -8)}T23:59:10.000Z`,
      title: "Recovery Step Assigned: 60m Uninterrupted Focus Session",
      detail: "Missed 2 daily quests. Milestone claims paused until completed.",
      skillId: base.skills[0]?.id,
    },
    {
      id: "evt_sample_pun_clr",
      type: "punishment_cleared",
      dayKey: addDaysToDayKey(today, -7),
      timestamp: `${addDaysToDayKey(today, -7)}T20:15:00.000Z`,
      title: "Recovery Step Completed: 60m Uninterrupted Focus Session",
      detail: "Completed 60m phone-free focus session and unlocked Chapter Milestones.",
      skillId: base.skills[0]?.id,
      xpDelta: 40,
    },
    {
      id: "evt_sample_lvl",
      type: "level_up",
      dayKey: addDaysToDayKey(today, -4),
      timestamp: `${addDaysToDayKey(today, -4)}T21:40:00.000Z`,
      title: "Systems Craft reached Level 4!",
      detail: "Leveled up from Lv.3 to Lv.4 through daily deep builds.",
      skillId: base.skills[0]?.id,
      levelDelta: 1,
    },
  ];

  // Seed 5 days of rotated historical daily quests + recentQuestIds so adaptive pacing,
  // weekly prerequisites, and anti-repetition rotation work immediately on Today's quests.
  const nonDailyQuests = base.quests.filter((q) => q.type !== "daily");
  const servesGoal = buildServesGoalLabel(base, lang);
  const rustySkillId = base.skills[2]?.id;

  let working: CharacterState = {
    ...base,
    recentQuestIds: {},
    quests: nonDailyQuests,
  };

  const historicalQuests: Quest[] = [];
  for (let offset = -5; offset <= -1; offset += 1) {
    const dk = addDaysToDayKey(today, offset);
    const ts = `${dk}T19:30:00.000Z`;
    const spawnedDay = spawnDailyQuestsForDay(working, dk, ts, lang);
    const finalizedDay = spawnedDay.quests.map((q) => {
      // Keep the rusty skill unpracticed on the last 2 days to match its lastPracticedDate
      const isMissedRusty = offset >= -2 && q.skillId === rustySkillId;
      return {
        ...q,
        servesGoal: q.servesGoal ?? servesGoal,
        status: isMissedRusty ? ("missed" as const) : ("completed" as const),
        proofText: isMissedRusty
          ? undefined
          : `Completed ${q.title} (${q.estimatedMinutes ?? 25}m focused block) and logged concrete notes.`,
        completedAt: isMissedRusty ? undefined : ts,
      };
    });
    historicalQuests.push(...finalizedDay);
    working = {
      ...working,
      recentQuestIds: spawnedDay.recentQuestIds,
      quests: [...finalizedDay, ...working.quests],
    };
  }

  // Spawn fresh, varied, non-repeating rotated daily quests for today (open, pending)
  const spawnedToday = spawnDailyQuestsForDay(working, today, new Date().toISOString(), lang);

  return {
    ...working,
    currentDayKey: today,
    closedDayKey: undefined,
    recentQuestIds: spawnedToday.recentQuestIds,
    quests: [...spawnedToday.quests, ...historicalQuests, ...nonDailyQuests],
  };
}
