import type { CharacterState, DailyLog } from "./types";
import { parseDayKeyToUtcMs } from "./decay";

export type PatternCategory = "trigger" | "consistency" | "alignment";
export type PatternTone = "positive" | "warning" | "neutral";

export interface PatternInsight {
  id: string;
  category: PatternCategory;
  label: string;
  headline: string;
  evidence: string;
  adjustment: string;
  tone: PatternTone;
}

export interface HabitPatternReport {
  hasEnoughData: boolean;
  logsAnalyzed: number;
  visionAlignmentScore: number; // 0..100
  weekdayConsistencyPct: number;
  weekendConsistencyPct: number;
  avgDisciplineRating: number;
  insights: PatternInsight[];
  skillShare: Array<{
    skillId: string;
    skillName: string;
    xp: number;
    sharePct: number;
  }>;
}

interface TriggerBucket {
  id: string;
  label: string;
  keywords: string[];
  adjustment: string;
}

const TRIGGER_BUCKETS: TriggerBucket[] = [
  {
    id: "screens",
    label: "late-night scrolling & screens",
    keywords: ["scroll", "phone", "youtube", "tiktok", "gaming", "game", "screen", "feed", "distract", "social"],
    adjustment: "Park your phone in another room for the first 45 minutes of your core quest tomorrow.",
  },
  {
    id: "fatigue",
    label: "low energy & late sleep",
    keywords: ["tired", "sleep", "fatigue", "exhausted", "late", "burnout", "energy"],
    adjustment: "Front-load your hardest quest earlier in the day before evening fatigue sets in.",
  },
  {
    id: "perfectionism",
    label: "overthinking & perfectionism",
    keywords: ["perfect", "procrastin", "overthink", "overwhelm", "stuck", "avoid", "resistance"],
    adjustment: "Shrink tomorrow's starting barrier: commit to just 10 imperfect minutes to break inertia.",
  },
  {
    id: "schedule",
    label: "packed schedule & exams",
    keywords: ["exam", "midterm", "class", "lecture", "dinner", "roommate", "busy", "meeting", "deadline"],
    adjustment: "Schedule a protected 30-minute morning block tomorrow — or use a Planned Rest Day in advance for exam days.",
  },
];

function getUtcDayOfWeek(dayKey: string): number {
  return new Date(parseDayKeyToUtcMs(dayKey)).getUTCDay(); // 0 = Sun, 6 = Sat
}

function isConsistentDay(log: DailyLog): boolean {
  return log.status === "disciplined" || log.status === "inn_rest";
}

function matchesKeyword(text: string, keyword: string): boolean {
  // Word-start match so stems like "scroll" hit "scrolling" but "late" doesn't hit "chocolate".
  return new RegExp(`\\b${keyword}`, "i").test(text);
}

/**
 * Pure deterministic Habit Pattern Recognition engine.
 * Surfaces obstacle triggers, day-of-week trends, 5-year vision alignment,
 * and one concrete adjustment for tomorrow.
 */
export function analyzeHabitPatterns(state: CharacterState): HabitPatternReport {
  const logs = [...state.dailyLogs].sort((a, b) => a.dayKey.localeCompare(b.dayKey));
  const logsAnalyzed = logs.length;

  // 1. Skill balance & 5-year vision alignment
  const unlockedSkills = state.skills.filter(
    (s) => s.chapterIndex <= state.activeChapterIndex
  );
  const totalSkillXp = unlockedSkills.reduce((sum, s) => sum + s.totalXpEarned, 0);

  const skillShare = unlockedSkills
    .map((s) => ({
      skillId: s.id,
      skillName: s.name,
      xp: s.totalXpEarned,
      sharePct: totalSkillXp > 0 ? Math.round((s.totalXpEarned / totalSkillXp) * 100) : 0,
    }))
    .sort((a, b) => b.xp - a.xp);

  // Vision alignment rewards both active consistency and balanced effort across unlocked skills
  let visionAlignmentScore = 75;
  if (unlockedSkills.length > 0 && totalSkillXp > 0) {
    const idealShare = 100 / unlockedSkills.length;
    const totalDeviation = skillShare.reduce(
      (sum, item) => sum + Math.abs(item.sharePct - idealShare),
      0
    );
    const balanceScore = Math.max(0, 100 - totalDeviation * 0.65);
    const consistencyRate =
      logsAnalyzed > 0
        ? (logs.filter(isConsistentDay).length / logsAnalyzed) * 100
        : 80;
    visionAlignmentScore = Math.round(balanceScore * 0.55 + consistencyRate * 0.45);
  } else if (logsAnalyzed > 0) {
    visionAlignmentScore = Math.round(
      (logs.filter(isConsistentDay).length / logsAnalyzed) * 100
    );
  }

  // 2. Weekday vs Weekend consistency
  const weekdayLogs = logs.filter((l) => {
    const d = getUtcDayOfWeek(l.dayKey);
    return d >= 1 && d <= 5;
  });
  const weekendLogs = logs.filter((l) => {
    const d = getUtcDayOfWeek(l.dayKey);
    return d === 0 || d === 6;
  });

  const weekdayConsistencyPct =
    weekdayLogs.length > 0
      ? Math.round((weekdayLogs.filter(isConsistentDay).length / weekdayLogs.length) * 100)
      : 0;
  const weekendConsistencyPct =
    weekendLogs.length > 0
      ? Math.round((weekendLogs.filter(isConsistentDay).length / weekendLogs.length) * 100)
      : 0;

  const avgDisciplineRating =
    logsAnalyzed > 0
      ? Number(
          (
            logs.reduce((sum, l) => sum + l.disciplineRating, 0) / logsAnalyzed
          ).toFixed(1)
        )
      : 0;

  const insights: PatternInsight[] = [];

  // Insight A: Obstacle & Trigger Pattern
  const frictionLogs = logs.filter((l) => {
    const trimmed = l.obstacleNote?.trim() ?? "";
    const lower = trimmed.toLowerCase();
    return trimmed.length > 4 && lower !== "none" && lower !== "none noted.";
  });

  if (frictionLogs.length > 0) {
    const bucketCounts = TRIGGER_BUCKETS.map((bucket) => {
      const matches = frictionLogs.filter((log) => {
        const text = log.obstacleNote;
        return bucket.keywords.some((kw) => matchesKeyword(text, kw));
      });
      return { bucket, count: matches.length };
    }).sort((a, b) => b.count - a.count);

    const top = bucketCounts[0];
    if (top && top.count > 0) {
      const missedWithTrigger = logs.filter(
        (l) =>
          (l.status === "partial" || l.status === "missed") &&
          top.bucket.keywords.some((kw) => matchesKeyword(l.obstacleNote, kw))
      ).length;

      insights.push({
        id: "pat_trigger",
        category: "trigger",
        label: "Obstacle Pattern",
        headline: `Your #1 friction trigger is ${top.bucket.label}`,
        evidence:
          missedWithTrigger > 0
            ? `Mentioned in ${top.count} of ${frictionLogs.length} evening reflections, including ${missedWithTrigger} missed/partial day${missedWithTrigger === 1 ? "" : "s"}.`
            : `Appeared in ${top.count} of your last ${frictionLogs.length} reflections — catching it early keeps your streak intact.`,
        adjustment: top.bucket.adjustment,
        tone: missedWithTrigger > 0 ? "warning" : "neutral",
      });
    } else {
      insights.push({
        id: "pat_trigger_general",
        category: "trigger",
        label: "Obstacle Pattern",
        headline: "Friction is varied — no single trap dominates yet",
        evidence: `Reviewed ${frictionLogs.length} evening reflection${frictionLogs.length === 1 ? "" : "s"}. Keep logging exact obstacles to reveal hidden triggers.`,
        adjustment: "Keep your evening check-in specific (mention the exact time and distraction).",
        tone: "neutral",
      });
    }
  } else {
    insights.push({
      id: "pat_trigger_empty",
      category: "trigger",
      label: "Obstacle Pattern",
      headline: "Log 2–3 evening check-ins to unlock trigger detection",
      evidence:
        "Once you log what gets in your way each night, Eudaimonia automatically surfaces recurring derailers.",
      adjustment: "Complete tonight's 60-second evening check-in with one honest obstacle.",
      tone: "neutral",
    });
  }

  // Insight B: Consistency & Day-of-Week Trend
  if (logsAnalyzed >= 3) {
    const gap = weekdayConsistencyPct - weekendConsistencyPct;
    if (weekendLogs.length > 0 && gap >= 20) {
      insights.push({
        id: "pat_consistency_weekend",
        category: "consistency",
        label: "Consistency Trend",
        headline: `Strong weekdays (${weekdayConsistencyPct}%), softer weekends (${weekendConsistencyPct}%)`,
        evidence: `You reliably hit your quests Mon–Fri, but unstructured weekends account for most broken streaks.`,
        adjustment: "Anchor your shortest daily quest right after waking up on Saturday and Sunday.",
        tone: "warning",
      });
    } else if (weekdayLogs.length > 0 && weekendLogs.length > 0 && gap <= -20) {
      insights.push({
        id: "pat_consistency_weekday",
        category: "consistency",
        label: "Consistency Trend",
        headline: `High weekend focus (${weekendConsistencyPct}%), weekday crunch (${weekdayConsistencyPct}%)`,
        evidence: `Classes or workdays are squeezing out your daily reps compared to weekends.`,
        adjustment: "Shift 1 daily quest to a 25-minute morning block before lectures or work start.",
        tone: "warning",
      });
    } else {
      const overallPct = Math.round(
        (logs.filter(isConsistentDay).length / logsAnalyzed) * 100
      );
      insights.push({
        id: "pat_consistency_steady",
        category: "consistency",
        label: "Consistency Trend",
        headline:
          overallPct >= 80
            ? `Steady rhythm across the week (${overallPct}% consistent)`
            : `Building baseline consistency (${overallPct}% disciplined days)`,
        evidence: `Average self-rated discipline is ${avgDisciplineRating}/5 across ${logsAnalyzed} logged days (best streak: ${state.bestStreak}d).`,
        adjustment:
          overallPct >= 80
            ? "Your daily rhythm is solid — make steady progress toward your active 90-day Chapter Milestone this week."
            : "Focus on completing your single highest-leverage quest before noon tomorrow.",
        tone: overallPct >= 80 ? "positive" : "neutral",
      });
    }
  } else {
    insights.push({
      id: "pat_consistency_early",
      category: "consistency",
      label: "Consistency Trend",
      headline: "Your weekly rhythm is calibrating",
      evidence: `${logsAnalyzed} day${logsAnalyzed === 1 ? "" : "s"} logged so far. After 3 days, weekday vs. weekend trends will appear here.`,
      adjustment: "Protect your first 3-day streak — consistency beats intensity early on.",
      tone: "neutral",
    });
  }

  // Insight C: 5-Year Vision Alignment Check
  if (skillShare.length >= 2 && totalSkillXp > 0) {
    const topSkill = skillShare[0];
    const laggingSkill = skillShare[skillShare.length - 1];
    const skewed = topSkill.sharePct >= 50 && laggingSkill.sharePct <= 15;

    if (skewed) {
      insights.push({
        id: "pat_alignment_skew",
        category: "alignment",
        label: "5-Year Vision Alignment",
        headline: `Drifting heavy on ${topSkill.skillName} (${topSkill.sharePct}% of XP)`,
        evidence: `${laggingSkill.skillName} accounts for only ${laggingSkill.sharePct}% of your effort — leaving a blind spot in your 5-year vision.`,
        adjustment: `Prioritize ${laggingSkill.skillName} first tomorrow so your 5-year build stays balanced.`,
        tone: "warning",
      });
    } else {
      insights.push({
        id: "pat_alignment_balanced",
        category: "alignment",
        label: "5-Year Vision Alignment",
        headline: `Well-aligned with your 5-year vision (${visionAlignmentScore}% score)`,
        evidence: `Effort is distributed cleanly across ${topSkill.skillName} (${topSkill.sharePct}%) and your other core pillars.`,
        adjustment: "Keep compounding daily reps — you're on track for your Chapter 1 milestone.",
        tone: "positive",
      });
    }
  } else {
    insights.push({
      id: "pat_alignment_start",
      category: "alignment",
      label: "5-Year Vision Alignment",
      headline: "Day 1 alignment locked to your 5-year goal",
      evidence:
        "Complete your first quests to measure how your daily effort maps to each pillar of your future self.",
      adjustment: "Finish one quest today with a brief proof note to start compounding.",
      tone: "positive",
    });
  }

  return {
    hasEnoughData: logsAnalyzed >= 3,
    logsAnalyzed,
    visionAlignmentScore,
    weekdayConsistencyPct,
    weekendConsistencyPct,
    avgDisciplineRating,
    insights,
    skillShare,
  };
}
