import { describe, expect, it } from "vitest";
import {
  addDaysToDayKey,
  analyzeHabitPatterns,
  applyCapacityMode,
  applyDailyDecay,
  applySkillXp,
  completeQuest,
  computeAdaptiveDomainTier,
  computeAttributes,
  computeThenVsNow,
  createDay1Snapshot,
  DAYS_PER_INN_REST_TOKEN,
  DEFAULT_REALITY_CALIBRATION,
  evaluateTimeBudget,
  getBossCriteriaStatus,
  getLocalDateKey,
  getLocalTodayDayKey,
  getSkillStatus,
  getTemplatesForDomain,
  getTodayBudgetMinutes,
  getWeeklyPrerequisiteStatus,
  getWeeklyRecalibrationSuggestions,
  parseDurationMinutesFromTitle,
  QUEST_LIBRARY,
  reconcileToToday,
  rerollDailyQuest,
  runMidnightJudgment,
  scheduleInnRest,
  selectRotatedQuestForSkill,
  settleOverdueDays,
  spawnDailyQuestsForDay,
  swearMorningOath,
  updateRealityCalibration,
  validateDailyProof,
  xpToNextLevel,
} from "./index";
import type { CharacterState, Quest, Skill } from "./types";

const BASE_TODAY = "2026-12-01";
const BASE_NOW_ISO = "2026-12-01T18:00:00.000Z";

function makeBaseSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: "skill_code",
    name: "Systems Coding",
    icon: "code",
    description: "Build real software.",
    primaryAttribute: "craft",
    secondaryAttribute: "intellect",
    level: 1,
    currentXp: 0,
    totalXpEarned: 0,
    decayGraceDays: 3,
    lastPracticedDate: BASE_TODAY,
    chapterIndex: 1,
    ...overrides,
  };
}

function makeBaseState(overrides: Partial<CharacterState> = {}): CharacterState {
  const skill = makeBaseSkill();
  const snapshot = createDay1Snapshot({
    dayKey: BASE_TODAY,
    vision5Yr: "Become a disciplined senior systems engineer and run a marathon.",
    day1Oath: "Show up every single evening.",
    archetypeClass: "Arcane Engineer",
    skills: [skill],
  });

  return {
    id: "char_test",
    displayName: "Traveler",
    mode: "guest",
    createdAt: "2026-12-01T08:00:00.000Z",
    currentDayKey: BASE_TODAY,
    vision5Yr: snapshot.vision5Yr,
    currentBaseline: "CS student balancing lectures and side projects",
    day1Oath: snapshot.day1Oath,
    archetypeClass: "Arcane Engineer",
    archetypeTitle: "Novice Forgemaster",
    archetypeBio: "Builds craft through relentless daily reps.",
    comfortBoundaries: {
      physical: true,
      social: true,
      focus: true,
      intensity: "demanding",
      exclusions: "",
    },
    realityCalibration: { ...DEFAULT_REALITY_CALIBRATION },
    innRestTokens: 1,
    disciplinedStreak: 0,
    bestStreak: 0,
    disciplinedDaysTowardsToken: 0,
    totalDisciplinedDays: 0,
    punishmentLocked: false,
    activeChapterIndex: 1,
    chapters: [
      {
        index: 1,
        yearHorizon: 1,
        title: "The Iron Foundation",
        subtitle: "First 90 Days",
        theme: "Consistency over intensity",
        milestoneSummary: "Ship first portfolio system",
        status: "active",
        durationDays: 90,
        requiredSkillIds: [skill.id],
        bossTitle: "Ship Full-Stack Capstone",
      },
      {
        index: 2,
        yearHorizon: 1,
        title: "Tempering the Blade",
        subtitle: "Days 91-180",
        theme: "Depth & Mastery",
        milestoneSummary: "Land first technical internship",
        status: "locked",
        durationDays: 90,
        requiredSkillIds: [skill.id],
        bossTitle: "Technical Interview Gauntlet",
      },
    ],
    skills: [skill],
    dailyTemplates: [
      {
        id: "tpl_1",
        title: "60m Deep Coding Session",
        description: "Write code with zero distractions.",
        skillId: skill.id,
        xpReward: 50,
        difficulty: "medium",
        chapterIndex: 1,
      },
    ],
    quests: [
      {
        id: "q_day_1",
        templateId: "lib_crf_01",
        type: "daily",
        title: "60m Deep Coding Session",
        description: "Write code with zero distractions.",
        skillId: skill.id,
        xpReward: 50,
        difficulty: "medium",
        status: "pending",
        dueDate: BASE_TODAY,
        chapterIndex: 1,
        mechanic: "execute",
        tier: 1,
        estimatedMinutes: 60,
        servesGoal: "Chapter 1: Ship Full-Stack Capstone",
        createdAt: "2026-12-01T08:00:00.000Z",
      },
      {
        id: "q_boss_1",
        type: "boss",
        title: "Ship Full-Stack Capstone",
        description: "Deploy a production-ready project.",
        skillId: skill.id,
        xpReward: 300,
        difficulty: "boss",
        status: "pending",
        dueDate: "2027-03-01",
        chapterIndex: 1,
        createdAt: "2026-12-01T08:00:00.000Z",
      },
    ],
    dailyLogs: [],
    events: [],
    day1Snapshot: snapshot,
    ...overrides,
  };
}

const VALID_BOSS_PROOF = {
  proofText: "Deployed the full-stack capstone application with CI pipeline and demo walkthrough.",
  proofUrl: "https://example.com/capstone",
  proofOutcomeMetric: "14 active beta users and 99.9% uptime across week 1",
  proofReflection:
    "Shipping weekly smaller milestones eliminated perfectionism and kept architecture simple.",
};

describe("Eudaimonia Pure RPG Engine", () => {
  it("formats local calendar dates via getLocalDateKey without UTC shift", () => {
    expect(getLocalTodayDayKey).toBe(getLocalDateKey);
    const localLateEvening = new Date(2026, 11, 18, 23, 55, 0); // Dec 18, 2026 23:55 local
    expect(getLocalDateKey(localLateEvening)).toBe("2026-12-18");

    const localEarlyMorning = new Date(2026, 0, 5, 0, 5, 0); // Jan 5, 2026 00:05 local
    expect(getLocalDateKey(localEarlyMorning)).toBe("2026-01-05");
  });

  it("levels up skills smoothly and emits level_up events", () => {
    const skill = makeBaseSkill({ level: 1, currentXp: 80 });
    const needed = xpToNextLevel(1); // 100
    expect(needed).toBe(100);

    const res = applySkillXp(skill, 45, BASE_TODAY);
    expect(res.skill.level).toBe(2);
    expect(res.skill.currentXp).toBe(25);
    expect(res.levelsGained).toBe(1);
    expect(res.events.some((e) => e.type === "level_up")).toBe(true);
  });

  it("decays neglected skills and de-levels when XP drops below 0", () => {
    const neglected = makeBaseSkill({
      level: 2,
      currentXp: 10,
      lastPracticedDate: BASE_TODAY,
      decayGraceDays: 3,
    });

    expect(getSkillStatus(neglected, "2026-12-04")).toBe("rusty");
    expect(getSkillStatus(neglected, "2026-12-05")).toBe("decaying");

    const decayed = applyDailyDecay([neglected], 1, "2026-12-05");
    expect(decayed.totalXpDecayed).toBeGreaterThan(0);
    expect(decayed.skills[0].level).toBe(1);
    expect(decayed.deLeveledSkills).toContain("Systems Coding");
    expect(decayed.events.some((e) => e.type === "de_level")).toBe(true);
  });

  it("locks today on Evening Check-In without advancing to tomorrow or spawning tomorrow's quests", () => {
    const state = swearMorningOath(makeBaseState());
    const completed = completeQuest(
      state,
      "q_day_1",
      { proofText: "Implemented API auth middleware and wrote 4 unit tests." },
      BASE_NOW_ISO,
      BASE_TODAY
    ).state;

    const judged = runMidnightJudgment(
      completed,
      {
        winNote: "Shipped auth middleware cleanly",
        obstacleNote: "None",
        disciplineRating: 5,
      },
      undefined,
      BASE_NOW_ISO,
      { todayKey: BASE_TODAY }
    );

    expect(judged.error).toBeUndefined();
    expect(judged.state.currentDayKey).toBe(BASE_TODAY);
    expect(judged.state.closedDayKey).toBe(BASE_TODAY);
    expect(judged.summary.nextDayKey).toBe(BASE_TODAY);
    expect(
      judged.state.quests.some((q) => q.type === "daily" && q.dueDate === "2026-12-02")
    ).toBe(false);

    // Double-closing the same day must be rejected
    const doubleClose = runMidnightJudgment(judged.state, undefined, undefined, BASE_NOW_ISO, {
      todayKey: BASE_TODAY,
    });
    expect(doubleClose.error).toBeDefined();

    // Closing a future day must be rejected
    const futureState = makeBaseState({ currentDayKey: "2026-12-05" });
    const futureClose = runMidnightJudgment(futureState, undefined, undefined, BASE_NOW_ISO, {
      todayKey: BASE_TODAY,
    });
    expect(futureClose.error).toBeDefined();
  });

  it("guards completeQuest against future daily dates and closed-day mutations", () => {
    const futureDaily: Quest = {
      id: "q_future_1",
      type: "daily",
      title: "Tomorrow's Build Block",
      description: "Scheduled for tomorrow.",
      skillId: "skill_code",
      xpReward: 50,
      difficulty: "medium",
      status: "pending",
      dueDate: "2026-12-02",
      chapterIndex: 1,
      createdAt: BASE_NOW_ISO,
    };

    const state = makeBaseState({ quests: [...makeBaseState().quests, futureDaily] });
    const futureAttempt = completeQuest(
      state,
      "q_future_1",
      { proofText: "Tried completing tomorrow's quest early before midnight." },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(futureAttempt.error).toContain("future");

    const closedState = makeBaseState({ closedDayKey: BASE_TODAY });
    const closedAttempt = completeQuest(
      closedState,
      "q_day_1",
      { proofText: "Tried completing a daily quest after closing today." },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(closedAttempt.error).toContain("closed");
  });

  it("clamps persisted future states safely via reconcileToToday without losing history", () => {
    const base = makeBaseState({
      currentDayKey: "2026-12-04", // stale future state from old bug
      dailyLogs: [
        {
          dayKey: "2026-11-30",
          status: "disciplined",
          winNote: "Completed yesterday's coding block cleanly.",
          obstacleNote: "None",
          disciplineRating: 5,
          xpEarned: 50,
          xpDecayed: 0,
          completedCount: 1,
          missedCount: 0,
          judgedAt: "2026-11-30T23:55:00.000Z",
        },
        {
          dayKey: BASE_TODAY,
          status: "disciplined",
          winNote: "Closed today already.",
          obstacleNote: "None",
          disciplineRating: 5,
          xpEarned: 50,
          xpDecayed: 0,
          completedCount: 1,
          missedCount: 0,
          judgedAt: BASE_NOW_ISO,
        },
      ],
      events: [
        {
          id: "evt_past_1",
          type: "xp_gain",
          dayKey: "2026-11-30",
          timestamp: "2026-11-30T19:00:00.000Z",
          title: "+50 XP in Systems Coding",
          detail: "Preserved history",
          xpDelta: 50,
        },
      ],
      quests: [
        {
          ...makeBaseState().quests[0],
          id: "q_completed_past",
          status: "completed",
          dueDate: "2026-11-30",
          proofText: "Shipped clean parser module with full unit test coverage.",
        },
        {
          ...makeBaseState().quests[0],
          id: "q_future_stale",
          status: "pending",
          dueDate: "2026-12-04",
        },
        makeBaseState().quests[1],
      ],
    });

    const reconciled = reconcileToToday(base, BASE_TODAY, BASE_NOW_ISO);
    expect(reconciled.changed).toBe(true);
    expect(reconciled.state.currentDayKey).toBe(BASE_TODAY);
    expect(reconciled.state.closedDayKey).toBe(BASE_TODAY);
    // Uncompleted future daily dropped
    expect(reconciled.state.quests.some((q) => q.id === "q_future_stale")).toBe(false);
    // Past completed quest, logs, and events preserved
    expect(reconciled.state.quests.some((q) => q.id === "q_completed_past")).toBe(true);
    expect(reconciled.state.dailyLogs).toHaveLength(2);
    expect(reconciled.state.events.some((e) => e.id === "evt_past_1")).toBe(true);

    // When today has NO log yet, clamping clears closedDayKey and spawns today's dailies
    const openFuture = makeBaseState({
      currentDayKey: "2026-12-03",
      quests: [
        {
          ...makeBaseState().quests[0],
          id: "q_future_only",
          status: "pending",
          dueDate: "2026-12-03",
        },
        makeBaseState().quests[1],
      ],
    });
    const openReconciled = reconcileToToday(openFuture, BASE_TODAY, BASE_NOW_ISO);
    expect(openReconciled.state.currentDayKey).toBe(BASE_TODAY);
    expect(openReconciled.state.closedDayKey).toBeUndefined();
    expect(
      openReconciled.state.quests.some((q) => q.type === "daily" && q.dueDate === BASE_TODAY)
    ).toBe(true);
  });

  it("rolls over cleanly via reconcileToToday after midnight without double-judging a closed day", () => {
    const base = makeBaseState();
    const completed = completeQuest(
      base,
      "q_day_1",
      { proofText: "Built auth token refresh flow and verified with integration tests." },
      BASE_NOW_ISO,
      BASE_TODAY
    ).state;

    // Close Day 1 in real-time lock mode
    const closed = runMidnightJudgment(
      completed,
      { winNote: "Strong focus", obstacleNote: "None", disciplineRating: 5 },
      undefined,
      BASE_NOW_ISO,
      { todayKey: BASE_TODAY }
    ).state;

    expect(closed.currentDayKey).toBe(BASE_TODAY);
    expect(closed.closedDayKey).toBe(BASE_TODAY);
    expect(closed.disciplinedStreak).toBe(1);
    expect(closed.dailyLogs).toHaveLength(1);

    // Same day reconcile is a strict no-op
    const sameDay = reconcileToToday(closed, BASE_TODAY, BASE_NOW_ISO);
    expect(sameDay.changed).toBe(false);

    // Midnight passes -> 2026-12-02
    const rolled = reconcileToToday(closed, "2026-12-02", "2026-12-02T00:05:00.000Z");
    expect(rolled.changed).toBe(true);
    expect(rolled.summaries).toHaveLength(0); // Day 1 was already judged, no double-judging!
    expect(rolled.state.currentDayKey).toBe("2026-12-02");
    expect(rolled.state.closedDayKey).toBeUndefined();
    expect(rolled.state.disciplinedStreak).toBe(1);
    expect(rolled.state.dailyLogs).toHaveLength(1);

    const day2Dailies = rolled.state.quests.filter(
      (q) => q.type === "daily" && q.dueDate === "2026-12-02"
    );
    expect(day2Dailies.length).toBe(1);
    expect(day2Dailies[0].servesGoal).toBe("Chapter 1: Ship Full-Stack Capstone");
    expect(day2Dailies[0].mechanic).toBeDefined();
    expect(day2Dailies[0].estimatedMinutes).toBeGreaterThan(0);
  });

  it("enforces tiered proof validation for Daily, Weekly Stretch, and 90-Day Chapter Boss quests", () => {
    // 1. Daily proof anti-filler & >=15 char guard
    for (const filler of [
      "ok",
      "done",
      "did it",
      "completed",
      "finished",
      "yes",
      "good",
      "nice",
      "aaaaaaaaaaaaaaa",
      "done finished completed",
    ]) {
      expect(validateDailyProof(filler).valid).toBe(false);
    }

    const state = swearMorningOath(makeBaseState({ totalDisciplinedDays: 5 }));
    const badDaily = completeQuest(
      state,
      "q_day_1",
      { proofText: "done" },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(badDaily.error).toBeDefined();

    const goodDaily = completeQuest(
      state,
      "q_day_1",
      { proofText: "Implemented API auth middleware and wrote 4 unit tests." },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(goodDaily.error).toBeUndefined();
    expect(goodDaily.state.skills[0].currentXp).toBe(50);

    // 2. Weekly Stretch prerequisite + measurable outcome
    const weeklyQuest: Quest = {
      id: "q_week_1",
      type: "weekly",
      title: "Ship Weekly Build Log",
      description: "Publish weekly summary.",
      skillId: "skill_code",
      xpReward: 110,
      difficulty: "hard",
      status: "pending",
      dueDate: "2026-12-07",
      chapterIndex: 1,
      createdAt: BASE_NOW_ISO,
    };
    const withWeekly: CharacterState = {
      ...goodDaily.state,
      quests: [...goodDaily.state.quests, weeklyQuest],
    };

    const prereq = getWeeklyPrerequisiteStatus(withWeekly, weeklyQuest);
    expect(prereq.requiredCount).toBe(5);
    expect(prereq.completedCount).toBe(1);
    expect(prereq.met).toBe(false);

    // Blocked when prereq unmet and no override
    const weeklyNoPrereq = completeQuest(
      withWeekly,
      "q_week_1",
      {
        proofText: "Published weekly engineering log covering auth refactor.",
        proofOutcomeMetric: "1,100 words published with 6 peer comments",
      },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(weeklyNoPrereq.error).toContain("prerequisite");

    // Blocked when measurable outcome missing even with override
    const weeklyNoMetric = completeQuest(
      withWeekly,
      "q_week_1",
      {
        proofText: "Published weekly engineering log covering auth refactor.",
        proofPrerequisiteOverride: "First week onboarding sprint, shipped full milestone early.",
        proofOutcomeMetric: "good",
      },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(weeklyNoMetric.error).toContain("measurable");

    // Succeeds with valid override + metric + summary
    const weeklyOk = completeQuest(
      withWeekly,
      "q_week_1",
      {
        proofText: "Published weekly engineering log covering auth refactor.",
        proofPrerequisiteOverride: "First week onboarding sprint, shipped full milestone early.",
        proofOutcomeMetric: "1,100 words published with 6 peer comments",
      },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(weeklyOk.error).toBeUndefined();

    // 3. Boss 4-criteria checklist
    const bossQuest = weeklyOk.state.quests.find((q) => q.id === "q_boss_1")!;
    const partialBossStatus = getBossCriteriaStatus(weeklyOk.state, bossQuest, {
      proofText: "done boss",
    });
    expect(partialBossStatus.totalCount).toBe(4);
    expect(partialBossStatus.metCount).toBe(1); // prerequisites met via totalDisciplinedDays: 5
    expect(partialBossStatus.allMet).toBe(false);

    const badBoss = completeQuest(
      weeklyOk.state,
      "q_boss_1",
      { proofText: "done boss" },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(badBoss.error).toContain("4 criteria");

    const fullBossStatus = getBossCriteriaStatus(weeklyOk.state, bossQuest, VALID_BOSS_PROOF);
    expect(fullBossStatus.metCount).toBe(4);
    expect(fullBossStatus.allMet).toBe(true);

    const goodBoss = completeQuest(
      weeklyOk.state,
      "q_boss_1",
      VALID_BOSS_PROOF,
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(goodBoss.error).toBeUndefined();
    expect(goodBoss.state.activeChapterIndex).toBe(2);
    expect(goodBoss.state.chapters[1].status).toBe("active");
    expect(
      goodBoss.state.quests.find((q) => q.id === "q_boss_1")?.proofCriteriaMet
    ).toBe(4);
  });

  it("locks Main/Boss quests on missed Midnight Judgment until Punishment Trial is cleared", () => {
    const state = swearMorningOath(makeBaseState({ totalDisciplinedDays: 5 }));
    const judged = runMidnightJudgment(
      state,
      {
        winNote: "Studied a bit",
        obstacleNote: "Procrastinated scrolling",
        disciplineRating: 2,
      },
      undefined,
      BASE_NOW_ISO,
      { todayKey: BASE_TODAY }
    );

    expect(judged.summary.punishmentTriggered).toBe(true);
    expect(judged.state.punishmentLocked).toBe(true);
    expect(judged.state.activePunishmentQuestId).toBeDefined();
    expect(judged.state.currentDayKey).toBe(BASE_TODAY);
    expect(judged.state.closedDayKey).toBe(BASE_TODAY);

    const blockedBoss = completeQuest(
      judged.state,
      "q_boss_1",
      VALID_BOSS_PROOF,
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(blockedBoss.error).toContain("locked");

    const cleared = completeQuest(
      judged.state,
      judged.state.activePunishmentQuestId!,
      {
        proofText: "Completed 60m phone-free deep coding block and documented architecture notes.",
      },
      BASE_NOW_ISO,
      BASE_TODAY
    );
    expect(cleared.error).toBeUndefined();
    expect(cleared.state.punishmentLocked).toBe(false);
    expect(cleared.state.activePunishmentQuestId).toBeUndefined();
  });

  it("earns Inn Rest Tokens after 10 disciplined days and freezes penalties when scheduled in advance", () => {
    const state = makeBaseState({
      innRestTokens: 0,
      disciplinedDaysTowardsToken: DAYS_PER_INN_REST_TOKEN - 1,
    });
    const completed = completeQuest(
      state,
      "q_day_1",
      { proofText: "Finished 60m coding session cleanly and pushed PR." },
      BASE_NOW_ISO,
      BASE_TODAY
    ).state;

    const judged = runMidnightJudgment(
      completed,
      {
        winNote: "Crushed my session",
        obstacleNote: "None",
        disciplineRating: 5,
      },
      undefined,
      BASE_NOW_ISO,
      { todayKey: BASE_TODAY }
    );
    expect(judged.summary.innRestEarned).toBe(true);
    expect(judged.state.innRestTokens).toBe(1);

    // Roll over to 2026-12-02
    const day2 = reconcileToToday(judged.state, "2026-12-02", "2026-12-02T08:00:00.000Z").state;

    // Reject retroactive Inn Rest
    const retroactive = scheduleInnRest(day2, BASE_TODAY);
    expect(retroactive.error).toBeDefined();

    // Schedule Inn Rest for today (2026-12-02) before midnight
    const scheduled = scheduleInnRest(day2, "2026-12-02");
    expect(scheduled.error).toBeUndefined();
    expect(scheduled.state.innRestTokens).toBe(0);

    // Midnight judgment on Inn Rest day preserves streak & avoids punishment even with 0 quests done
    const restDayJudged = runMidnightJudgment(
      scheduled.state,
      undefined,
      undefined,
      "2026-12-02T23:50:00.000Z",
      { todayKey: "2026-12-02" }
    );
    expect(restDayJudged.summary.innRestProtected).toBe(true);
    expect(restDayJudged.summary.punishmentTriggered).toBe(false);
    expect(restDayJudged.state.disciplinedStreak).toBe(1);
  });

  it("rotates daily quests across 7 consecutive days with zero template repeats and no consecutive same mechanic", () => {
    // Verify rich seeded pools across all 5 attribute domains
    expect(getTemplatesForDomain("charisma").length).toBe(12);
    expect(getTemplatesForDomain("craft").length).toBe(10);
    expect(getTemplatesForDomain("vitality").length).toBe(10);
    expect(getTemplatesForDomain("intellect").length).toBe(10);
    expect(getTemplatesForDomain("willpower").length).toBe(10);
    expect(QUEST_LIBRARY.length).toBe(52);

    const charismaSkill = makeBaseSkill({
      id: "skill_outreach",
      name: "Rhetoric & Outreach",
      primaryAttribute: "charisma",
    });
    const vitalitySkill = makeBaseSkill({
      id: "skill_vitality",
      name: "Commander Vitality",
      primaryAttribute: "vitality",
    });

    let state = makeBaseState({
      skills: [makeBaseSkill(), charismaSkill, vitalitySkill],
      dailyTemplates: [
        {
          id: "tpl_craft",
          title: "Craft Daily",
          description: "Build",
          skillId: "skill_code",
          xpReward: 50,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_cha",
          title: "Outreach Daily",
          description: "Connect",
          skillId: "skill_outreach",
          xpReward: 45,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_vit",
          title: "Vitality Daily",
          description: "Train",
          skillId: "skill_vitality",
          xpReward: 40,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      quests: [makeBaseState().quests[1]],
      realityCalibration: {
        ...DEFAULT_REALITY_CALIBRATION,
        constraints: "college campus evenings",
      },
    });

    const seenTemplatesByDomain: Record<string, string[]> = {
      craft: [],
      charisma: [],
      vitality: [],
    };
    const seenMechanicsByDomain: Record<string, string[]> = {
      craft: [],
      charisma: [],
      vitality: [],
    };

    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      const dayKey = addDaysToDayKey(BASE_TODAY, dayOffset);
      const spawned = spawnDailyQuestsForDay(
        { ...state, currentDayKey: dayKey },
        dayKey,
        `${dayKey}T08:00:00.000Z`
      );
      expect(spawned.quests).toHaveLength(3);

      for (const q of spawned.quests) {
        expect(q.servesGoal).toBe("Chapter 1: Ship Full-Stack Capstone");
        expect(q.description).not.toContain("{project}");
        expect(q.description).not.toContain("{skill}");
        expect(q.description).not.toContain("{setting}");

        const skill = state.skills.find((s) => s.id === q.skillId)!;
        const domain = skill.primaryAttribute;
        seenTemplatesByDomain[domain].push(q.templateId!);
        seenMechanicsByDomain[domain].push(q.mechanic!);
      }

      state = {
        ...state,
        currentDayKey: dayKey,
        recentQuestIds: spawned.recentQuestIds,
        quests: [...spawned.quests, ...state.quests],
      };
    }

    // Zero repeated templates in 7 days for every domain
    for (const domain of ["craft", "charisma", "vitality"] as const) {
      const uniqueTemplates = new Set(seenTemplatesByDomain[domain]);
      expect(uniqueTemplates.size).toBe(7);

      // No consecutive days with the exact same mechanic
      const mechs = seenMechanicsByDomain[domain];
      for (let i = 1; i < mechs.length; i += 1) {
        expect(mechs[i]).not.toBe(mechs[i - 1]);
      }
    }
  });

  it("enforces the 1x per quest per day reroll limit and swaps to a fresh template", () => {
    const state = makeBaseState();
    const initialQuest = state.quests.find((q) => q.id === "q_day_1")!;

    const firstReroll = rerollDailyQuest(state, "q_day_1", BASE_TODAY, BASE_NOW_ISO);
    expect(firstReroll.error).toBeUndefined();

    const swapped = firstReroll.state.quests.find((q) => q.id === "q_day_1")!;
    expect(swapped.rerolled).toBe(true);
    expect(swapped.templateId).not.toBe(initialQuest.templateId);
    expect(swapped.mechanic).not.toBe(initialQuest.mechanic);
    expect(firstReroll.state.rerollsUsedByDay?.[BASE_TODAY]).toContain("q_day_1");

    // Second reroll on the same quest on the same day must be rejected
    const secondReroll = rerollDailyQuest(firstReroll.state, "q_day_1", BASE_TODAY, BASE_NOW_ISO);
    expect(secondReroll.error).toContain("already been rerolled");

    // Rerolling on a closed day must be rejected
    const closedReroll = rerollDailyQuest(
      { ...state, closedDayKey: BASE_TODAY },
      "q_day_1",
      BASE_TODAY,
      BASE_NOW_ISO
    );
    expect(closedReroll.error).toContain("closed");
  });

  it("evaluates time budgets, scales Light/Standard/Deep modes safely, and surfaces weekly recalibration", () => {
    // 2026-12-01 is Tuesday (weekday); 2026-12-05 is Saturday (weekend)
    const cal = {
      ...DEFAULT_REALITY_CALIBRATION,
      dailyBudgetMinutes: 60,
      weekdayCapacityMinutes: 60,
      weekendCapacityMinutes: 120,
    };
    expect(getTodayBudgetMinutes(cal, "2026-12-01")).toBe(60);
    expect(getTodayBudgetMinutes(cal, "2026-12-05")).toBe(120);

    const state = makeBaseState({
      disciplinedStreak: 4,
      realityCalibration: cal,
      quests: [
        {
          ...makeBaseState().quests[0],
          id: "q_d_1",
          title: "60m Uninterrupted Build Block",
          estimatedMinutes: 60,
        },
        {
          ...makeBaseState().quests[0],
          id: "q_d_2",
          title: "35m Strength or Resistance Circuit",
          estimatedMinutes: 35,
        },
      ],
    });

    const overEval = evaluateTimeBudget(state, BASE_TODAY);
    expect(overEval.totalMinutes).toBe(95);
    expect(overEval.budgetMinutes).toBe(60);
    expect(overEval.overBudget).toBe(true);
    expect(overEval.overByMinutes).toBe(35);

    // Apply Light mode (0.7x) -> shrinks durations & titles without breaking streak
    const lightState = applyCapacityMode(state, "light");
    expect(lightState.disciplinedStreak).toBe(4);
    expect(lightState.realityCalibration?.capacityMode).toBe("light");
    const lightQ1 = lightState.quests.find((q) => q.id === "q_d_1")!;
    expect(lightQ1.estimatedMinutes).toBe(40);
    expect(lightQ1.title).toBe("40m Uninterrupted Build Block");

    // Apply Deep mode (1.25x) -> scales up from recovered base
    const deepState = applyCapacityMode(lightState, "deep");
    const deepQ1 = deepState.quests.find((q) => q.id === "q_d_1")!;
    expect(deepQ1.estimatedMinutes).toBe(75);
    expect(deepQ1.title).toBe("75m Uninterrupted Build Block");

    // Update calibration patch merges cleanly
    const updatedCal = updateRealityCalibration(state, {
      dailyBudgetMinutes: 90,
      constraints: "Busy exam week",
      target90DayOutcome: "Ship v1 with 20 beta users",
    });
    expect(updatedCal.realityCalibration?.dailyBudgetMinutes).toBe(90);
    expect(updatedCal.realityCalibration?.constraints).toBe("Busy exam week");

    // Weekly recalibration flags domains missed 3+ times
    const missedQuests: Quest[] = [-3, -2, -1].map((offset, idx) => ({
      ...makeBaseState().quests[0],
      id: `q_missed_${idx}`,
      status: "missed",
      dueDate: addDaysToDayKey(BASE_TODAY, offset),
    }));
    const strugglingState = makeBaseState({
      quests: [...makeBaseState().quests, ...missedQuests],
      dailyLogs: [
        {
          dayKey: "2026-11-28",
          status: "missed",
          winNote: "Tried",
          obstacleNote: "Exhausted after late work shift",
          disciplineRating: 2,
          xpEarned: 0,
          xpDecayed: 15,
          completedCount: 0,
          missedCount: 1,
          judgedAt: "2026-11-28T23:55:00.000Z",
        },
        {
          dayKey: "2026-11-29",
          status: "missed",
          winNote: "Tried",
          obstacleNote: "Overbooked evening schedule",
          disciplineRating: 2,
          xpEarned: 0,
          xpDecayed: 15,
          completedCount: 0,
          missedCount: 1,
          judgedAt: "2026-11-29T23:55:00.000Z",
        },
      ],
    });

    const suggestions = getWeeklyRecalibrationSuggestions(strugglingState);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions[0].skillId).toBe("skill_code");
    expect(suggestions[0].missedCount).toBe(3);
    expect(suggestions[0].recommendedMode).toBe("light");
  });

  it("computes adaptive domain tiers and scales XP & duration by tier", () => {
    const highRateQuests: Quest[] = [-5, -4, -3, -2, -1].map((offset, idx) => ({
      ...makeBaseState().quests[0],
      id: `q_done_${idx}`,
      status: "completed",
      dueDate: addDaysToDayKey(BASE_TODAY, offset),
    }));
    const highState = makeBaseState({
      skills: [makeBaseSkill({ level: 3 })], // baseTier 2
      quests: [...makeBaseState().quests, ...highRateQuests],
    });
    const promoted = computeAdaptiveDomainTier(highState, "skill_code");
    expect(promoted.trailing7DayRate).toBe(100);
    expect(promoted.recommendation).toBe("promote");
    expect(promoted.tier).toBe(3);
    expect(promoted.tierLabel).toBe("Output");

    const lowRateQuests: Quest[] = [-4, -3, -2, -1].map((offset, idx) => ({
      ...makeBaseState().quests[0],
      id: `q_miss_${idx}`,
      status: idx === 0 ? "completed" : "missed", // 25% rate
      dueDate: addDaysToDayKey(BASE_TODAY, offset),
    }));
    const lowState = makeBaseState({
      skills: [makeBaseSkill({ level: 5 })], // baseTier 3
      quests: [...makeBaseState().quests, ...lowRateQuests],
    });
    const recalibrated = computeAdaptiveDomainTier(lowState, "skill_code");
    expect(recalibrated.trailing7DayRate).toBe(25);
    expect(recalibrated.recommendation).toBe("recalibrate");
    expect(recalibrated.tier).toBe(2);

    // Verify rotated quest XP scales higher at Tier 3 than Tier 1
    const tier1Quest = selectRotatedQuestForSkill(
      makeBaseState(),
      makeBaseSkill({ level: 1 }),
      BASE_TODAY,
      [],
      { preferredTier: 1 }
    );
    const tier3Quest = selectRotatedQuestForSkill(
      makeBaseState(),
      makeBaseSkill({ level: 5 }),
      BASE_TODAY,
      [],
      { preferredTier: 3 }
    );
    expect(tier3Quest.xpReward).toBeGreaterThanOrEqual(tier1Quest.xpReward);
  });

  it("computes Then vs. Now comparison cleanly from Day 1 snapshot", () => {
    const base = makeBaseState({ totalDisciplinedDays: 5 });
    const afterXp = completeQuest(
      base,
      "q_boss_1",
      VALID_BOSS_PROOF,
      BASE_NOW_ISO,
      BASE_TODAY
    ).state;
    const comparison = computeThenVsNow(afterXp);
    const attrsNow = computeAttributes(
      afterXp.skills,
      afterXp.disciplinedStreak,
      afterXp.totalDisciplinedDays
    );

    expect(comparison.bossesDefeated).toBe(1);
    expect(comparison.totalXpEarned).toBe(300);
    expect(attrsNow.craft).toBeGreaterThan(base.day1Snapshot.attributes.craft);
  });

  it("detects obstacle trigger patterns and vision alignment skew", () => {
    const state = makeBaseState({
      skills: [
        makeBaseSkill({ id: "skill_code", name: "Systems Coding", totalXpEarned: 800 }),
        makeBaseSkill({
          id: "skill_fit",
          name: "Fitness",
          primaryAttribute: "vitality",
          totalXpEarned: 50,
        }),
      ],
      dailyLogs: [
        {
          dayKey: "2026-12-01",
          status: "disciplined",
          winNote: "Coded 60m",
          obstacleNote: "None",
          disciplineRating: 5,
          xpEarned: 100,
          xpDecayed: 0,
          completedCount: 3,
          missedCount: 0,
          judgedAt: "2026-12-01T23:55:00Z",
        },
        {
          dayKey: "2026-12-02",
          status: "partial",
          winNote: "Did half",
          obstacleNote: "Late-night scrolling on phone killed momentum",
          disciplineRating: 2,
          xpEarned: 40,
          xpDecayed: 0,
          completedCount: 1,
          missedCount: 2,
          judgedAt: "2026-12-02T23:55:00Z",
        },
        {
          dayKey: "2026-12-03",
          status: "missed",
          winNote: "Tried",
          obstacleNote: "Stuck watching YouTube and scrolling feeds",
          disciplineRating: 1,
          xpEarned: 0,
          xpDecayed: 20,
          completedCount: 0,
          missedCount: 3,
          judgedAt: "2026-12-03T23:55:00Z",
        },
      ],
    });

    const report = analyzeHabitPatterns(state);
    expect(report.hasEnoughData).toBe(true);
    expect(report.insights.find((i) => i.category === "trigger")?.headline).toContain(
      "scrolling"
    );
    expect(report.insights.find((i) => i.category === "alignment")?.tone).toBe("warning");
    expect(report.insights.every((i) => i.adjustment.length > 10)).toBe(true);
  });

  it("does not decay skills that have no quest to practice them", () => {
    const state = makeBaseState({
      skills: [
        makeBaseSkill(),
        makeBaseSkill({
          id: "skill_idle",
          name: "Untrainable",
          level: 2,
          currentXp: 50,
          lastPracticedDate: "2026-11-01",
        }),
      ],
    });
    const judged = runMidnightJudgment(state, undefined, undefined, BASE_NOW_ISO, {
      todayKey: BASE_TODAY,
    });
    const idle = judged.state.skills.find((s) => s.id === "skill_idle")!;
    expect(idle.level).toBe(2);
    expect(idle.currentXp).toBe(50);
  });

  it("a Rest Shield day freezes the decay clock", () => {
    const state = makeBaseState({
      innRestScheduledForDayKey: BASE_TODAY,
      skills: [makeBaseSkill({ level: 2, currentXp: 80, lastPracticedDate: "2026-11-28" })],
    });
    const judged = runMidnightJudgment(state, undefined, undefined, BASE_NOW_ISO, {
      todayKey: BASE_TODAY,
    });
    expect(judged.summary.xpDecayed).toBe(0);
    expect(judged.state.skills[0].lastPracticedDate).toBe("2026-11-29");
    expect(judged.state.innRestScheduledForDayKey).toBeUndefined();
  });

  it("refuses to schedule a second Rest Shield while one is pending", () => {
    const state = makeBaseState({ innRestTokens: 2 });
    const first = scheduleInnRest(state, "2026-12-02");
    expect(first.error).toBeUndefined();
    const second = scheduleInnRest(first.state, "2026-12-03");
    expect(second.error).toContain("already scheduled");
    expect(second.state.innRestTokens).toBe(1);
  });

  it("counts Boss/Weekly XP in the day's earned total", () => {
    const state = makeBaseState({ totalDisciplinedDays: 5 });
    const withBoss = completeQuest(
      state,
      "q_boss_1",
      VALID_BOSS_PROOF,
      BASE_NOW_ISO,
      BASE_TODAY
    ).state;
    const judged = runMidnightJudgment(withBoss, undefined, undefined, BASE_NOW_ISO, {
      todayKey: BASE_TODAY,
    });
    expect(judged.summary.xpEarnedToday).toBe(300);
  });

  it("renews the weekly challenge once its week has elapsed on rollover", () => {
    const weekly: Quest = {
      id: "q_week_old",
      type: "weekly",
      title: "Weekly stretch",
      description: "Do a hard thing",
      skillId: "skill_code",
      xpReward: 110,
      difficulty: "hard",
      status: "pending",
      dueDate: BASE_TODAY,
      chapterIndex: 1,
      createdAt: "2026-11-25T00:00:00.000Z",
    };
    const base = makeBaseState();
    const state = { ...base, quests: [...base.quests, weekly] };
    const closed = runMidnightJudgment(state, undefined, undefined, BASE_NOW_ISO, {
      todayKey: BASE_TODAY,
    }).state;
    const rolled = reconcileToToday(closed, "2026-12-02", "2026-12-02T00:01:00.000Z").state;
    const weeklies = rolled.quests.filter((q) => q.type === "weekly");
    expect(weeklies.find((q) => q.id === "q_week_old")?.status).toBe("missed");
    const fresh = weeklies.find((q) => q.id === "q_week_2026-12-02");
    expect(fresh?.status).toBe("pending");
    expect(fresh?.dueDate).toBe("2026-12-08");
  });

  it("unlocking a chapter resets new skills' decay clock and adds a daily for them", () => {
    const state = makeBaseState({
      totalDisciplinedDays: 5,
      skills: [
        makeBaseSkill(),
        makeBaseSkill({
          id: "skill_focus",
          name: "Monk Focus",
          chapterIndex: 2,
          lastPracticedDate: "2026-06-01",
        }),
      ],
    });
    const after = completeQuest(
      state,
      "q_boss_1",
      VALID_BOSS_PROOF,
      BASE_NOW_ISO,
      BASE_TODAY
    ).state;
    expect(after.activeChapterIndex).toBe(2);
    const focus = after.skills.find((s) => s.id === "skill_focus")!;
    expect(focus.lastPracticedDate).toBe(BASE_TODAY);
    expect(after.dailyTemplates.some((t) => t.skillId === "skill_focus")).toBe(true);
  });

  it("auto-settles overdue days, with a penalty-free first day", () => {
    const state = makeBaseState();
    const { state: settled, summaries } = settleOverdueDays(state, "2026-12-04");
    expect(summaries).toHaveLength(3);
    expect(summaries[0].innRestProtected).toBe(true); // Day 1 grace
    expect(summaries[0].punishmentTriggered).toBe(false);
    expect(summaries[1].punishmentTriggered).toBe(true); // Day 2 missed
    expect(settled.currentDayKey).toBe("2026-12-04");
    expect(settled.punishmentLocked).toBe(true);
  });

  it("BUG-05 & BUG-36: does not decay rusty skills at idleDays === decayGraceDays and reports exact XP lost on de-level", () => {
    const skill = makeBaseSkill({
      level: 2,
      currentXp: 10,
      lastPracticedDate: BASE_TODAY,
      decayGraceDays: 3,
    });

    // idleDays === 3 === decayGraceDays ("rusty") -> 0 XP decayed
    expect(getSkillStatus(skill, "2026-12-04")).toBe("rusty");
    const atGrace = applyDailyDecay([skill], 1, "2026-12-04");
    expect(atGrace.totalXpDecayed).toBe(0);
    expect(atGrace.events).toHaveLength(0);
    expect(atGrace.skills[0].level).toBe(2);
    expect(atGrace.skills[0].currentXp).toBe(10);

    // idleDays === 4 > decayGraceDays ("decaying") -> de-levels to Level 1 with exact XP delta
    const pastGrace = applyDailyDecay([skill], 1, "2026-12-05");
    const nextLevel = 1;
    const expectedNextXp = Math.round(xpToNextLevel(nextLevel) * 0.75); // 75
    const expectedActualLoss = skill.currentXp + (xpToNextLevel(nextLevel) - expectedNextXp); // 10 + 25 = 35

    expect(pastGrace.skills[0].level).toBe(nextLevel);
    expect(pastGrace.skills[0].currentXp).toBe(expectedNextXp);
    expect(pastGrace.totalXpDecayed).toBe(expectedActualLoss);
    const decayEvent = pastGrace.events.find((e) => e.type === "decay");
    expect(decayEvent?.xpDelta).toBe(-expectedActualLoss);
    expect(decayEvent?.title).toContain(`-${expectedActualLoss} XP`);
  });

  it("BUG-10: bulk-settles >120-day gaps cleanly so currentDayKey and spawned dailies align with todayKey", () => {
    const state = makeBaseState({
      disciplinedStreak: 12,
      skills: [makeBaseSkill({ level: 3, currentXp: 40, lastPracticedDate: BASE_TODAY })],
    });

    const farFutureToday = addDaysToDayKey(BASE_TODAY, 200); // 200-day gap (> 120)
    const reconciled = reconcileToToday(state, farFutureToday, `${farFutureToday}T09:00:00.000Z`);

    expect(reconciled.changed).toBe(true);
    expect(reconciled.state.currentDayKey).toBe(farFutureToday);
    expect(reconciled.state.closedDayKey).toBeUndefined();
    expect(reconciled.state.disciplinedStreak).toBe(0);

    const todayDailies = reconciled.state.quests.filter(
      (q) => q.type === "daily" && q.dueDate === farFutureToday
    );
    expect(todayDailies.length).toBe(1);
    expect(todayDailies[0].dueDate).toBe(reconciled.state.currentDayKey);
    // Did not allocate 200 days of per-day quests/events
    expect(reconciled.state.quests.length).toBeLessThan(20);
    expect(reconciled.state.events.length).toBeLessThan(20);
    // Skill decayed during the extended absence
    expect(reconciled.state.skills[0].level).toBe(1);
    expect(reconciled.state.skills[0].currentXp).toBe(0);
  });

  it("BUG-12: preserves streak for completed Day 1 without evening check-in and retains future Rest Shields", () => {
    const base = makeBaseState({ innRestTokens: 1 });
    const withFutureShield = scheduleInnRest(base, "2026-12-03").state;
    const completedDay1 = completeQuest(
      withFutureShield,
      "q_day_1",
      { proofText: "Completed full 60m systems coding session with unit tests." },
      BASE_NOW_ISO,
      BASE_TODAY
    ).state;

    // Midnight passes without manual evening check-in
    const settled = settleOverdueDays(completedDay1, "2026-12-02", "2026-12-02T08:00:00.000Z");
    expect(settled.summaries).toHaveLength(1);
    expect(settled.summaries[0].dayStatus).toBe("disciplined");
    expect(settled.summaries[0].innRestProtected).toBe(false);
    expect(settled.state.disciplinedStreak).toBe(1);
    expect(settled.state.totalDisciplinedDays).toBe(1);
    // Future shield scheduled for 2026-12-03 must remain intact
    expect(settled.state.innRestScheduledForDayKey).toBe("2026-12-03");
  });

  it("BUG-09: rejects completeQuest on closed-day daily quests even after local midnight passes", () => {
    const closedYesterday = makeBaseState({
      currentDayKey: BASE_TODAY,
      closedDayKey: BASE_TODAY,
    });
    // Local clock is now tomorrow (2026-12-02), before reconcileToToday has run
    const attempt = completeQuest(
      closedYesterday,
      "q_day_1",
      { proofText: "Trying to log yesterday's daily quest after midnight on a closed day." },
      "2026-12-02T00:05:00.000Z",
      "2026-12-02"
    );
    expect(attempt.error).toContain("closed");
  });

  it("BUG-13: accepts concrete Unicode (Vietnamese & Japanese) daily proof notes", () => {
    const vnProof = validateDailyProof("Hoàn thành bài tập thuật toán và viết unit test đầy đủ.");
    expect(vnProof.valid).toBe(true);

    const jpProof = validateDailyProof("アルゴリズムの練習問題を３問解いてテストを書いた。");
    expect(jpProof.valid).toBe(true);

    // Pure punctuation filler still rejected
    expect(validateDailyProof("!!! ??? --- ... === +++").valid).toBe(false);
  });

  it("BUG-36: excludes whitespace-padded 'None ' and 'None noted. ' from friction patterns and syncs description durations", () => {
    const state = makeBaseState({
      dailyLogs: [
        {
          dayKey: "2026-12-01",
          status: "disciplined",
          winNote: "Shipped feature cleanly",
          obstacleNote: "None ",
          disciplineRating: 5,
          xpEarned: 50,
          xpDecayed: 0,
          completedCount: 1,
          missedCount: 0,
          judgedAt: "2026-12-01T23:55:00.000Z",
        },
        {
          dayKey: "2026-12-02",
          status: "disciplined",
          winNote: "Shipped tests cleanly",
          obstacleNote: "  None noted.  ",
          disciplineRating: 5,
          xpEarned: 50,
          xpDecayed: 0,
          completedCount: 1,
          missedCount: 0,
          judgedAt: "2026-12-02T23:55:00.000Z",
        },
      ],
    });

    const report = analyzeHabitPatterns(state);
    expect(report.insights.find((i) => i.category === "trigger")?.id).toBe("pat_trigger_empty");

    // Description duration wording stays synchronized when capacity mode changes
    const timedState = makeBaseState({
      quests: [
        {
          ...makeBaseState().quests[0],
          id: "q_desc_sync",
          title: "60m Uninterrupted Build Block",
          description:
            "Put your phone in another room and execute a focused 60-minute build block advancing your project.",
          estimatedMinutes: 60,
        },
      ],
    });
    const lightState = applyCapacityMode(timedState, "light");
    const lightQuest = lightState.quests.find((q) => q.id === "q_desc_sync")!;
    expect(lightQuest.title).toBe("40m Uninterrupted Build Block");
    expect(lightQuest.description).toContain("40-minute build block");
    expect(lightQuest.description).not.toContain("60-minute");

    const deepState = applyCapacityMode(lightState, "deep");
    const deepQuest = deepState.quests.find((q) => q.id === "q_desc_sync")!;
    expect(deepQuest.title).toBe("75m Uninterrupted Build Block");
    expect(deepQuest.description).toContain("75-minute build block");
  });

  it("BUG-35: shared parseDurationMinutesFromTitle parses decimal hours and avoids meter distances", () => {
    expect(parseDurationMinutesFromTitle("1.5h Deep Architecture Review")).toEqual({
      minutes: 90,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("1h 30m Systems Study")).toEqual({
      minutes: 90,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("60m Monastic Deep Sprint")).toEqual({
      minutes: 60,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("Run 800m at track")).toEqual({
      minutes: 25,
      detected: false,
    });
    expect(parseDurationMinutesFromTitle("400m sprint intervals")).toEqual({
      minutes: 25,
      detected: false,
    });
    expect(parseDurationMinutesFromTitle("100m dash warm-up")).toEqual({
      minutes: 25,
      detected: false,
    });
    expect(parseDurationMinutesFromTitle("Swim 100m freestyle")).toEqual({
      minutes: 25,
      detected: false,
    });
  });
});
