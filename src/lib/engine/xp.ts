import type { AttributeKey, AttributeScores, LedgerEvent, Skill } from "./types";

export const ATTRIBUTE_META: Record<
  AttributeKey,
  { label: string; short: string; color: string; description: string }
> = {
  vitality: {
    label: "Vitality",
    short: "VIT",
    color: "#3F9155",
    description: "Physical stamina, health, sleep, and bodily resilience.",
  },
  intellect: {
    label: "Intellect",
    short: "INT",
    color: "#4A82AA",
    description: "Deep study, critical thinking, memory, and mastery of ideas.",
  },
  craft: {
    label: "Craft",
    short: "CRF",
    color: "#C87A0A",
    description: "Tangible execution, building, career skill, and creative output.",
  },
  willpower: {
    label: "Willpower",
    short: "WIL",
    color: "#CC5D24",
    description: "Focus, follow-through, resisting distractions, and staying consistent.",
  },
  charisma: {
    label: "Charisma",
    short: "CHA",
    color: "#A87342",
    description: "Communication, leadership, community, and social courage.",
  },
};

export const ATTRIBUTE_KEYS: AttributeKey[] = [
  "vitality",
  "intellect",
  "craft",
  "willpower",
  "charisma",
];

/**
 * Smooth RPG XP curve: Level 1 -> 100 XP, Level 2 -> 255 XP, Level 5 -> 879 XP, Level 10 -> 2239 XP
 */
export function xpToNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(100 * Math.pow(safeLevel, 1.35));
}

export function applySkillXp(
  skill: Skill,
  xpGain: number,
  dayKey: string,
  nowIso: string = new Date().toISOString()
): {
  skill: Skill;
  levelsGained: number;
  events: LedgerEvent[];
} {
  const gain = Math.max(0, Math.round(xpGain));
  let level = skill.level;
  let currentXp = skill.currentXp + gain;
  let levelsGained = 0;

  while (currentXp >= xpToNextLevel(level)) {
    currentXp -= xpToNextLevel(level);
    level += 1;
    levelsGained += 1;
  }

  const updated: Skill = {
    ...skill,
    level,
    currentXp,
    totalXpEarned: skill.totalXpEarned + gain,
    lastPracticedDate: dayKey,
  };

  const events: LedgerEvent[] = [];
  if (gain > 0) {
    events.push({
      id: `evt_xp_${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: "xp_gain",
      dayKey,
      timestamp: nowIso,
      title: `+${gain} XP in ${skill.name}`,
      detail: `Practiced ${skill.name} toward Level ${level + 1}.`,
      skillId: skill.id,
      xpDelta: gain,
    });
  }

  if (levelsGained > 0) {
    events.push({
      id: `evt_lvl_${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: "level_up",
      dayKey,
      timestamp: nowIso,
      title: `${skill.name} reached Level ${level}!`,
      detail: `Leveled up from Lv.${skill.level} to Lv.${level}.`,
      skillId: skill.id,
      levelDelta: levelsGained,
    });
  }

  return { skill: updated, levelsGained, events };
}

/**
 * Computes 0-100 Core Attribute scores derived from Skills + Discipline consistency.
 */
export function computeAttributes(
  skills: Skill[],
  disciplinedStreak: number,
  totalDisciplinedDays: number
): AttributeScores {
  const scores: AttributeScores = {
    vitality: 12,
    intellect: 12,
    craft: 12,
    willpower: 14,
    charisma: 12,
  };

  for (const skill of skills) {
    const progressFrac = Math.min(1, skill.currentXp / Math.max(1, xpToNextLevel(skill.level)));
    const effectiveLevel = skill.level - 1 + progressFrac; // starts near 0 at Lv.1 0XP
    const primaryGain = Math.round(effectiveLevel * 9.5);
    scores[skill.primaryAttribute] += primaryGain;

    if (skill.secondaryAttribute) {
      scores[skill.secondaryAttribute] += Math.round(effectiveLevel * 4.5);
    }
  }

  // Willpower also reflects raw oath-keeping discipline
  scores.willpower += Math.min(35, disciplinedStreak * 2 + Math.floor(totalDisciplinedDays * 0.7));

  for (const key of ATTRIBUTE_KEYS) {
    scores[key] = Math.max(8, Math.min(100, Math.round(scores[key])));
  }

  return scores;
}

export function getOverallCharacterLevel(skills: Skill[]): number {
  if (skills.length === 0) return 1;
  const sum = skills.reduce((acc, s) => acc + s.level, 0);
  return Math.max(1, Math.floor(sum / skills.length));
}

export function getSkillProgressPercent(skill: Skill): number {
  const target = xpToNextLevel(skill.level);
  if (target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((skill.currentXp / target) * 100)));
}
