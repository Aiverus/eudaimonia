import { z } from "zod";

export const LanguageSchema = z.enum(["en", "vi"]).default("en");
export type Language = z.infer<typeof LanguageSchema>;

export function extractRequestLanguage(data: unknown): Language {
  if (
    data &&
    typeof data === "object" &&
    "language" in data &&
    (data as { language?: unknown }).language === "vi"
  ) {
    return "vi";
  }
  return "en";
}

export const AttributeKeySchema = z.enum([
  "vitality",
  "intellect",
  "craft",
  "willpower",
  "charisma",
]);

export const PlanTierSchema = z.enum(["free", "pro"]);
export type PlanTierInput = z.infer<typeof PlanTierSchema>;

export const QuestRoleSchema = z.enum(["strength_core", "growth_edge"]);
export type QuestRoleInput = z.infer<typeof QuestRoleSchema>;

export const WorkingStyleProfileSchema = z.object({
  stalledProject: z.enum([
    "prototype_fast",
    "break_into_steps",
    "talk_it_out",
  ]),
  learningStyle: z.enum([
    "build_and_break",
    "structured_study",
    "teach_or_discuss",
  ]),
  pressureRecharge: z.enum([
    "solo_quiet",
    "physical_reset",
    "social_momentum",
  ]),
  summary: z.string().max(600),
  updatedAt: z.string().max(64).optional(),
});
export type WorkingStyleProfileInput = z.infer<
  typeof WorkingStyleProfileSchema
>;

export const PsychProfileSchema = z.object({
  viaTop5: z.array(z.string().min(1).max(80)).max(10),
  miniIpip: z
    .object({
      means: z.record(z.string(), z.number()),
      normalized: z.record(z.string(), z.number()),
    })
    .optional(),
  coreStrengthsSummary: z.array(z.string().min(1).max(200)).max(10),
  growthEdgeSummary: z.string().max(400),
  updatedAt: z.string().max(64).optional(),
});
export type PsychProfileInput = z.infer<typeof PsychProfileSchema>;

export const ComfortBoundariesSchema = z.object({
  physical: z.boolean(),
  social: z.boolean(),
  focus: z.boolean(),
  intensity: z.enum(["moderate", "demanding", "spartan"]),
  exclusions: z.string().max(300).default(""),
});

export const ForgeBuildRequestSchema = z.object({
  displayName: z.string().min(1).max(40),
  vision5Yr: z.string().min(15).max(1200),
  currentBaseline: z.string().min(5).max(600),
  day1Oath: z.string().min(5).max(300),
  comfortBoundaries: ComfortBoundariesSchema,
  planTier: PlanTierSchema.optional(),
  workingStyleProfile: WorkingStyleProfileSchema.optional(),
  psychProfile: PsychProfileSchema.optional(),
  language: LanguageSchema,
});

export const ForgedBuildSchema = z.object({
  archetypeClass: z.string().min(1).max(80),
  archetypeTitle: z.string().min(1).max(80),
  archetypeBio: z.string().min(1).max(500),
  skills: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        name: z.string().min(1).max(80),
        icon: z.string().min(1).max(40),
        description: z.string().min(1).max(300),
        primaryAttribute: AttributeKeySchema,
        secondaryAttribute: AttributeKeySchema.optional(),
        decayGraceDays: z.number().int().min(2).max(5).default(3),
        chapterIndex: z.number().int().min(1).max(6).default(1),
      })
    )
    .min(4)
    .max(6),
  chapters: z
    .array(
      z.object({
        index: z.number().int().min(1).max(8),
        yearHorizon: z.number().int().min(1).max(5),
        title: z.string().min(1).max(120),
        subtitle: z.string().min(1).max(120),
        theme: z.string().min(1).max(160),
        milestoneSummary: z.string().min(1).max(300),
        durationDays: z.number().int().min(7).max(365).default(90),
        bossTitle: z.string().min(1).max(160),
        bossDescription: z.string().min(1).max(400),
        bossSkillId: z.string().min(1).max(80),
      })
    )
    .min(5)
    .max(8),
  dailyTemplates: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        title: z.string().min(1).max(160),
        description: z.string().min(1).max(400),
        skillId: z.string().min(1).max(80),
        xpReward: z.number().int().min(20).max(80),
        difficulty: z.enum(["easy", "medium", "hard"]),
        chapterIndex: z.number().int().min(1).max(8).default(1),
        questRole: QuestRoleSchema.optional(),
      })
    )
    .min(3)
    .max(4),
  weeklyChallenge: z.object({
    title: z.string().min(1).max(160),
    description: z.string().min(1).max(400),
    skillId: z.string().min(1).max(80),
    xpReward: z.number().int().min(80).max(160),
  }),
});

export type ForgedBuild = z.infer<typeof ForgedBuildSchema>;

export function sanitizeForgedBuild(data: ForgedBuild): ForgedBuild {
  const seenSkillIds = new Set<string>();
  const skills = data.skills.map((s, idx) => {
    const baseId = (s.id.trim() || `skill_${idx + 1}`).slice(0, 72);
    let uniqueId = baseId;
    let suffix = idx + 1;
    while (seenSkillIds.has(uniqueId)) {
      uniqueId = `${baseId}_${suffix++}`.slice(0, 80);
    }
    seenSkillIds.add(uniqueId);
    return { ...s, id: uniqueId };
  });

  // Ensure at least one Chapter 1 skill exists
  if (!skills.some((s) => s.chapterIndex === 1) && skills.length > 0) {
    skills[0] = { ...skills[0], chapterIndex: 1 };
  }

  const chapter1SkillIds = new Set(
    skills.filter((s) => s.chapterIndex === 1).map((s) => s.id)
  );
  const fallbackChapter1SkillId =
    skills.find((s) => s.chapterIndex === 1)?.id ?? skills[0].id;

  const seenTemplateIds = new Set<string>();
  const dailyTemplates = data.dailyTemplates.map((d, idx) => {
    const baseId = (d.id.trim() || `tpl_${idx + 1}`).slice(0, 72);
    let uniqueId = baseId;
    let suffix = idx + 1;
    while (seenTemplateIds.has(uniqueId)) {
      uniqueId = `${baseId}_${suffix++}`.slice(0, 80);
    }
    seenTemplateIds.add(uniqueId);
    return {
      ...d,
      id: uniqueId,
      chapterIndex: 1,
      skillId: chapter1SkillIds.has(d.skillId)
        ? d.skillId
        : fallbackChapter1SkillId,
    };
  });

  return {
    ...data,
    skills,
    chapters: data.chapters.map((c, idx) => ({
      ...c,
      index: idx + 1,
      bossSkillId: seenSkillIds.has(c.bossSkillId)
        ? c.bossSkillId
        : fallbackChapter1SkillId,
    })),
    dailyTemplates,
    weeklyChallenge: {
      ...data.weeklyChallenge,
      skillId: seenSkillIds.has(data.weeklyChallenge.skillId)
        ? data.weeklyChallenge.skillId
        : fallbackChapter1SkillId,
    },
  };
}

export const PunishmentRequestSchema = z.object({
  missedQuestTitles: z.array(z.string().min(1).max(160)).min(1).max(10),
  missedSkillName: z.string().min(1).max(80),
  missedSkillId: z.string().min(1).max(80),
  vision5Yr: z.string().max(1200),
  comfortBoundaries: ComfortBoundariesSchema,
  language: LanguageSchema,
});

export const GeneratePunishmentRequestSchema = PunishmentRequestSchema;

export const PunishmentResponseSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().min(10).max(500),
  category: z.enum(["focus", "physical", "social"]),
  rationale: z.string().min(5).max(300),
});

export const RecentHistoryDaySchema = z.object({
  dayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["disciplined", "partial", "missed", "inn_rest"]),
  completedCount: z.number().int().min(0).max(20),
  missedCount: z.number().int().min(0).max(20),
  disciplineRating: z.number().int().min(1).max(5),
  winNote: z.string().max(400).optional(),
  obstacleNote: z.string().max(400).optional(),
  completedHoursLocal: z.array(z.number().int().min(0).max(23)).max(20).optional(),
  skippedQuestTitles: z.array(z.string().max(160)).max(10).optional(),
});

export type RecentHistoryDay = z.infer<typeof RecentHistoryDaySchema>;

export const CampfireVerdictRequestSchema = z.object({
  archetypeClass: z.string().min(1).max(80),
  dayStatus: z.enum(["disciplined", "partial", "missed", "inn_rest"]),
  winNote: z.string().max(600),
  obstacleNote: z.string().max(600),
  disciplineRating: z.number().int().min(1).max(5),
  completedCount: z.number().int().min(0).max(50),
  missedCount: z.number().int().min(0).max(50),
  streak: z.number().int().min(0).max(5000),
  recentHistory: z.array(RecentHistoryDaySchema).max(7).optional(),
  language: LanguageSchema,
});

export const TranslateStateRequestSchema = z.object({
  targetLanguage: LanguageSchema,
  archetypeClass: z.string().max(120),
  archetypeTitle: z.string().max(120),
  archetypeBio: z.string().max(600),
  skills: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        name: z.string().max(120),
        description: z.string().max(400),
      })
    )
    .max(12),
  chapters: z
    .array(
      z.object({
        index: z.number().int(),
        title: z.string().max(160),
        subtitle: z.string().max(160),
        theme: z.string().max(240),
        milestoneSummary: z.string().max(400),
        bossTitle: z.string().max(200),
        bossDescription: z.string().max(500),
      })
    )
    .max(10),
  quests: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        title: z.string().max(200),
        description: z.string().max(500),
        servesGoal: z.string().max(200).optional(),
      })
    )
    .max(30),
});

export const TranslatedStateOverlaySchema = z.object({
  archetypeClass: z.string().max(160),
  archetypeTitle: z.string().max(160),
  archetypeBio: z.string().max(800),
  skills: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        name: z.string().max(160),
        description: z.string().max(500),
      })
    )
    .max(12),
  chapters: z
    .array(
      z.object({
        index: z.number().int(),
        title: z.string().max(200),
        subtitle: z.string().max(200),
        theme: z.string().max(300),
        milestoneSummary: z.string().max(500),
        bossTitle: z.string().max(240),
        bossDescription: z.string().max(600),
      })
    )
    .max(10),
  quests: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        title: z.string().max(240),
        description: z.string().max(600),
        servesGoal: z.string().max(240).optional(),
      })
    )
    .max(30),
});

export type TranslatedStateOverlay = z.infer<typeof TranslatedStateOverlaySchema>;

export const RecalibratePathRequestSchema = z.object({
  vision5Yr: z.string().min(10).max(1200),
  currentBaseline: z.string().max(600).optional(),
  activeChapterIndex: z.number().int().min(1).max(8),
  activeChapterTitle: z.string().min(1).max(160),
  skills: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        name: z.string().min(1).max(80),
        primaryAttribute: AttributeKeySchema,
      })
    )
    .min(1)
    .max(12),
  workingStyleProfile: WorkingStyleProfileSchema.optional(),
  psychProfile: PsychProfileSchema,
  language: LanguageSchema,
});

export type RecalibratePathRequest = z.infer<
  typeof RecalibratePathRequestSchema
>;

export const RecalibratedPathSchema = z.object({
  bossTitle: z.string().min(1).max(160),
  bossDescription: z.string().min(1).max(400),
  weeklyChallenge: z.object({
    title: z.string().min(1).max(160),
    description: z.string().min(1).max(400),
    skillId: z.string().min(1).max(80),
    xpReward: z.number().int().min(80).max(160),
  }),
  dailyTemplates: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        title: z.string().min(1).max(160),
        description: z.string().min(1).max(400),
        skillId: z.string().min(1).max(80),
        xpReward: z.number().int().min(20).max(80),
        difficulty: z.enum(["easy", "medium", "hard"]),
        chapterIndex: z.number().int().min(1).max(8).default(1),
        questRole: QuestRoleSchema,
      })
    )
    .min(3)
    .max(4),
});

export type RecalibratedPath = z.infer<typeof RecalibratedPathSchema>;

export function sanitizeRecalibratedPath(
  data: RecalibratedPath,
  skills: Array<{ id: string }>,
  activeChapterIndex: number
): RecalibratedPath {
  const validSkillIds = new Set(skills.map((s) => s.id));
  const fallbackSkillId = skills[0]?.id ?? "skill_core";
  const safeChapterIndex = Math.max(1, Math.min(8, Math.round(activeChapterIndex)));

  const seenTemplateIds = new Set<string>();
  const dailyTemplates = data.dailyTemplates.map((d, idx) => {
    const baseId = (d.id.trim() || `recal_tpl_${idx + 1}`).slice(0, 72);
    let uniqueId = baseId;
    let suffix = idx + 1;
    while (seenTemplateIds.has(uniqueId)) {
      uniqueId = `${baseId}_${suffix++}`.slice(0, 80);
    }
    seenTemplateIds.add(uniqueId);
    return {
      ...d,
      id: uniqueId,
      chapterIndex: safeChapterIndex,
      skillId: validSkillIds.has(d.skillId) ? d.skillId : fallbackSkillId,
    };
  });

  // Enforce 80/20 Mentor Engine mix: majority strength_core, at least 1 growth_edge
  const hasGrowthEdge = dailyTemplates.some((d) => d.questRole === "growth_edge");
  const hasStrengthCore = dailyTemplates.some((d) => d.questRole === "strength_core");
  if (!hasGrowthEdge && dailyTemplates.length > 0) {
    dailyTemplates[dailyTemplates.length - 1] = {
      ...dailyTemplates[dailyTemplates.length - 1],
      questRole: "growth_edge",
    };
  } else if (!hasStrengthCore && dailyTemplates.length > 1) {
    for (let i = 0; i < dailyTemplates.length - 1; i++) {
      dailyTemplates[i] = {
        ...dailyTemplates[i],
        questRole: "strength_core",
      };
    }
  }

  return {
    ...data,
    dailyTemplates,
    weeklyChallenge: {
      ...data.weeklyChallenge,
      skillId: validSkillIds.has(data.weeklyChallenge.skillId)
        ? data.weeklyChallenge.skillId
        : fallbackSkillId,
    },
  };
}
