import type { CharacterState, DailyLog } from "./types";
import { parseDayKeyToUtcMs } from "./decay";
import { getDictionary, interpolate, type Language } from "@/lib/i18n";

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

type TriggerBucketId = "screens" | "fatigue" | "perfectionism" | "schedule";

interface TriggerBucket {
  id: TriggerBucketId;
  keywords: string[];
}

const TRIGGER_BUCKETS: TriggerBucket[] = [
  {
    id: "screens",
    keywords: [
      "scroll",
      "phone",
      "youtube",
      "tiktok",
      "gaming",
      "game",
      "screen",
      "feed",
      "distract",
      "social",
      "lướt",
      "điện thoại",
      "mạng xã hội",
      "màn hình",
      "phân tâm",
    ],
  },
  {
    id: "fatigue",
    keywords: [
      "tired",
      "sleep",
      "fatigue",
      "exhausted",
      "late",
      "burnout",
      "energy",
      "mệt",
      "buồn ngủ",
      "thức khuya",
      "ngủ muộn",
      "kiệt sức",
      "thiếu ngủ",
    ],
  },
  {
    id: "perfectionism",
    keywords: [
      "perfect",
      "procrastin",
      "overthink",
      "overwhelm",
      "stuck",
      "avoid",
      "resistance",
      "trì hoãn",
      "cầu toàn",
      "suy nghĩ quá nhiều",
      "quá tải",
      "chần chừ",
      "ngại bắt đầu",
    ],
  },
  {
    id: "schedule",
    keywords: [
      "exam",
      "midterm",
      "class",
      "lecture",
      "dinner",
      "roommate",
      "busy",
      "meeting",
      "deadline",
      "kỳ thi",
      "kiểm tra",
      "bận",
      "họp",
      "lịch dày",
      "tăng ca",
    ],
  },
];

function getUtcDayOfWeek(dayKey: string): number {
  return new Date(parseDayKeyToUtcMs(dayKey)).getUTCDay(); // 0 = Sun, 6 = Sat
}

function isConsistentDay(log: DailyLog): boolean {
  return log.status === "disciplined" || log.status === "inn_rest";
}

function matchesKeyword(text: string, keyword: string): boolean {
  // Unicode-safe word-start match so stems like "scroll" hit "scrolling" and Vietnamese words match cleanly.
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}`, "iu").test(text);
}

/**
 * Pure deterministic Habit Pattern Recognition engine.
 * Surfaces obstacle triggers, day-of-week trends, 5-year vision alignment,
 * and one concrete adjustment for tomorrow.
 */
export function analyzeHabitPatterns(
  state: CharacterState,
  lang: Language = "en"
): HabitPatternReport {
  const dict = getDictionary(lang).engine.patterns;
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
    return (
      trimmed.length > 4 &&
      lower !== "none" &&
      lower !== "none noted." &&
      lower !== "không ghi nhận."
    );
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
      const triggerCopy = dict.triggers[top.bucket.id];

      insights.push({
        id: "pat_trigger",
        category: "trigger",
        label: dict.triggerLabel,
        headline: interpolate(dict.triggerTopHeadline, { label: triggerCopy.label }),
        evidence:
          missedWithTrigger > 0
            ? interpolate(dict.triggerTopEvidenceMissed, {
                count: top.count,
                total: frictionLogs.length,
                missed: missedWithTrigger,
                dayWord: missedWithTrigger === 1 ? dict.daySingular : dict.dayPlural,
              })
            : interpolate(dict.triggerTopEvidenceClean, {
                count: top.count,
                total: frictionLogs.length,
              }),
        adjustment: triggerCopy.adjustment,
        tone: missedWithTrigger > 0 ? "warning" : "neutral",
      });
    } else {
      insights.push({
        id: "pat_trigger_general",
        category: "trigger",
        label: dict.triggerLabel,
        headline: dict.triggerVariedHeadline,
        evidence: interpolate(dict.triggerVariedEvidence, {
          count: frictionLogs.length,
          reflectionWord:
            frictionLogs.length === 1 ? dict.reflectionSingular : dict.reflectionPlural,
        }),
        adjustment: dict.triggerVariedAdjustment,
        tone: "neutral",
      });
    }
  } else {
    insights.push({
      id: "pat_trigger_empty",
      category: "trigger",
      label: dict.triggerLabel,
      headline: dict.triggerEmptyHeadline,
      evidence: dict.triggerEmptyEvidence,
      adjustment: dict.triggerEmptyAdjustment,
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
        label: dict.consistencyLabel,
        headline: interpolate(dict.consistencyWeekendHeadline, {
          weekdayPct: weekdayConsistencyPct,
          weekendPct: weekendConsistencyPct,
        }),
        evidence: dict.consistencyWeekendEvidence,
        adjustment: dict.consistencyWeekendAdjustment,
        tone: "warning",
      });
    } else if (weekdayLogs.length > 0 && weekendLogs.length > 0 && gap <= -20) {
      insights.push({
        id: "pat_consistency_weekday",
        category: "consistency",
        label: dict.consistencyLabel,
        headline: interpolate(dict.consistencyWeekdayHeadline, {
          weekendPct: weekendConsistencyPct,
          weekdayPct: weekdayConsistencyPct,
        }),
        evidence: dict.consistencyWeekdayEvidence,
        adjustment: dict.consistencyWeekdayAdjustment,
        tone: "warning",
      });
    } else {
      const overallPct = Math.round(
        (logs.filter(isConsistentDay).length / logsAnalyzed) * 100
      );
      insights.push({
        id: "pat_consistency_steady",
        category: "consistency",
        label: dict.consistencyLabel,
        headline:
          overallPct >= 80
            ? interpolate(dict.consistencySteadyHighHeadline, { overallPct })
            : interpolate(dict.consistencySteadyBaseHeadline, { overallPct }),
        evidence: interpolate(dict.consistencySteadyEvidence, {
          avg: avgDisciplineRating,
          logs: logsAnalyzed,
          bestStreak: state.bestStreak,
        }),
        adjustment:
          overallPct >= 80
            ? dict.consistencySteadyHighAdjustment
            : dict.consistencySteadyBaseAdjustment,
        tone: overallPct >= 80 ? "positive" : "neutral",
      });
    }
  } else {
    insights.push({
      id: "pat_consistency_early",
      category: "consistency",
      label: dict.consistencyLabel,
      headline: dict.consistencyEarlyHeadline,
      evidence: interpolate(dict.consistencyEarlyEvidence, {
        logs: logsAnalyzed,
        dayWord: logsAnalyzed === 1 ? dict.daySingular : dict.dayPlural,
      }),
      adjustment: dict.consistencyEarlyAdjustment,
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
        label: dict.alignmentLabel,
        headline: interpolate(dict.alignmentSkewHeadline, {
          topSkill: topSkill.skillName,
          topPct: topSkill.sharePct,
        }),
        evidence: interpolate(dict.alignmentSkewEvidence, {
          laggingSkill: laggingSkill.skillName,
          laggingPct: laggingSkill.sharePct,
        }),
        adjustment: interpolate(dict.alignmentSkewAdjustment, {
          laggingSkill: laggingSkill.skillName,
        }),
        tone: "warning",
      });
    } else {
      insights.push({
        id: "pat_alignment_balanced",
        category: "alignment",
        label: dict.alignmentLabel,
        headline: interpolate(dict.alignmentBalancedHeadline, {
          score: visionAlignmentScore,
        }),
        evidence: interpolate(dict.alignmentBalancedEvidence, {
          topSkill: topSkill.skillName,
          topPct: topSkill.sharePct,
        }),
        adjustment: dict.alignmentBalancedAdjustment,
        tone: "positive",
      });
    }
  } else {
    insights.push({
      id: "pat_alignment_start",
      category: "alignment",
      label: dict.alignmentLabel,
      headline: dict.alignmentStartHeadline,
      evidence: dict.alignmentStartEvidence,
      adjustment: dict.alignmentStartAdjustment,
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
