import { z } from "zod";

export const AttributeKeySchema = z.enum([
  "vitality",
  "intellect",
  "craft",
  "willpower",
  "charisma",
]);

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
});

export const ForgedBuildSchema = z.object({
  archetypeClass: z.string(),
  archetypeTitle: z.string(),
  archetypeBio: z.string(),
  skills: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        icon: z.string(),
        description: z.string(),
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
        index: z.number().int().min(1),
        yearHorizon: z.number().int().min(1).max(5),
        title: z.string(),
        subtitle: z.string(),
        theme: z.string(),
        milestoneSummary: z.string(),
        durationDays: z.number().int().default(90),
        bossTitle: z.string(),
        bossDescription: z.string(),
        bossSkillId: z.string(),
      })
    )
    .min(5)
    .max(8),
  dailyTemplates: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        skillId: z.string(),
        xpReward: z.number().int().min(20).max(80),
        difficulty: z.enum(["easy", "medium", "hard"]),
        chapterIndex: z.number().int().min(1).default(1),
      })
    )
    .min(3)
    .max(4),
  weeklyChallenge: z.object({
    title: z.string(),
    description: z.string(),
    skillId: z.string(),
    xpReward: z.number().int().min(80).max(160),
  }),
});

export type ForgedBuild = z.infer<typeof ForgedBuildSchema>;

export const PunishmentRequestSchema = z.object({
  missedQuestTitles: z.array(z.string().min(1).max(160)).min(1).max(10),
  missedSkillName: z.string().min(1).max(80),
  missedSkillId: z.string().min(1).max(80),
  vision5Yr: z.string().max(1200),
  comfortBoundaries: ComfortBoundariesSchema,
});

export const PunishmentResponseSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().min(10).max(500),
  category: z.enum(["focus", "physical", "social"]),
  rationale: z.string().min(5).max(300),
});

export const CampfireVerdictRequestSchema = z.object({
  archetypeClass: z.string().min(1).max(80),
  dayStatus: z.enum(["disciplined", "partial", "missed", "inn_rest"]),
  winNote: z.string().max(600),
  obstacleNote: z.string().max(600),
  disciplineRating: z.number().int().min(1).max(5),
  completedCount: z.number().int().min(0).max(50),
  missedCount: z.number().int().min(0).max(50),
  streak: z.number().int().min(0).max(5000),
});
