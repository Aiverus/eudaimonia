import type { LedgerEvent, Skill, SkillStatus } from "./types";
import { xpToNextLevel } from "./xp";

/**
 * Parses a canonical YYYY-MM-DD day key into UTC midnight timestamp for DST-safe calendar arithmetic.
 */
export function parseDayKeyToUtcMs(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function formatUtcMsToDayKey(ms: number): string {
  const date = new Date(ms);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns the local calendar YYYY-MM-DD key using local Date getters (never toISOString()).
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const getLocalTodayDayKey = getLocalDateKey;

export function isWeekendDayKey(dayKey: string): boolean {
  const day = new Date(parseDayKeyToUtcMs(dayKey)).getUTCDay();
  return day === 0 || day === 6;
}

export function daysBetweenDayKeys(fromDayKey: string, toDayKey: string): number {
  const diffMs = parseDayKeyToUtcMs(toDayKey) - parseDayKeyToUtcMs(fromDayKey);
  return Math.round(diffMs / 86_400_000);
}

export function addDaysToDayKey(dayKey: string, days: number): string {
  return formatUtcMsToDayKey(parseDayKeyToUtcMs(dayKey) + days * 86_400_000);
}

export function getSkillStatus(skill: Skill, currentDayKey: string): SkillStatus {
  const idleDays = Math.max(0, daysBetweenDayKeys(skill.lastPracticedDate, currentDayKey));
  if (idleDays <= 1) return "thriving";
  if (idleDays < skill.decayGraceDays) return "steady";
  if (idleDays === skill.decayGraceDays) return "rusty";
  return "decaying";
}

export interface DecayResult {
  skills: Skill[];
  totalXpDecayed: number;
  deLeveledSkills: string[];
  events: LedgerEvent[];
}

/**
 * Applies one day of hardcore skill decay during Midnight Judgment.
 * Active skills neglected beyond decayGraceDays lose 12% of their current level bar (min 15 XP)
 * and can de-level if XP drops below 0 while above Level 1.
 *
 * `practiceableSkillIds` (optional) restricts decay to skills the player actually has a recurring
 * way to practice (a daily template or weekly challenge). Skills with no quest attached can't be
 * trained, so they must not decay.
 */
export function applyDailyDecay(
  skills: Skill[],
  activeChapterIndex: number,
  judgedDayKey: string,
  nowIso: string = new Date().toISOString(),
  practiceableSkillIds?: Set<string>
): DecayResult {
  let totalXpDecayed = 0;
  const deLeveledSkills: string[] = [];
  const events: LedgerEvent[] = [];

  const updatedSkills = skills.map((skill) => {
    // Only decay unlocked/active skills
    if (skill.chapterIndex > activeChapterIndex) {
      return skill;
    }

    if (practiceableSkillIds && !practiceableSkillIds.has(skill.id)) {
      return skill;
    }

    const idleDays = daysBetweenDayKeys(skill.lastPracticedDate, judgedDayKey);
    if (idleDays <= skill.decayGraceDays) {
      return skill;
    }

    // Cannot decay below Level 1 with 0 XP
    if (skill.level === 1 && skill.currentXp === 0) {
      return skill;
    }

    const rawLoss = Math.max(15, Math.round(xpToNextLevel(skill.level) * 0.12));
    let nextLevel = skill.level;
    let nextXp = skill.currentXp - rawLoss;
    let actualLoss = rawLoss;
    let deLeveled = false;

    if (nextXp < 0) {
      if (nextLevel > 1) {
        nextLevel -= 1;
        nextXp = Math.round(xpToNextLevel(nextLevel) * 0.75);
        actualLoss = skill.currentXp + (xpToNextLevel(nextLevel) - nextXp);
        deLeveled = true;
      } else {
        actualLoss = skill.currentXp;
        nextXp = 0;
      }
    }

    if (actualLoss <= 0 && !deLeveled) {
      return skill;
    }

    totalXpDecayed += actualLoss;

    events.push({
      id: `evt_dec_${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: "decay",
      dayKey: judgedDayKey,
      timestamp: nowIso,
      title: `${skill.name} decayed (-${actualLoss} XP)`,
      detail: `Neglected for ${idleDays} days without practice.`,
      skillId: skill.id,
      xpDelta: -actualLoss,
    });

    if (deLeveled) {
      deLeveledSkills.push(skill.name);
      events.push({
        id: `evt_dlvl_${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: "de_level",
        dayKey: judgedDayKey,
        timestamp: nowIso,
        title: `${skill.name} dropped to Level ${nextLevel}`,
        detail: `Prolonged neglect caused ${skill.name} to lose a full level.`,
        skillId: skill.id,
        levelDelta: -1,
      });
    }

    return {
      ...skill,
      level: nextLevel,
      currentXp: nextXp,
    };
  });

  return {
    skills: updatedSkills,
    totalXpDecayed,
    deLeveledSkills,
    events,
  };
}
