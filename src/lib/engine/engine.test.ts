import { describe, expect, it } from "vitest";
import {
  analyzeHabitPatterns,
  applyDailyDecay,
  applySkillXp,
  completeQuest,
  computeAttributes,
  computeThenVsNow,
  createDay1Snapshot,
  DAYS_PER_INN_REST_TOKEN,
  getSkillStatus,
  runMidnightJudgment,
  scheduleInnRest,
  settleOverdueDays,
  swearMorningOath,
  xpToNextLevel,
} from "./index";
import type { CharacterState, Skill } from "./types";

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
    lastPracticedDate: "2026-12-01",
    chapterIndex: 1,
    ...overrides,
  };
}

function makeBaseState(overrides: Partial<CharacterState> = {}): CharacterState {
  const skill = makeBaseSkill();
  const snapshot = createDay1Snapshot({
    dayKey: "2026-12-01",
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
    currentDayKey: "2026-12-01",
    vision5Yr: snapshot.vision5Yr,
    currentBaseline: "CS student",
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
        templateId: "tpl_1",
        type: "daily",
        title: "60m Deep Coding Session",
        description: "Write code with zero distractions.",
        skillId: skill.id,
        xpReward: 50,
        difficulty: "medium",
        status: "pending",
        dueDate: "2026-12-01",
        chapterIndex: 1,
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

describe("Eudaimonia Pure RPG Engine", () => {
  it("levels up skills smoothly and emits level_up events", () => {
    const skill = makeBaseSkill({ level: 1, currentXp: 80 });
    const needed = xpToNextLevel(1); // 100
    expect(needed).toBe(100);

    const res = applySkillXp(skill, 45, "2026-12-01");
    expect(res.skill.level).toBe(2);
    expect(res.skill.currentXp).toBe(25);
    expect(res.levelsGained).toBe(1);
    expect(res.events.some((e) => e.type === "level_up")).toBe(true);
  });

  it("decays neglected skills and de-levels when XP drops below 0", () => {
    const neglected = makeBaseSkill({
      level: 2,
      currentXp: 10,
      lastPracticedDate: "2026-12-01",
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

  it("enforces tiered proof requirements on dailies and Boss Quests", () => {
    const state = swearMorningOath(makeBaseState());
    const badDaily = completeQuest(state, "q_day_1", { proofText: "ok" });
    expect(badDaily.error).toBeDefined();

    const goodDaily = completeQuest(state, "q_day_1", {
      proofText: "Implemented API auth middleware and wrote 4 unit tests.",
    });
    expect(goodDaily.error).toBeUndefined();
    expect(goodDaily.state.skills[0].currentXp).toBe(50);

    const badBoss = completeQuest(goodDaily.state, "q_boss_1", {
      proofText: "done boss",
    });
    expect(badBoss.error).toBeDefined();

    const goodBoss = completeQuest(goodDaily.state, "q_boss_1", {
      proofText: "Deployed the full-stack app to production with CI passing and demo video.",
      proofUrl: "https://example.com/capstone",
    });
    expect(goodBoss.error).toBeUndefined();
    expect(goodBoss.state.activeChapterIndex).toBe(2);
    expect(goodBoss.state.chapters[1].status).toBe("active");
  });

  it("locks Main/Boss quests on missed Midnight Judgment until Punishment Trial is cleared", () => {
    const state = swearMorningOath(makeBaseState());
    // Miss mandatory daily at midnight
    const judged = runMidnightJudgment(state, {
      winNote: "Studied a bit",
      obstacleNote: "Procrastinated scrolling",
      disciplineRating: 2,
    });

    expect(judged.summary.punishmentTriggered).toBe(true);
    expect(judged.state.punishmentLocked).toBe(true);
    expect(judged.state.activePunishmentQuestId).toBeDefined();
    expect(judged.state.currentDayKey).toBe("2026-12-02");

    // Boss quest must be blocked while punishmentLocked
    const blockedBoss = completeQuest(judged.state, "q_boss_1", {
      proofText: "Trying to bypass punishment lock with a long deliverable description.",
    });
    expect(blockedBoss.error).toContain("locked");

    // Complete Punishment Trial to unlock progression
    const cleared = completeQuest(judged.state, judged.state.activePunishmentQuestId!, {
      proofText: "Completed 60m phone-free deep coding block and documented architecture notes.",
    });
    expect(cleared.error).toBeUndefined();
    expect(cleared.state.punishmentLocked).toBe(false);
    expect(cleared.state.activePunishmentQuestId).toBeUndefined();
  });

  it("earns Inn Rest Tokens after 10 disciplined days and freezes penalties when scheduled in advance", () => {
    let state = makeBaseState({
      innRestTokens: 0,
      disciplinedDaysTowardsToken: DAYS_PER_INN_REST_TOKEN - 1,
    });
    const completed = completeQuest(state, "q_day_1", {
      proofText: "Finished 60m coding session cleanly.",
    }).state;

    const judged = runMidnightJudgment(completed, {
      winNote: "Crushed my session",
      obstacleNote: "None",
      disciplineRating: 5,
    });
    expect(judged.summary.innRestEarned).toBe(true);
    expect(judged.state.innRestTokens).toBe(1);

    // Reject retroactive Inn Rest
    const retroactive = scheduleInnRest(judged.state, "2026-12-01");
    expect(retroactive.error).toBeDefined();

    // Schedule Inn Rest for today (2026-12-02) before midnight
    const scheduled = scheduleInnRest(judged.state, "2026-12-02");
    expect(scheduled.error).toBeUndefined();
    expect(scheduled.state.innRestTokens).toBe(0);

    // Midnight judgment on Inn Rest day preserves streak & avoids punishment even with 0 quests done
    const restDayJudged = runMidnightJudgment(scheduled.state);
    expect(restDayJudged.summary.innRestProtected).toBe(true);
    expect(restDayJudged.summary.punishmentTriggered).toBe(false);
    expect(restDayJudged.state.disciplinedStreak).toBe(1);
  });

  it("computes Then vs. Now comparison cleanly from Day 1 snapshot", () => {
    const base = makeBaseState();
    const afterXp = completeQuest(base, "q_boss_1", {
      proofText: "Shipped the entire full-stack application with automated tests and docs.",
    }).state;
    const comparison = computeThenVsNow(afterXp);
    const attrsNow = computeAttributes(afterXp.skills, afterXp.disciplinedStreak, afterXp.totalDisciplinedDays);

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
    const judged = runMidnightJudgment(state);
    const idle = judged.state.skills.find((s) => s.id === "skill_idle")!;
    expect(idle.level).toBe(2);
    expect(idle.currentXp).toBe(50);
  });

  it("a Rest Shield day freezes the decay clock", () => {
    const state = makeBaseState({
      innRestScheduledForDayKey: "2026-12-01",
      skills: [makeBaseSkill({ level: 2, currentXp: 80, lastPracticedDate: "2026-11-28" })],
    });
    const judged = runMidnightJudgment(state);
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
    const state = makeBaseState();
    const withBoss = completeQuest(state, "q_boss_1", {
      proofText: "Shipped the whole capstone with tests, docs and a recorded demo.",
    }).state;
    const judged = runMidnightJudgment(withBoss);
    expect(judged.summary.xpEarnedToday).toBe(300);
  });

  it("renews the weekly challenge once its week has elapsed", () => {
    const weekly = {
      id: "q_week_old",
      type: "weekly" as const,
      title: "Weekly stretch",
      description: "Do a hard thing",
      skillId: "skill_code",
      xpReward: 110,
      difficulty: "hard" as const,
      status: "pending" as const,
      dueDate: "2026-12-01",
      chapterIndex: 1,
      createdAt: "2026-11-25T00:00:00.000Z",
    };
    const base = makeBaseState();
    const state = { ...base, quests: [...base.quests, weekly] };
    const judged = runMidnightJudgment(state);
    const weeklies = judged.state.quests.filter((q) => q.type === "weekly");
    expect(weeklies.find((q) => q.id === "q_week_old")?.status).toBe("missed");
    const fresh = weeklies.find((q) => q.id === "q_week_2026-12-02");
    expect(fresh?.status).toBe("pending");
    expect(fresh?.dueDate).toBe("2026-12-08");
  });

  it("unlocking a chapter resets new skills' decay clock and adds a daily for them", () => {
    const state = makeBaseState({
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
    const after = completeQuest(state, "q_boss_1", {
      proofText: "Shipped the whole capstone with tests, docs and a recorded demo.",
    }).state;
    expect(after.activeChapterIndex).toBe(2);
    const focus = after.skills.find((s) => s.id === "skill_focus")!;
    expect(focus.lastPracticedDate).toBe("2026-12-01");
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
});
