import type {
  CapacityMode,
  CharacterState,
  MilestoneTier,
  Quest,
  QuestProofInput,
  RealityCalibration,
} from "./types";
import { addDaysToDayKey, getLocalDateKey, isWeekendDayKey } from "./decay";
import { getOverallCharacterLevel } from "./xp";

export const DEFAULT_REALITY_CALIBRATION: RealityCalibration = {
  dailyBudgetMinutes: 90,
  weekdayCapacityMinutes: 90,
  weekendCapacityMinutes: 120,
  capacityMode: "standard",
  domainBaselines: {
    craft: "intermediate",
    charisma: "beginner",
    vitality: "intermediate",
    intellect: "intermediate",
    willpower: "beginner",
  },
  constraints: "",
  target90DayOutcome: "",
};

export const CAPACITY_MULTIPLIER: Record<CapacityMode, number> = {
  light: 0.7,
  standard: 1.0,
  deep: 1.25,
};

export const TIER_LABELS: Record<MilestoneTier, string> = {
  1: "Foundation",
  2: "Consistency",
  3: "Output",
  4: "Capstone",
};

export const TIER_XP_MULTIPLIER: Record<MilestoneTier, number> = {
  1: 1.0,
  2: 1.15,
  3: 1.35,
  4: 1.6,
};

export const TIER_DURATION_MULTIPLIER: Record<MilestoneTier, number> = {
  1: 1.0,
  2: 1.1,
  3: 1.2,
  4: 1.3,
};

export function getRealityCalibration(state: CharacterState): RealityCalibration {
  const custom = state.realityCalibration;
  if (!custom) {
    return {
      ...DEFAULT_REALITY_CALIBRATION,
      domainBaselines: { ...DEFAULT_REALITY_CALIBRATION.domainBaselines },
    };
  }
  return {
    ...DEFAULT_REALITY_CALIBRATION,
    ...custom,
    domainBaselines: {
      ...DEFAULT_REALITY_CALIBRATION.domainBaselines,
      ...(custom.domainBaselines ?? {}),
    },
  };
}

export function getTodayBudgetMinutes(
  calibration: RealityCalibration,
  dayKey: string = getLocalDateKey()
): number {
  const weekend = isWeekendDayKey(dayKey);
  const raw = weekend
    ? calibration.weekendCapacityMinutes || calibration.dailyBudgetMinutes
    : calibration.weekdayCapacityMinutes || calibration.dailyBudgetMinutes;
  return Math.max(15, Math.round(raw || DEFAULT_REALITY_CALIBRATION.dailyBudgetMinutes));
}

const DISTANCE_WORD_BEFORE_RE =
  /\b(?:run|runs|running|sprint|sprints|sprinting|swim|swims|swimming|row|rows|rowing|dash|track|jog|jogging|freestyle|distance|x|\d+x)$/i;
const DISTANCE_WORD_AFTER_RE =
  /^(?:run|runs|running|sprint|sprints|sprinting|swim|swims|swimming|row|rows|rowing|dash|track|meter|meters|metre|metres|jog|jogging|lap|laps|freestyle|intervals?)\b/i;

/**
 * Parses a focus duration from a quest title (e.g., "60m", "35 min", "1h 30m", "1.5h").
 * Defaults to 25 minutes when no explicit duration is present.
 * Avoids false-matching distance meters like "800m", "400m sprint", or "run 100m".
 */
export function parseDurationMinutesFromTitle(title: string): {
  minutes: number;
  detected: boolean;
} {
  const clamp = (mins: number) => Math.max(1, Math.min(240, Math.round(mins)));

  // 1. Match combined "1h 30m" / "2hr 15min"
  const combined = title.match(
    /\b(\d+)\s*(?:h|hr|hrs|hour|hours)\s*(\d+)\s*(?:m|min|mins|minute|minutes)\b/i
  );
  if (combined) {
    const total = Number(combined[1]) * 60 + Number(combined[2]);
    if (Number.isFinite(total) && total > 0) {
      return { minutes: clamp(total), detected: true };
    }
  }

  // 2. Match explicit minute units ("35 min", "25 minutes", "45 mins")
  const explicitMins = title.match(/\b(\d+)\s*(?:min|mins|minute|minutes)\b/i);
  if (explicitMins) {
    const val = Number(explicitMins[1]);
    if (Number.isFinite(val) && val > 0) {
      return { minutes: clamp(val), detected: true };
    }
  }

  // 3. Match short "Nm" (e.g., "60m", "35m"), rejecting meter distances (e.g., "800m", "400m sprint", "run 100m")
  const shortMinsRegex = /\b(\d+)\s*m\b/gi;
  let shortMatch: RegExpExecArray | null;
  while ((shortMatch = shortMinsRegex.exec(title)) !== null) {
    const val = Number(shortMatch[1]);
    if (!Number.isFinite(val) || val <= 0 || val > 180) continue;
    const before = title.slice(0, shortMatch.index).trim();
    const after = title.slice(shortMatch.index + shortMatch[0].length).trim();
    if (DISTANCE_WORD_BEFORE_RE.test(before) || DISTANCE_WORD_AFTER_RE.test(after)) {
      continue;
    }
    return { minutes: clamp(val), detected: true };
  }

  // 4. Match hours "1h", "1.5h", "2 hours"
  const hrsMatch = title.match(/\b(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/i);
  if (hrsMatch) {
    const val = Number(hrsMatch[1]) * 60;
    if (Number.isFinite(val) && val > 0) {
      return { minutes: clamp(val), detected: true };
    }
  }

  return { minutes: 25, detected: false };
}

export function parseMinutesFromTitle(title: string): number | null {
  const parsed = parseDurationMinutesFromTitle(title);
  return parsed.detected ? parsed.minutes : null;
}

export function estimateQuestMinutes(quest: Quest): number {
  if (typeof quest.estimatedMinutes === "number" && quest.estimatedMinutes > 0) {
    return Math.round(quest.estimatedMinutes);
  }
  return parseMinutesFromTitle(quest.title) ?? 25;
}

export interface TimeBudgetEvaluation {
  totalMinutes: number;
  budgetMinutes: number;
  overBudget: boolean;
  overByMinutes: number;
  mode: CapacityMode;
}

export function evaluateTimeBudget(
  state: CharacterState,
  dayKey: string = state.currentDayKey
): TimeBudgetEvaluation {
  const calibration = getRealityCalibration(state);
  const budgetMinutes = getTodayBudgetMinutes(calibration, dayKey);
  const todaysActiveDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === dayKey && q.status !== "missed"
  );
  const totalMinutes = todaysActiveDailies.reduce(
    (sum, q) => sum + estimateQuestMinutes(q),
    0
  );
  const overByMinutes = Math.max(0, totalMinutes - budgetMinutes);

  return {
    totalMinutes,
    budgetMinutes,
    overBudget: overByMinutes > 0,
    overByMinutes,
    mode: calibration.capacityMode,
  };
}

function scaleMinutesByFactor(baseMinutes: number, multiplier: number): number {
  return Math.max(10, Math.round((baseMinutes * multiplier) / 5) * 5);
}

export function syncDurationInDescription(
  description: string,
  previousMinutes: number,
  nextMinutes: number
): string {
  if (
    !description ||
    !Number.isFinite(previousMinutes) ||
    !Number.isFinite(nextMinutes) ||
    previousMinutes <= 0 ||
    previousMinutes === nextMinutes
  ) {
    return description;
  }
  const escapedPrev = String(Math.round(previousMinutes));
  const pattern = new RegExp(
    `\\b${escapedPrev}(\\s*-\\s*(?:minute|min)|\\s+(?:minutes|minute|mins|min)|m)\\b`,
    "gi"
  );
  return description.replace(pattern, `${Math.round(nextMinutes)}$1`);
}

function replaceLeadingDurationInTitle(title: string, minutes: number): string {
  if (/^\d{1,3}m\b/i.test(title)) {
    return title.replace(/^\d{1,3}m\b/i, `${minutes}m`);
  }
  return title;
}

/**
 * Scales today's pending/locked_in daily quest durations gently for Light (0.7x), Standard (1.0x),
 * or Deep (1.25x) capacity modes without altering streaks or completed quests.
 */
export function applyCapacityMode(
  state: CharacterState,
  mode: CapacityMode
): CharacterState {
  const currentCalibration = getRealityCalibration(state);
  const prevMode = currentCalibration.capacityMode;
  const prevMult = CAPACITY_MULTIPLIER[prevMode];
  const nextMult = CAPACITY_MULTIPLIER[mode];

  const updatedCalibration: RealityCalibration = {
    ...currentCalibration,
    capacityMode: mode,
  };

  if (prevMode === mode && state.realityCalibration?.capacityMode === mode) {
    return state;
  }

  const updatedQuests = state.quests.map((q) => {
    if (
      q.type !== "daily" ||
      q.dueDate !== state.currentDayKey ||
      (q.status !== "pending" && q.status !== "locked_in")
    ) {
      return q;
    }

    const currentMinutes = estimateQuestMinutes(q);
    const baseMinutes =
      typeof q.baseEstimatedMinutes === "number" && q.baseEstimatedMinutes > 0
        ? q.baseEstimatedMinutes
        : prevMode === "standard"
        ? currentMinutes
        : Math.max(10, Math.round(currentMinutes / prevMult));
    const nextMinutes =
      prevMode === mode ? currentMinutes : scaleMinutesByFactor(baseMinutes, nextMult);

    return {
      ...q,
      baseEstimatedMinutes: baseMinutes,
      estimatedMinutes: nextMinutes,
      title: replaceLeadingDurationInTitle(q.title, nextMinutes),
      description: syncDurationInDescription(q.description, currentMinutes, nextMinutes),
    };
  });

  return {
    ...state,
    realityCalibration: updatedCalibration,
    quests: updatedQuests,
  };
}

export function updateRealityCalibration(
  state: CharacterState,
  patch: Partial<RealityCalibration>
): CharacterState {
  const current = getRealityCalibration(state);
  const nextDaily = patch.dailyBudgetMinutes ?? current.dailyBudgetMinutes;

  const weekdaySynced =
    patch.weekdayCapacityMinutes !== undefined
      ? patch.weekdayCapacityMinutes
      : patch.dailyBudgetMinutes !== undefined &&
        current.weekdayCapacityMinutes === current.dailyBudgetMinutes
      ? patch.dailyBudgetMinutes
      : current.weekdayCapacityMinutes;

  const merged: RealityCalibration = {
    ...current,
    ...patch,
    dailyBudgetMinutes: Math.max(15, Math.round(nextDaily)),
    weekdayCapacityMinutes: Math.max(15, Math.round(weekdaySynced)),
    weekendCapacityMinutes: Math.max(
      15,
      Math.round(patch.weekendCapacityMinutes ?? current.weekendCapacityMinutes)
    ),
    capacityMode: current.capacityMode,
    domainBaselines: {
      ...current.domainBaselines,
      ...(patch.domainBaselines ?? {}),
    },
  };

  let nextState: CharacterState = {
    ...state,
    realityCalibration: merged,
  };

  if (patch.capacityMode && patch.capacityMode !== current.capacityMode) {
    nextState = applyCapacityMode(nextState, patch.capacityMode);
  } else if (patch.capacityMode) {
    nextState = {
      ...nextState,
      realityCalibration: {
        ...merged,
        capacityMode: patch.capacityMode,
      },
    };
  }

  return nextState;
}

// ---------------------------------------------------------------------------
// Tiered Proof Validation (Daily, Weekly Stretch, 90-Day Chapter Boss)
// ---------------------------------------------------------------------------

const FILLER_PHRASES = new Set([
  "done",
  "ok",
  "okay",
  "did it",
  "completed",
  "finished",
  "yes",
  "good",
  "nice",
  "great",
  "all done",
  "finished it",
  "completed it",
  "i did it",
  "yes i did it",
  "done today",
  "completed today",
  "did the quest",
  "completed quest",
  "nothing",
  "none",
  "n/a",
  "test",
  "testing",
  "asdf",
  "qwerty",
]);

const FILLER_WORDS = new Set([
  "done",
  "ok",
  "okay",
  "did",
  "it",
  "completed",
  "complete",
  "finished",
  "finish",
  "yes",
  "yep",
  "yeah",
  "good",
  "nice",
  "great",
  "cool",
  "fine",
  "all",
  "just",
  "today",
  "quest",
  "task",
  "this",
  "that",
  "i",
  "my",
  "the",
  "a",
  "an",
  "stuff",
  "things",
  "really",
  "very",
  "so",
]);

function isLowSignalFiller(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return true;

  // Reject 6+ repeated identical characters (e.g. "aaaaaaa", "1111111", "......")
  if (/(.)\1{5,}/.test(trimmed)) return true;

  // Reject strings with extremely low unique non-whitespace character count
  const compact = trimmed.toLowerCase().replace(/\s+/g, "");
  const uniqueChars = new Set(compact.split(""));
  if (uniqueChars.size < 5) return true;

  const normalized = trimmed
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized || FILLER_PHRASES.has(normalized)) return true;

  const words = normalized.split(" ").filter(Boolean);
  if (words.length > 0 && words.every((w) => FILLER_WORDS.has(w))) {
    return true;
  }

  return false;
}

export function validateDailyProof(proofText: string): { valid: boolean; error?: string } {
  const trimmed = proofText.trim();
  if (trimmed.length < 15) {
    return {
      valid: false,
      error:
        "Daily proof must be at least 15 characters describing what you concretely did or observed.",
    };
  }
  if (isLowSignalFiller(trimmed)) {
    return {
      valid: false,
      error:
        "Write specific, real proof (avoid filler like 'done', 'ok', or repeated characters) to claim XP.",
    };
  }
  return { valid: true };
}

export interface WeeklyPrerequisiteStatus {
  completedCount: number;
  requiredCount: number;
  met: boolean;
}

export const WEEKLY_PREREQUISITE_REQUIRED = 5;

export function getWeeklyPrerequisiteStatus(
  state: CharacterState,
  quest: Quest
): WeeklyPrerequisiteStatus {
  const cutoff = addDaysToDayKey(state.currentDayKey, -6);
  const recentCompletedDailies = state.quests.filter(
    (q) =>
      q.type === "daily" &&
      q.status === "completed" &&
      q.dueDate >= cutoff &&
      q.dueDate <= state.currentDayKey
  );

  const skillHasDailyTemplate = state.dailyTemplates.some(
    (t) => t.skillId === quest.skillId && t.chapterIndex <= state.activeChapterIndex
  );

  const relatedCompletions = skillHasDailyTemplate
    ? recentCompletedDailies.filter((q) => q.skillId === quest.skillId)
    : recentCompletedDailies.filter((q) => q.chapterIndex <= quest.chapterIndex);

  const completedCount = relatedCompletions.length;
  return {
    completedCount,
    requiredCount: WEEKLY_PREREQUISITE_REQUIRED,
    met: completedCount >= WEEKLY_PREREQUISITE_REQUIRED,
  };
}

export function validateWeeklyProof(
  state: CharacterState,
  quest: Quest,
  proof: QuestProofInput
): { valid: boolean; error?: string } {
  const dailyCheck = validateDailyProof(proof.proofText);
  if (!dailyCheck.valid) {
    return {
      valid: false,
      error:
        "Weekly Challenge requires a concrete proof summary (at least 15 non-filler characters).",
    };
  }

  const prereq = getWeeklyPrerequisiteStatus(state, quest);
  const overrideText = proof.proofPrerequisiteOverride?.trim() ?? "";
  if (!prereq.met && (overrideText.length < 15 || isLowSignalFiller(overrideText))) {
    return {
      valid: false,
      error: `Weekly Challenge prerequisite not met (${prereq.completedCount}/${prereq.requiredCount} related dailies in the last 7 days). Log more dailies or provide a 15+ char override justification.`,
    };
  }

  const metric = proof.proofOutcomeMetric?.trim() ?? "";
  const metricValid =
    metric.length > 0 &&
    !isLowSignalFiller(metric) &&
    (/\d/.test(metric) || metric.length >= 15);
  if (!metricValid) {
    return {
      valid: false,
      error:
        "Weekly Challenge requires a measurable outcome or number (e.g., 'Published 1,200-word writeup with 4 peer replies').",
    };
  }

  return { valid: true };
}

export interface BossCriterion {
  id: "artifact" | "metric" | "reflection" | "prerequisites";
  label: string;
  met: boolean;
}

export interface BossCriteriaStatus {
  metCount: number;
  totalCount: number;
  allMet: boolean;
  criteria: BossCriterion[];
}

function isValidHttpUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\/(?:localhost(?::\d+)?|\S+\.\S+)/i.test(trimmed);
}

export function getBossCriteriaStatus(
  state: CharacterState,
  quest: Quest,
  draftProof?: Partial<QuestProofInput>
): BossCriteriaStatus {
  const proofUrl = draftProof?.proofUrl ?? quest.proofUrl ?? "";
  const proofText = (draftProof?.proofText ?? quest.proofText ?? "").trim();
  const metricText = (draftProof?.proofOutcomeMetric ?? quest.proofOutcomeMetric ?? "").trim();
  const reflectionText = (draftProof?.proofReflection ?? quest.proofReflection ?? "").trim();

  const hasArtifact =
    isValidHttpUrl(proofUrl) || (proofText.length >= 30 && !isLowSignalFiller(proofText));

  const hasMetric = metricText.length >= 10 && !isLowSignalFiller(metricText);

  const hasReflection = reflectionText.length >= 25 && !isLowSignalFiller(reflectionText);

  const chapterCompletedQuests = state.quests.filter(
    (q) =>
      q.chapterIndex === quest.chapterIndex &&
      q.status === "completed" &&
      q.id !== quest.id
  ).length;
  const hasPrerequisites = state.totalDisciplinedDays >= 5 || chapterCompletedQuests >= 3;

  const criteria: BossCriterion[] = [
    {
      id: "artifact",
      label: "Live https:// link or tangible artifact description (30+ chars)",
      met: hasArtifact,
    },
    {
      id: "metric",
      label: "Measurable key metric or real-world impact (10+ chars)",
      met: hasMetric,
    },
    {
      id: "reflection",
      label: "Chapter reflection & lessons learned (25+ chars)",
      met: hasReflection,
    },
    {
      id: "prerequisites",
      label: "Milestone prerequisites met (5+ consistent days or 3+ chapter quests)",
      met: hasPrerequisites,
    },
  ];

  const metCount = criteria.filter((c) => c.met).length;
  return {
    metCount,
    totalCount: 4,
    allMet: metCount === 4,
    criteria,
  };
}

// ---------------------------------------------------------------------------
// Adaptive Domain Tier & Weekly Recalibration Suggestions
// ---------------------------------------------------------------------------

export interface AdaptiveDomainTier {
  tier: MilestoneTier;
  tierLabel: string;
  /** Trailing 7-day completion rate as an integer percentage (0..100). */
  trailing7DayRate: number;
  recommendation: "promote" | "hold" | "recalibrate";
  suggestionText: string;
}

export function computeAdaptiveDomainTier(
  state: CharacterState,
  skillId: string
): AdaptiveDomainTier {
  const skill = state.skills.find((s) => s.id === skillId);
  const calibration = getRealityCalibration(state);
  const overallLevel = getOverallCharacterLevel(state.skills);
  const skillLevel = skill?.level ?? 1;
  const chapter = state.activeChapterIndex;
  const baseline = skill ? calibration.domainBaselines[skill.primaryAttribute] : undefined;

  let baseTier: MilestoneTier = 1;
  if (skillLevel >= 8 || chapter >= 5 || (overallLevel >= 7 && chapter >= 4)) {
    baseTier = 4;
  } else if (skillLevel >= 5 || chapter >= 3 || (overallLevel >= 5 && skillLevel >= 4)) {
    baseTier = 3;
  } else if (
    skillLevel >= 3 ||
    chapter >= 2 ||
    (overallLevel >= 3 && baseline === "advanced")
  ) {
    baseTier = 2;
  } else {
    baseTier = 1;
  }

  const cutoff = addDaysToDayKey(state.currentDayKey, -6);
  const recentResolved = state.quests.filter(
    (q) =>
      q.type === "daily" &&
      q.skillId === skillId &&
      q.dueDate >= cutoff &&
      q.dueDate <= state.currentDayKey &&
      (q.status === "completed" || q.status === "missed")
  );

  let trailing7DayRate = 50;
  let sampleSize = recentResolved.length;

  if (recentResolved.length > 0) {
    const completed = recentResolved.filter((q) => q.status === "completed").length;
    trailing7DayRate = Math.round((completed / recentResolved.length) * 100);
  } else {
    const recentLogs = state.dailyLogs.filter(
      (l) =>
        l.dayKey >= cutoff &&
        l.dayKey <= state.currentDayKey &&
        l.status !== "inn_rest"
    );
    sampleSize = recentLogs.length;
    if (recentLogs.length > 0) {
      const consistent = recentLogs.filter((l) => l.status === "disciplined").length;
      trailing7DayRate = Math.round((consistent / recentLogs.length) * 100);
    }
  }

  let recommendation: "promote" | "hold" | "recalibrate" = "hold";
  let effectiveTier: MilestoneTier = baseTier;
  let suggestionText = `Holding at Tier ${baseTier} (${TIER_LABELS[baseTier]}) — steady momentum.`;

  if (sampleSize >= 2 && trailing7DayRate >= 75) {
    recommendation = "promote";
    effectiveTier = Math.min(4, baseTier + 1) as MilestoneTier;
    suggestionText =
      effectiveTier > baseTier
        ? `7-day completion is ${trailing7DayRate}% — promoted to Tier ${effectiveTier} (${TIER_LABELS[effectiveTier]}) with higher XP & deeper reps.`
        : `7-day completion is ${trailing7DayRate}% — operating at peak Tier 4 (Capstone) cadence.`;
  } else if (sampleSize >= 2 && trailing7DayRate < 40) {
    recommendation = "recalibrate";
    effectiveTier = Math.max(1, baseTier - 1) as MilestoneTier;
    suggestionText = `7-day completion dipped to ${trailing7DayRate}% — recalibrating lighter to Tier ${effectiveTier} (${TIER_LABELS[effectiveTier]}) to rebuild rhythm.`;
  }

  return {
    tier: effectiveTier,
    tierLabel: TIER_LABELS[effectiveTier],
    trailing7DayRate,
    recommendation,
    suggestionText,
  };
}

export interface WeeklyRecalibrationSuggestion {
  skillId: string;
  skillName: string;
  missedCount: number;
  avgDiscipline: number;
  reason: string;
  suggestion: string;
  recommendedMode: CapacityMode;
}

export function getWeeklyRecalibrationSuggestions(
  state: CharacterState
): WeeklyRecalibrationSuggestion[] {
  const cutoff = addDaysToDayKey(state.currentDayKey, -6);
  const recentLogs = state.dailyLogs.filter(
    (l) =>
      l.dayKey >= cutoff &&
      l.dayKey <= state.currentDayKey &&
      l.status !== "inn_rest"
  );

  const avgDiscipline =
    recentLogs.length > 0
      ? Number(
          (
            recentLogs.reduce((sum, l) => sum + l.disciplineRating, 0) /
            recentLogs.length
          ).toFixed(1)
        )
      : 0;

  const meaningfulObstacles = recentLogs
    .map((l) => l.obstacleNote.trim())
    .filter(
      (note) =>
        note.length > 4 &&
        note.toLowerCase() !== "none" &&
        note.toLowerCase() !== "none noted."
    );
  const latestObstacle = meaningfulObstacles[meaningfulObstacles.length - 1];

  const unlockedSkills = state.skills.filter(
    (s) => s.chapterIndex <= state.activeChapterIndex
  );

  const suggestions: WeeklyRecalibrationSuggestion[] = [];

  for (const skill of unlockedSkills) {
    const missedCount = state.quests.filter(
      (q) =>
        q.type === "daily" &&
        q.skillId === skill.id &&
        q.status === "missed" &&
        q.dueDate >= cutoff &&
        q.dueDate <= state.currentDayKey
    ).length;

    if (missedCount >= 3) {
      const obstacleClause = latestObstacle
        ? ` Recent check-in obstacle: "${latestObstacle.slice(0, 80)}".`
        : "";
      suggestions.push({
        skillId: skill.id,
        skillName: skill.name,
        missedCount,
        avgDiscipline,
        reason: `${skill.name} was missed ${missedCount} times in the last 7 days${
          avgDiscipline > 0 ? ` (avg discipline ${avgDiscipline}/5)` : ""
        }.${obstacleClause}`,
        suggestion: `Switch to Light capacity mode (0.7x duration) or lower your weekday budget for ${skill.name} until completion rebounds above 75%.`,
        recommendedMode: "light",
      });
    }
  }

  // If no single skill had 3+ tracked misses, still flag sustained low discipline across check-ins
  if (
    suggestions.length === 0 &&
    recentLogs.length >= 3 &&
    avgDiscipline > 0 &&
    avgDiscipline <= 2.5
  ) {
    const totalLogMisses = recentLogs.reduce((sum, l) => sum + l.missedCount, 0);
    const primarySkill = unlockedSkills[0];
    if (primarySkill) {
      const obstacleClause = latestObstacle
        ? ` Recurring obstacle: "${latestObstacle.slice(0, 80)}".`
        : "";
      suggestions.push({
        skillId: primarySkill.id,
        skillName: primarySkill.name,
        missedCount: totalLogMisses,
        avgDiscipline,
        reason: `Average discipline dropped to ${avgDiscipline}/5 across the last ${recentLogs.length} check-ins (${totalLogMisses} missed reps).${obstacleClause}`,
        suggestion:
          "Activate Light mode for 3–5 days to protect momentum without breaking your streak.",
        recommendedMode: "light",
      });
    }
  }

  return suggestions;
}
