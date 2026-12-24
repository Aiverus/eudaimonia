import { describe, expect, it } from "vitest";
import {
  DEFAULT_REALITY_CALIBRATION,
  MINI_IPIP_ITEMS,
  VIA_STRENGTHS,
  WORKING_STYLE_SCENARIOS,
  buildPsychProfile,
  buildWorkingStyleProfile,
  createDay1Snapshot,
  getContextualUpgradeInsight,
  getLoggedDaysCount,
  scoreMiniIpip,
} from "./index";
import type {
  BigFiveTrait,
  CharacterState,
  DailyLog,
  Quest,
  Skill,
  ViaStrengthKey,
} from "./types";

const BASE_TODAY = "2026-12-10";
const FIXED_ISO = "2026-12-10T12:00:00.000Z";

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
    dayKey: "2026-12-01",
    vision5Yr: "Become a disciplined senior systems engineer.",
    day1Oath: "Show up every single evening.",
    archetypeClass: "Arcane Engineer",
    skills: [skill],
  });

  return {
    id: "char_psych_test",
    displayName: "Traveler",
    mode: "guest",
    createdAt: "2026-12-01T08:00:00.000Z",
    currentDayKey: BASE_TODAY,
    vision5Yr: snapshot.vision5Yr,
    currentBaseline: "Software builder",
    day1Oath: snapshot.day1Oath,
    archetypeClass: "Arcane Engineer",
    archetypeTitle: "Novice Forgemaster",
    archetypeBio: "Builds craft through daily reps.",
    comfortBoundaries: {
      physical: true,
      social: true,
      focus: true,
      intensity: "demanding",
      exclusions: "",
    },
    realityCalibration: { ...DEFAULT_REALITY_CALIBRATION },
    innRestTokens: 1,
    disciplinedStreak: 5,
    bestStreak: 5,
    disciplinedDaysTowardsToken: 5,
    totalDisciplinedDays: 5,
    punishmentLocked: false,
    activeChapterIndex: 1,
    chapters: [
      {
        index: 1,
        yearHorizon: 1,
        title: "The Iron Foundation",
        subtitle: "First 90 Days",
        theme: "Consistency",
        milestoneSummary: "Ship first system",
        status: "active",
        durationDays: 90,
        requiredSkillIds: [skill.id],
        bossTitle: "Ship Full-Stack Capstone",
      },
    ],
    skills: [skill],
    dailyTemplates: [],
    quests: [],
    dailyLogs: [],
    events: [],
    day1Snapshot: snapshot,
    ...overrides,
  };
}

function makeDailyLog(dayKey: string, overrides: Partial<DailyLog> = {}): DailyLog {
  return {
    dayKey,
    status: "disciplined",
    winNote: "Completed deep work block",
    obstacleNote: "",
    disciplineRating: 4,
    xpEarned: 60,
    xpDecayed: 0,
    completedCount: 2,
    missedCount: 0,
    judgedAt: FIXED_ISO,
    ...overrides,
  };
}

function makeQuest(
  id: string,
  dueDate: string,
  status: Quest["status"] = "completed",
  overrides: Partial<Quest> = {}
): Quest {
  return {
    id,
    title: "Deep work block (30m)",
    description: "Ship one focused increment.",
    type: "daily",
    skillId: "skill_code",
    xpReward: 40,
    difficulty: "medium",
    status,
    dueDate,
    chapterIndex: 1,
    createdAt: FIXED_ISO,
    ...overrides,
  };
}

describe("WORKING_STYLE_SCENARIOS & buildWorkingStyleProfile", () => {
  it("defines 3 scenarios with 3 options each and EN/VI copy", () => {
    expect(WORKING_STYLE_SCENARIOS).toHaveLength(3);
    expect(WORKING_STYLE_SCENARIOS.map((s) => s.key)).toEqual([
      "stalledProject",
      "learningStyle",
      "pressureRecharge",
    ]);

    for (const scenario of WORKING_STYLE_SCENARIOS) {
      expect(scenario.promptEn.trim().length).toBeGreaterThan(0);
      expect(scenario.promptVi.trim().length).toBeGreaterThan(0);
      expect(scenario.options).toHaveLength(3);

      const values = new Set(scenario.options.map((o) => o.value));
      expect(values.size).toBe(3);

      for (const opt of scenario.options) {
        expect(opt.labelEn.trim().length).toBeGreaterThan(0);
        expect(opt.labelVi.trim().length).toBeGreaterThan(0);
        expect(opt.detailEn.trim().length).toBeGreaterThan(0);
        expect(opt.detailVi.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("builds a grounded WorkingStyleProfile in EN and VI", () => {
    const answers = {
      stalledProject: "prototype_fast" as const,
      learningStyle: "structured_study" as const,
      pressureRecharge: "physical_reset" as const,
    };

    const enProfile = buildWorkingStyleProfile(answers, "en", FIXED_ISO);
    expect(enProfile).toEqual({
      stalledProject: "prototype_fast",
      learningStyle: "structured_study",
      pressureRecharge: "physical_reset",
      summary: expect.stringContaining("Operating style:"),
      updatedAt: FIXED_ISO,
    });
    expect(enProfile.summary).toContain("rough prototypes");
    expect(enProfile.summary).toContain("principle-first study");
    expect(enProfile.summary).toContain("physical movement");

    const viProfile = buildWorkingStyleProfile(answers, "vi", FIXED_ISO);
    expect(viProfile.summary).toContain("Phong cách vận hành:");
    expect(viProfile.summary).toContain("bản nháp thử nghiệm");
    expect(viProfile.summary).toContain("nguyên lý bài bản");
    expect(viProfile.summary).toContain("vận động thể chất");
    expect(viProfile.updatedAt).toBe(FIXED_ISO);
  });
});

describe("VIA_STRENGTHS", () => {
  it("contains all 24 unique official VIA strengths with EN/VI labels and virtues", () => {
    const expectedKeys: ViaStrengthKey[] = [
      "creativity",
      "curiosity",
      "judgment",
      "love_of_learning",
      "perspective",
      "bravery",
      "perseverance",
      "honesty",
      "zest",
      "love",
      "kindness",
      "social_intelligence",
      "teamwork",
      "fairness",
      "leadership",
      "forgiveness",
      "humility",
      "prudence",
      "self_regulation",
      "appreciation_of_beauty",
      "gratitude",
      "hope",
      "humor",
      "spirituality",
    ];

    expect(VIA_STRENGTHS).toHaveLength(24);
    const keys = VIA_STRENGTHS.map((s) => s.key);
    expect(new Set(keys).size).toBe(24);
    expect(new Set(keys)).toEqual(new Set(expectedKeys));

    for (const strength of VIA_STRENGTHS) {
      expect(strength.labelEn.trim().length).toBeGreaterThan(0);
      expect(strength.labelVi.trim().length).toBeGreaterThan(0);
      expect(strength.virtueEn.trim().length).toBeGreaterThan(0);
      expect(strength.virtueVi.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("MINI_IPIP_ITEMS & scoreMiniIpip", () => {
  it("defines exactly 20 items (4 per Big Five trait) with EN/VI text", () => {
    expect(MINI_IPIP_ITEMS).toHaveLength(20);
    expect(MINI_IPIP_ITEMS.map((item) => item.id)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1)
    );

    const traitCounts: Record<BigFiveTrait, number> = {
      extraversion: 0,
      agreeableness: 0,
      conscientiousness: 0,
      emotionalStability: 0,
      intellect: 0,
    };

    for (const item of MINI_IPIP_ITEMS) {
      traitCounts[item.trait] += 1;
      expect(item.textEn.trim().length).toBeGreaterThan(0);
      expect(item.textVi.trim().length).toBeGreaterThan(0);
    }

    expect(traitCounts).toEqual({
      extraversion: 4,
      agreeableness: 4,
      conscientiousness: 4,
      emotionalStability: 4,
      intellect: 4,
    });
  });

  it("accurately applies reverse scoring (6 - val), clamps 1..5, and computes means and 0..100 normalized scores", () => {
    const maxResponses: Record<number, number> = {};
    const minResponses: Record<number, number> = {};
    const neutralResponses: Record<number, number> = {};

    for (const item of MINI_IPIP_ITEMS) {
      maxResponses[item.id] = item.reverse ? 1 : 5;
      minResponses[item.id] = item.reverse ? 5 : 1;
      neutralResponses[item.id] = 3;
    }

    const maxScores = scoreMiniIpip(maxResponses, FIXED_ISO);
    const minScores = scoreMiniIpip(minResponses, FIXED_ISO);
    const neutralScores = scoreMiniIpip(neutralResponses, FIXED_ISO);

    for (const trait of Object.keys(maxScores.means) as BigFiveTrait[]) {
      expect(maxScores.means[trait]).toBe(5);
      expect(maxScores.normalized[trait]).toBe(100);
      expect(minScores.means[trait]).toBe(1);
      expect(minScores.normalized[trait]).toBe(0);
      expect(neutralScores.means[trait]).toBe(3);
      expect(neutralScores.normalized[trait]).toBe(50);
    }
    expect(maxScores.completedAt).toBe(FIXED_ISO);

    // Mixed responses with clamping + non-finite values:
    // Extraversion items: 1 (fwd), 6 (rev), 11 (fwd), 16 (rev)
    // Raw: 1 -> 9 (clamps to 5, scored 5), 6 -> -2 (clamps to 1, rev -> 5),
    //      11 -> 2.4 (rounds to 2, scored 2), 16 -> 4 (rev -> 2)
    // Mean = (5 + 5 + 2 + 2) / 4 = 3.5 -> normalized = round(((3.5 - 1)/4)*100) = 63
    //
    // Intellect items: 5 (fwd), 10 (rev), 15 (rev), 20 (rev)
    // Raw: 5 -> 4 (fwd -> 4), 10 -> 2 (rev -> 4), 15 -> 3 (rev -> 3), 20 -> 4 (rev -> 2)
    // Mean = (4 + 4 + 3 + 2) / 4 = 3.25 -> normalized = round(((3.25 - 1)/4)*100) = 56
    const mixedScores = scoreMiniIpip(
      {
        1: 9,
        6: -2,
        11: 2.4,
        16: 4,
        5: 4,
        10: 2,
        15: 3,
        20: 4,
        2: Number.NaN,
        7: Number.POSITIVE_INFINITY,
      },
      FIXED_ISO
    );

    expect(mixedScores.responses[1]).toBe(5);
    expect(mixedScores.responses[6]).toBe(1);
    expect(mixedScores.responses[11]).toBe(2);
    expect(mixedScores.responses[16]).toBe(4);
    expect(mixedScores.responses[2]).toBeUndefined();
    expect(mixedScores.responses[7]).toBeUndefined();

    expect(mixedScores.means.extraversion).toBe(3.5);
    expect(mixedScores.normalized.extraversion).toBe(63);
    expect(mixedScores.means.intellect).toBe(3.25);
    expect(mixedScores.normalized.intellect).toBe(56);
    // Unanswered traits fall back to neutral mean 3 / normalized 50
    expect(mixedScores.means.agreeableness).toBe(3);
    expect(mixedScores.normalized.agreeableness).toBe(50);
  });
});

describe("buildPsychProfile", () => {
  it("synthesizes coreStrengthsSummary and growthEdgeSummary for VIA-only inputs (EN/VI)", () => {
    const viaInput: ViaStrengthKey[] = [
      "curiosity",
      "love_of_learning",
      "curiosity", // duplicate should be deduped
      "perseverance",
      "creativity",
      "honesty",
      "gratitude", // 6th unique should be capped at 5
    ];

    const enProfile = buildPsychProfile({
      viaTop5: viaInput,
      lang: "en",
      nowIso: FIXED_ISO,
    });
    expect(enProfile.viaTop5).toEqual([
      "curiosity",
      "love_of_learning",
      "perseverance",
      "creativity",
      "honesty",
    ]);
    expect(enProfile.miniIpip).toBeUndefined();
    expect(enProfile.coreStrengthsSummary.length).toBeGreaterThanOrEqual(1);
    expect(enProfile.coreStrengthsSummary[0]).toContain("Curiosity");
    expect(enProfile.coreStrengthsSummary[0]).toContain("Love of Learning");
    expect(enProfile.growthEdgeSummary).toContain("Deliberate growth edge (20%)");
    expect(enProfile.updatedAt).toBe(FIXED_ISO);

    const viProfile = buildPsychProfile({
      viaTop5: ["love", "kindness", "gratitude"],
      lang: "vi",
      nowIso: FIXED_ISO,
    });
    expect(viProfile.coreStrengthsSummary[0]).toContain("Yêu thương");
    expect(viProfile.coreStrengthsSummary[0]).toContain("Tử tế");
    expect(viProfile.growthEdgeSummary).toContain("Điểm rèn luyện đối trọng (20%)");
  });

  it("synthesizes coreStrengthsSummary and growthEdgeSummary for Mini-IPIP-only inputs (EN/VI)", () => {
    // Low conscientiousness (< 50), high intellect (>= 65)
    const responses: Record<number, number> = {};
    for (const item of MINI_IPIP_ITEMS) {
      if (item.trait === "conscientiousness") {
        responses[item.id] = item.reverse ? 5 : 1; // normalized 0
      } else if (item.trait === "intellect") {
        responses[item.id] = item.reverse ? 1 : 5; // normalized 100
      } else {
        responses[item.id] = 3; // normalized 50
      }
    }
    const miniIpip = scoreMiniIpip(responses, FIXED_ISO);

    const enProfile = buildPsychProfile({
      viaTop5: [],
      miniIpip,
      lang: "en",
      nowIso: FIXED_ISO,
    });
    expect(enProfile.viaTop5).toEqual([]);
    expect(enProfile.miniIpip).toEqual(miniIpip);
    expect(enProfile.coreStrengthsSummary.length).toBeGreaterThanOrEqual(1);
    expect(enProfile.coreStrengthsSummary[0]).toContain("High Intellect");
    expect(enProfile.growthEdgeSummary).toContain("non-negotiable");

    const viProfile = buildPsychProfile({
      viaTop5: [],
      miniIpip,
      lang: "vi",
      nowIso: FIXED_ISO,
    });
    expect(viProfile.coreStrengthsSummary[0]).toContain("Tư duy & trí tưởng tượng cao");
    expect(viProfile.growthEdgeSummary).toContain("không thể thương lượng");
  });

  it("synthesizes combined VIA + Mini-IPIP profiles (EN/VI)", () => {
    const responses: Record<number, number> = {};
    for (const item of MINI_IPIP_ITEMS) {
      if (item.trait === "agreeableness" || item.trait === "conscientiousness") {
        responses[item.id] = item.reverse ? 1 : 5; // normalized 100
      } else {
        responses[item.id] = 3; // normalized 50
      }
    }
    const miniIpip = scoreMiniIpip(responses, FIXED_ISO);

    const enProfile = buildPsychProfile({
      viaTop5: ["bravery", "zest"],
      miniIpip,
      lang: "en",
      nowIso: FIXED_ISO,
    });
    expect(enProfile.viaTop5).toEqual(["bravery", "zest"]);
    expect(enProfile.coreStrengthsSummary.length).toBeGreaterThanOrEqual(2);
    expect(enProfile.coreStrengthsSummary[0]).toContain("Bravery");
    expect(
      enProfile.coreStrengthsSummary.some((line) => line.includes("High Agreeableness"))
    ).toBe(true);
    expect(enProfile.growthEdgeSummary).toContain("decisive calls");

    const viProfile = buildPsychProfile({
      viaTop5: ["bravery", "zest"],
      miniIpip,
      lang: "vi",
      nowIso: FIXED_ISO,
    });
    expect(viProfile.coreStrengthsSummary.length).toBeGreaterThanOrEqual(2);
    expect(viProfile.coreStrengthsSummary[0]).toContain("Dũng cảm");
    expect(viProfile.growthEdgeSummary).toContain("Ra quyết định dứt khoát");
  });
});

describe("getLoggedDaysCount", () => {
  it("counts unique local YYYY-MM-DD days across dailyLogs and completed quests without double-counting", () => {
    const state = makeBaseState({
      dailyLogs: [
        makeDailyLog("2026-12-01"),
        makeDailyLog("2026-12-02"),
        makeDailyLog("2026-12-02"), // duplicate log day
        makeDailyLog("2026-12-03T10:00:00.000Z"), // invalid non-YYYY-MM-DD format
      ],
      quests: [
        makeQuest("q1", "2026-12-02", "completed"), // overlaps dailyLog -> no double count
        makeQuest("q2", "2026-12-03", "completed"), // new unique day
        makeQuest("q3", "2026-12-03", "completed"), // duplicate completed quest same day
        makeQuest("q4", "2026-12-04", "pending"), // not completed -> ignored
        makeQuest("q5", "2026-12-05", "missed"), // not completed -> ignored
        makeQuest("q6", "2026-12-06T00:00:00Z", "completed"), // invalid format -> ignored
      ],
    });

    // Unique valid days: 2026-12-01, 2026-12-02, 2026-12-03
    expect(getLoggedDaysCount(state)).toBe(3);
  });
});

describe("getContextualUpgradeInsight", () => {
  it("is ineligible when loggedDays < 5", () => {
    const state = makeBaseState({
      planTier: "free",
      dailyLogs: [
        makeDailyLog("2026-12-01"),
        makeDailyLog("2026-12-02"),
        makeDailyLog("2026-12-03"),
        makeDailyLog("2026-12-04"),
      ],
    });

    const insight = getContextualUpgradeInsight(state, "en");
    expect(insight.loggedDays).toBe(4);
    expect(insight.eligible).toBe(false);
    expect(insight.headline.length).toBeGreaterThan(0);
    expect(insight.detail.length).toBeGreaterThan(0);
  });

  it("is ineligible when planTier is 'pro' even with >= 5 logged days", () => {
    const state = makeBaseState({
      planTier: "pro",
      dailyLogs: [
        makeDailyLog("2026-12-01"),
        makeDailyLog("2026-12-02"),
        makeDailyLog("2026-12-03"),
        makeDailyLog("2026-12-04"),
        makeDailyLog("2026-12-05"),
        makeDailyLog("2026-12-06"),
      ],
    });

    const insight = getContextualUpgradeInsight(state, "en");
    expect(insight.loggedDays).toBe(6);
    expect(insight.eligible).toBe(false);
  });

  it("is eligible when planTier is 'free' or undefined and loggedDays >= 5 (EN/VI)", () => {
    const logs = [
      makeDailyLog("2026-12-01", { status: "disciplined" }),
      makeDailyLog("2026-12-02", { status: "disciplined" }),
      makeDailyLog("2026-12-03", { status: "disciplined" }),
      makeDailyLog("2026-12-04", {
        status: "missed",
        obstacleNote: "doomscrolling on phone late at night",
      }),
      makeDailyLog("2026-12-05", {
        status: "partial",
        obstacleNote: "phone distractions after dinner",
      }),
    ];

    const undefinedTierState = makeBaseState({
      planTier: undefined,
      dailyLogs: logs,
    });
    const enInsight = getContextualUpgradeInsight(undefinedTierState, "en");
    expect(enInsight.loggedDays).toBe(5);
    expect(enInsight.eligible).toBe(true);
    expect(enInsight.headline).toContain("5");
    expect(enInsight.detail).toContain("80%");

    const freeTierState = makeBaseState({
      planTier: "free",
      dailyLogs: logs,
    });
    const viInsight = getContextualUpgradeInsight(freeTierState, "vi");
    expect(viInsight.loggedDays).toBe(5);
    expect(viInsight.eligible).toBe(true);
    expect(viInsight.headline).toContain("5");
    expect(viInsight.detail).toContain("80%");
  });
});
