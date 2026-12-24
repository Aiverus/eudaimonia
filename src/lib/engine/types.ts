export type AttributeKey =
  | "vitality"
  | "intellect"
  | "craft"
  | "willpower"
  | "charisma";

export type AttributeScores = Record<AttributeKey, number>;

export type SkillStatus = "thriving" | "steady" | "rusty" | "decaying";

export interface Skill {
  id: string;
  name: string;
  icon: string; // lucide / rpg icon key
  description: string;
  primaryAttribute: AttributeKey;
  secondaryAttribute?: AttributeKey;
  level: number;
  currentXp: number;
  totalXpEarned: number;
  decayGraceDays: number;
  lastPracticedDate: string; // YYYY-MM-DD
  chapterIndex: number;
}

export type QuestType = "daily" | "weekly" | "boss" | "side" | "punishment";
export type QuestStatus = "pending" | "locked_in" | "completed" | "missed";
export type QuestDifficulty = "easy" | "medium" | "hard" | "boss";

export type QuestMechanic =
  | "observe"
  | "interact"
  | "execute"
  | "create"
  | "reflect"
  | "challenge";

export type MilestoneTier = 1 | 2 | 3 | 4;

export type CapacityMode = "light" | "standard" | "deep";

export type BaselineLevel = "beginner" | "intermediate" | "advanced";

export interface RealityCalibration {
  dailyBudgetMinutes: number;
  weekdayCapacityMinutes: number;
  weekendCapacityMinutes: number;
  capacityMode: CapacityMode;
  domainBaselines: Record<string, BaselineLevel>;
  constraints: string;
  target90DayOutcome: string;
}

export interface RecentQuestEntry {
  templateId: string;
  mechanic: QuestMechanic;
  dayKey: string;
}

export interface QuestProofInput {
  proofText: string;
  proofUrl?: string;
  proofImageDataUrl?: string;
  proofImageBytes?: number;
  proofOutcomeMetric?: string;
  proofPrerequisiteOverride?: string;
  proofReflection?: string;
}

export type PlanTier = "free" | "pro";

export type StalledProjectStyle =
  | "prototype_fast"
  | "break_into_steps"
  | "talk_it_out";

export type LearningStyle =
  | "build_and_break"
  | "structured_study"
  | "teach_or_discuss";

export type PressureRechargeStyle =
  | "solo_quiet"
  | "physical_reset"
  | "social_momentum";

export interface WorkingStyleProfile {
  stalledProject: StalledProjectStyle;
  learningStyle: LearningStyle;
  pressureRecharge: PressureRechargeStyle;
  summary: string;
  updatedAt: string;
}

export type ViaStrengthKey =
  | "creativity"
  | "curiosity"
  | "judgment"
  | "love_of_learning"
  | "perspective"
  | "bravery"
  | "perseverance"
  | "honesty"
  | "zest"
  | "love"
  | "kindness"
  | "social_intelligence"
  | "teamwork"
  | "fairness"
  | "leadership"
  | "forgiveness"
  | "humility"
  | "prudence"
  | "self_regulation"
  | "appreciation_of_beauty"
  | "gratitude"
  | "hope"
  | "humor"
  | "spirituality";

export type BigFiveTrait =
  | "extraversion"
  | "agreeableness"
  | "conscientiousness"
  | "emotionalStability"
  | "intellect";

export interface MiniIpipScores {
  means: Record<BigFiveTrait, number>;
  normalized: Record<BigFiveTrait, number>;
  responses: Record<number, number>;
  completedAt: string;
}

export interface PsychProfile {
  viaTop5: ViaStrengthKey[];
  miniIpip?: MiniIpipScores;
  coreStrengthsSummary: string[];
  growthEdgeSummary: string;
  updatedAt: string;
}

export type QuestRole = "strength_core" | "growth_edge";

export interface DailyQuestTemplate {
  id: string;
  title: string;
  description: string;
  skillId: string;
  xpReward: number;
  difficulty: QuestDifficulty;
  chapterIndex: number;
  questRole?: QuestRole;
}

export interface Quest {
  id: string;
  templateId?: string;
  type: QuestType;
  title: string;
  description: string;
  skillId: string;
  xpReward: number;
  difficulty: QuestDifficulty;
  status: QuestStatus;
  dueDate: string; // YYYY-MM-DD
  chapterIndex: number;
  proofText?: string;
  proofUrl?: string;
  proofImageDataUrl?: string;
  proofImageBytes?: number;
  completedAt?: string;
  createdAt: string;
  mechanic?: QuestMechanic;
  tier?: MilestoneTier;
  estimatedMinutes?: number;
  baseEstimatedMinutes?: number;
  promptHint?: string;
  servesGoal?: string;
  rerolled?: boolean;
  proofOutcomeMetric?: string;
  proofPrerequisiteOverride?: string;
  proofReflection?: string;
  proofCriteriaMet?: number;
  proofCriteriaTotal?: number;
  questRole?: QuestRole;
}

export type ChapterStatus = "locked" | "active" | "completed";

export interface Chapter {
  index: number; // 1..20 (4 chapters per year across 5 years, or 5-8 core phased arcs)
  yearHorizon: number; // 1..5
  title: string;
  subtitle: string;
  theme: string;
  milestoneSummary: string;
  status: ChapterStatus;
  durationDays: number; // typically 90
  requiredSkillIds: string[];
  bossTitle: string;
  startedAt?: string;
  completedAt?: string;
}

export interface ComfortBoundaries {
  physical: boolean;
  social: boolean;
  focus: boolean;
  intensity: "moderate" | "demanding" | "spartan";
  exclusions: string;
}

export type DailyLogStatus = "disciplined" | "partial" | "missed" | "inn_rest";

export interface DailyLog {
  dayKey: string; // YYYY-MM-DD
  status: DailyLogStatus;
  winNote: string;
  obstacleNote: string;
  disciplineRating: number; // 1..5
  xpEarned: number;
  xpDecayed: number;
  completedCount: number;
  missedCount: number;
  oathSwornAt?: string;
  judgedAt: string;
  verdictNote?: string;
}

export type LedgerEventType =
  | "xp_gain"
  | "level_up"
  | "decay"
  | "de_level"
  | "punishment_issued"
  | "punishment_cleared"
  | "boss_defeated"
  | "inn_rest_earned"
  | "inn_rest_used"
  | "chapter_unlocked"
  | "oath_sworn"
  | "shared_quest_completed";

export interface LedgerEvent {
  id: string;
  type: LedgerEventType;
  dayKey: string;
  timestamp: string;
  title: string;
  detail: string;
  skillId?: string;
  xpDelta?: number;
  levelDelta?: number;
}

export interface Day1Snapshot {
  capturedAt: string;
  dayKey: string;
  vision5Yr: string;
  day1Oath: string;
  archetypeClass: string;
  attributes: AttributeScores;
  skills: Array<{
    id: string;
    name: string;
    level: number;
    primaryAttribute: AttributeKey;
  }>;
}

export interface CharacterState {
  id: string;
  displayName: string;
  mode: "guest" | "cloud";
  createdAt: string;
  currentDayKey: string; // Local YYYY-MM-DD active game day
  closedDayKey?: string; // Local YYYY-MM-DD once today's Evening Check-In is sealed
  vision5Yr: string;
  currentBaseline: string;
  day1Oath: string;
  archetypeClass: string;
  archetypeTitle: string;
  archetypeBio: string;
  comfortBoundaries: ComfortBoundaries;
  realityCalibration?: RealityCalibration;
  planTier?: PlanTier;
  storageUsedBytes?: number;
  workingStyleProfile?: WorkingStyleProfile;
  psychProfile?: PsychProfile;
  recentQuestIds?: Record<string, RecentQuestEntry[]>;
  rerollsUsedByDay?: Record<string, string[]>;
  innRestTokens: number; // 0..3
  innRestScheduledForDayKey?: string;
  disciplinedStreak: number;
  bestStreak: number;
  disciplinedDaysTowardsToken: number; // 0..9 -> earns token at 10
  totalDisciplinedDays: number;
  punishmentLocked: boolean;
  activePunishmentQuestId?: string;
  oathSwornDayKey?: string;
  activeChapterIndex: number;
  chapters: Chapter[];
  skills: Skill[];
  dailyTemplates: DailyQuestTemplate[];
  quests: Quest[];
  dailyLogs: DailyLog[];
  events: LedgerEvent[];
  claimedSharedQuestIds?: string[];
  day1Snapshot: Day1Snapshot;
}

export interface JudgmentSummary {
  judgedDayKey: string;
  nextDayKey: string;
  dayStatus: DailyLogStatus;
  completedCount: number;
  missedCount: number;
  xpEarnedToday: number;
  xpDecayed: number;
  deLeveledSkills: string[];
  punishmentTriggered: boolean;
  punishmentQuestTitle?: string;
  innRestProtected: boolean;
  innRestEarned: boolean;
  newStreak: number;
}
