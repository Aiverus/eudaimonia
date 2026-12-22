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
import { getDictionary, interpolate, type Language } from "@/lib/i18n";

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

export function getTierLabel(tier: MilestoneTier, lang: Language = "en"): string {
  return getDictionary(lang).engine.tiers[tier] ?? TIER_LABELS[tier];
}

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
  /(?:^|[^\p{L}\p{N}])(?:run|runs|running|sprint|sprints|sprinting|swim|swims|swimming|row|rows|rowing|dash|track|jog|jogging|freestyle|distance|x|\d+x|chạy|chay|bơi|boi|đạp|dap|bộ|bo|cự\s+ly|quãng\s+đường)$/iu;
const DISTANCE_WORD_AFTER_RE =
  /^(?:run|runs|running|sprint|sprints|sprinting|swim|swims|swimming|row|rows|rowing|dash|track|meter|meters|metre|metres|jog|jogging|lap|laps|freestyle|intervals?|chạy|chay|bơi|boi|mét|met|vòng|vong|nước\s+rút)(?=$|[^\p{L}\p{N}])/iu;

/**
 * Parses a focus duration from a quest title in English or Vietnamese
 * (e.g., "60m", "35 min", "1h 30m", "1.5h", "60p", "45 phút", "1g 30p", "1 giờ 30 phút", "1.5 giờ", "2g").
 * Defaults to 25 minutes when no explicit duration is present.
 * Avoids false-matching distance meters like "800m", "400m sprint", "run 100m", or "chạy 400m".
 */
export function parseDurationMinutesFromTitle(title: string): {
  minutes: number;
  detected: boolean;
} {
  const clamp = (mins: number) => Math.max(1, Math.min(240, Math.round(mins)));

  // 1. Match combined hours + minutes ("1h 30m", "2hr 15min", "1g 30p", "1 giờ 30 phút")
  const combined = title.match(
    /(?:^|[^\p{L}\p{N}])(\d+)\s*(?:hours?|hrs?|hr|h|giờ|g)\s*(\d+)\s*(?:minutes?|mins?|min|m|phút|p)(?=$|[^\p{L}\p{N}])/iu
  );
  if (combined) {
    const total = Number(combined[1]) * 60 + Number(combined[2]);
    if (Number.isFinite(total) && total > 0) {
      return { minutes: clamp(total), detected: true };
    }
  }

  // 2. Match explicit minute units ("35 min", "25 minutes", "45 mins", "45 phút")
  const explicitMins = title.match(
    /(?:^|[^\p{L}\p{N}])(\d+)\s*(?:minutes?|mins?|min|phút)(?=$|[^\p{L}\p{N}])/iu
  );
  if (explicitMins) {
    const val = Number(explicitMins[1]);
    if (Number.isFinite(val) && val > 0) {
      return { minutes: clamp(val), detected: true };
    }
  }

  // 3. Match Vietnamese short "Np" (e.g., "60p", "45p")
  const viShortMinsRegex = /(?:^|[^\p{L}\p{N}])(\d+)\s*p(?=$|[^\p{L}\p{N}])/giu;
  let viShortMatch: RegExpExecArray | null;
  while ((viShortMatch = viShortMinsRegex.exec(title)) !== null) {
    const val = Number(viShortMatch[1]);
    if (!Number.isFinite(val) || val <= 0 || val > 180) continue;
    return { minutes: clamp(val), detected: true };
  }

  // 4. Match short "Nm" (e.g., "60m", "35m"), rejecting meter distances (e.g., "800m", "400m sprint", "run 100m", "chạy 400m")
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

  // 5. Match hours "1h", "1.5h", "2 hours", "1.5 giờ", "2g" (reject weight like "200g")
  const hrsRegex =
    /(?:^|[^\p{L}\p{N}])(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|hr|h|giờ|g)(?=$|[^\p{L}\p{N}])/giu;
  let hrsMatch: RegExpExecArray | null;
  while ((hrsMatch = hrsRegex.exec(title)) !== null) {
    const rawHours = Number(hrsMatch[1].replace(",", "."));
    const unit = hrsMatch[2].toLowerCase();
    if (!Number.isFinite(rawHours) || rawHours <= 0) continue;
    if (unit === "g" && rawHours > 12) continue;
    return { minutes: clamp(rawHours * 60), detected: true };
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

export function evaluateDailyFeasibility(
  state: CharacterState,
  dayKey: string = state.currentDayKey,
  _lang: Language = "en"
): TimeBudgetEvaluation {
  void _lang;
  return evaluateTimeBudget(state, dayKey);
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
    `(?<![\\p{L}\\p{N}])${escapedPrev}(\\s*-\\s*(?:minute|min)|\\s+(?:minutes|minute|mins|min|phút)|[mp])(?![\\p{L}\\p{N}])`,
    "giu"
  );
  return description.replace(pattern, `${Math.round(nextMinutes)}$1`);
}

function replaceLeadingDurationInTitle(title: string, minutes: number): string {
  const match = title.match(/^(\d{1,3})([mp])(?=$|[^\p{L}\p{N}])/iu);
  if (match) {
    return title.replace(/^(\d{1,3})([mp])(?=$|[^\p{L}\p{N}])/iu, `${minutes}$2`);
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
  "xong",
  "xong rồi",
  "đã xong",
  "đã làm",
  "hoàn thành",
  "làm xong",
  "rồi",
  "ổn",
  "tốt",
  "không có gì",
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
  "xong",
  "rồi",
  "đã",
  "làm",
  "hoàn",
  "thành",
  "ổn",
  "tốt",
  "nay",
  "hôm",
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

export function validateDailyProof(
  proofText: string,
  lang: Language = "en"
): { valid: boolean; error?: string } {
  const dict = getDictionary(lang).engine.proofValidation;
  const trimmed = proofText.trim();
  if (trimmed.length < 15) {
    return {
      valid: false,
      error: dict.dailyTooShort,
    };
  }
  if (isLowSignalFiller(trimmed)) {
    return {
      valid: false,
      error: dict.dailyFiller,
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
  proof: QuestProofInput,
  lang: Language = "en"
): { valid: boolean; error?: string } {
  const dict = getDictionary(lang).engine.proofValidation;
  const dailyCheck = validateDailyProof(proof.proofText, lang);
  if (!dailyCheck.valid) {
    return {
      valid: false,
      error: dict.weeklySummaryRequired,
    };
  }

  const prereq = getWeeklyPrerequisiteStatus(state, quest);
  const overrideText = proof.proofPrerequisiteOverride?.trim() ?? "";
  if (!prereq.met && (overrideText.length < 15 || isLowSignalFiller(overrideText))) {
    return {
      valid: false,
      error: interpolate(dict.weeklyPrereqNotMet, {
        completed: prereq.completedCount,
        required: prereq.requiredCount,
      }),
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
      error: dict.weeklyMetricRequired,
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
  draftProof?: Partial<QuestProofInput>,
  lang: Language = "en"
): BossCriteriaStatus {
  const criteriaDict = getDictionary(lang).engine.proofValidation.bossCriteria;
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
      label: criteriaDict.artifact,
      met: hasArtifact,
    },
    {
      id: "metric",
      label: criteriaDict.metric,
      met: hasMetric,
    },
    {
      id: "reflection",
      label: criteriaDict.reflection,
      met: hasReflection,
    },
    {
      id: "prerequisites",
      label: criteriaDict.prerequisites,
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

export function validateBossProof(
  state: CharacterState,
  quest: Quest,
  proof: QuestProofInput,
  lang: Language = "en"
): { valid: boolean; error?: string; status: BossCriteriaStatus } {
  const status = getBossCriteriaStatus(state, quest, proof, lang);
  if (!status.allMet) {
    const dict = getDictionary(lang).engine.proofValidation;
    const missing = status.criteria.find((c) => !c.met);
    return {
      valid: false,
      status,
      error: interpolate(dict.bossCriteriaMissing, {
        total: status.totalCount,
        met: status.metCount,
        missing: missing?.label ?? dict.bossDefaultMissing,
      }),
    };
  }
  return { valid: true, status };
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
  skillId: string,
  lang: Language = "en"
): AdaptiveDomainTier {
  const adaptiveDict = getDictionary(lang).engine.adaptive;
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
  let suggestionText = interpolate(adaptiveDict.hold, {
    tier: baseTier,
    label: getTierLabel(baseTier, lang),
  });

  if (sampleSize >= 2 && trailing7DayRate >= 75) {
    recommendation = "promote";
    effectiveTier = Math.min(4, baseTier + 1) as MilestoneTier;
    const effLabel = getTierLabel(effectiveTier, lang);
    suggestionText =
      effectiveTier > baseTier
        ? interpolate(adaptiveDict.promote, {
            rate: trailing7DayRate,
            tier: effectiveTier,
            label: effLabel,
          })
        : interpolate(adaptiveDict.promotePeak, {
            rate: trailing7DayRate,
            label: effLabel,
          });
  } else if (sampleSize >= 2 && trailing7DayRate < 40) {
    recommendation = "recalibrate";
    effectiveTier = Math.max(1, baseTier - 1) as MilestoneTier;
    suggestionText = interpolate(adaptiveDict.recalibrate, {
      rate: trailing7DayRate,
      tier: effectiveTier,
      label: getTierLabel(effectiveTier, lang),
    });
  }

  return {
    tier: effectiveTier,
    tierLabel: getTierLabel(effectiveTier, lang),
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
  state: CharacterState,
  lang: Language = "en"
): WeeklyRecalibrationSuggestion[] {
  const dict = getDictionary(lang).engine.recalibration;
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
        note.toLowerCase() !== "none noted." &&
        note.toLowerCase() !== "không ghi nhận."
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
      const disciplineClause =
        avgDiscipline > 0
          ? interpolate(dict.disciplineClause, { avg: avgDiscipline })
          : "";
      const obstacleClause = latestObstacle
        ? interpolate(dict.obstacleClause, { obstacle: latestObstacle.slice(0, 80) })
        : "";
      suggestions.push({
        skillId: skill.id,
        skillName: skill.name,
        missedCount,
        avgDiscipline,
        reason: interpolate(dict.skillMissedReason, {
          skillName: skill.name,
          count: missedCount,
          disciplineClause,
          obstacleClause,
        }),
        suggestion: interpolate(dict.skillSuggestion, { skillName: skill.name }),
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
        ? interpolate(dict.recurringObstacleClause, {
            obstacle: latestObstacle.slice(0, 80),
          })
        : "";
      suggestions.push({
        skillId: primarySkill.id,
        skillName: primarySkill.name,
        missedCount: totalLogMisses,
        avgDiscipline,
        reason: interpolate(dict.lowDisciplineReason, {
          avg: avgDiscipline,
          logs: recentLogs.length,
          misses: totalLogMisses,
          obstacleClause,
        }),
        suggestion: dict.lowDisciplineSuggestion,
        recommendedMode: "light",
      });
    }
  }

  return suggestions;
}

export const buildWeeklyRecalibration = getWeeklyRecalibrationSuggestions;
