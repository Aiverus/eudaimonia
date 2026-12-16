import type {
  AttributeKey,
  AttributeScores,
  CharacterState,
  DailyLogStatus,
  Day1Snapshot,
  Skill,
} from "./types";
import { addDaysToDayKey, daysBetweenDayKeys } from "./decay";
import { ATTRIBUTE_KEYS, ATTRIBUTE_META, computeAttributes } from "./xp";

export function createDay1Snapshot(params: {
  dayKey: string;
  vision5Yr: string;
  day1Oath: string;
  archetypeClass: string;
  skills: Skill[];
  nowIso?: string;
}): Day1Snapshot {
  const attributes = computeAttributes(params.skills, 0, 0);
  return {
    capturedAt: params.nowIso ?? new Date().toISOString(),
    dayKey: params.dayKey,
    vision5Yr: params.vision5Yr,
    day1Oath: params.day1Oath,
    archetypeClass: params.archetypeClass,
    attributes,
    skills: params.skills.map((s) => ({
      id: s.id,
      name: s.name,
      level: s.level,
      primaryAttribute: s.primaryAttribute,
    })),
  };
}

export interface ThenVsNowComparison {
  daysSinceStart: number;
  day1Attributes: AttributeScores;
  currentAttributes: AttributeScores;
  radarData: Array<{
    attribute: string;
    key: AttributeKey;
    day1: number;
    now: number;
    delta: number;
  }>;
  skillDeltas: Array<{
    id: string;
    name: string;
    day1Level: number;
    currentLevel: number;
    levelDelta: number;
    totalXpEarned: number;
  }>;
  totalQuestsCompleted: number;
  bossesDefeated: number;
  punishmentsCleared: number;
  totalXpEarned: number;
  totalXpDecayed: number;
  day1Oath: string;
  latestReflection?: {
    dayKey: string;
    winNote: string;
    obstacleNote: string;
    disciplineRating: number;
  };
}

export function computeThenVsNow(state: CharacterState): ThenVsNowComparison {
  const currentAttributes = computeAttributes(
    state.skills,
    state.disciplinedStreak,
    state.totalDisciplinedDays
  );
  const day1Attributes = state.day1Snapshot.attributes;
  const daysSinceStart = Math.max(
    1,
    daysBetweenDayKeys(state.day1Snapshot.dayKey, state.currentDayKey) + 1
  );

  const radarData = ATTRIBUTE_KEYS.map((key) => ({
    attribute: ATTRIBUTE_META[key].label,
    key,
    day1: day1Attributes[key],
    now: currentAttributes[key],
    delta: currentAttributes[key] - day1Attributes[key],
  }));

  const day1SkillMap = new Map(state.day1Snapshot.skills.map((s) => [s.id, s.level]));
  const skillDeltas = state.skills.map((skill) => {
    const startLvl = day1SkillMap.get(skill.id) ?? 1;
    return {
      id: skill.id,
      name: skill.name,
      day1Level: startLvl,
      currentLevel: skill.level,
      levelDelta: skill.level - startLvl,
      totalXpEarned: skill.totalXpEarned,
    };
  });

  const totalQuestsCompleted = state.quests.filter((q) => q.status === "completed").length;
  const bossesDefeated = state.events.filter((e) => e.type === "boss_defeated").length;
  const punishmentsCleared = state.events.filter((e) => e.type === "punishment_cleared").length;
  const totalXpEarned = state.skills.reduce((sum, s) => sum + s.totalXpEarned, 0);
  const totalXpDecayed = state.events
    .filter((e) => e.type === "decay" && typeof e.xpDelta === "number")
    .reduce((sum, e) => sum + Math.abs(e.xpDelta ?? 0), 0);

  const sortedLogs = [...state.dailyLogs].sort((a, b) => b.dayKey.localeCompare(a.dayKey));
  const latest = sortedLogs[0];

  return {
    daysSinceStart,
    day1Attributes,
    currentAttributes,
    radarData,
    skillDeltas,
    totalQuestsCompleted,
    bossesDefeated,
    punishmentsCleared,
    totalXpEarned,
    totalXpDecayed,
    day1Oath: state.day1Snapshot.day1Oath,
    latestReflection: latest
      ? {
          dayKey: latest.dayKey,
          winNote: latest.winNote,
          obstacleNote: latest.obstacleNote,
          disciplineRating: latest.disciplineRating,
        }
      : undefined,
  };
}

export interface XpSeriesPoint {
  dayKey: string;
  label: string;
  xpEarned: number;
  xpDecayed: number;
  cumulativeNetXp: number;
}

export function buildXpHistorySeries(
  state: CharacterState,
  windowDays: number = 14
): XpSeriesPoint[] {
  const logMap = new Map(state.dailyLogs.map((l) => [l.dayKey, l]));
  const startDay = addDaysToDayKey(state.currentDayKey, -(windowDays - 1));
  const points: XpSeriesPoint[] = [];
  let runningNet = 0;

  // XP earned on the (not yet judged) current day comes from the event ledger so Boss/Weekly
  // quests (whose dueDate is in the future) are counted too.
  const liveTodayXp = state.events
    .filter((e) => e.type === "xp_gain" && e.dayKey === state.currentDayKey)
    .reduce((sum, e) => sum + Math.max(0, e.xpDelta ?? 0), 0);

  for (let i = 0; i < windowDays; i++) {
    const dk = addDaysToDayKey(startDay, i);
    const log = logMap.get(dk);
    const earned =
      dk === state.currentDayKey && !log ? liveTodayXp : (log?.xpEarned ?? 0);
    const decayed = log?.xpDecayed ?? 0;
    runningNet = Math.max(0, runningNet + earned - decayed);
    points.push({
      dayKey: dk,
      label: dk.slice(5), // MM-DD
      xpEarned: earned,
      xpDecayed: decayed,
      cumulativeNetXp: runningNet,
    });
  }

  return points;
}

export interface HeatmapCell {
  dayKey: string;
  status: DailyLogStatus | "today" | "empty";
  xpEarned: number;
  xpDecayed: number;
  winNote?: string;
}

export function buildConsistencyHeatmap(
  state: CharacterState,
  totalDays: number = 56
): HeatmapCell[] {
  const logMap = new Map(state.dailyLogs.map((l) => [l.dayKey, l]));
  const startDay = addDaysToDayKey(state.currentDayKey, -(totalDays - 1));
  const cells: HeatmapCell[] = [];

  for (let i = 0; i < totalDays; i++) {
    const dk = addDaysToDayKey(startDay, i);
    const log = logMap.get(dk);
    if (log) {
      cells.push({
        dayKey: dk,
        status: log.status,
        xpEarned: log.xpEarned,
        xpDecayed: log.xpDecayed,
        winNote: log.winNote,
      });
    } else if (dk === state.currentDayKey) {
      cells.push({
        dayKey: dk,
        status: "today",
        xpEarned: 0,
        xpDecayed: 0,
      });
    } else {
      cells.push({
        dayKey: dk,
        status: "empty",
        xpEarned: 0,
        xpDecayed: 0,
      });
    }
  }

  return cells;
}
