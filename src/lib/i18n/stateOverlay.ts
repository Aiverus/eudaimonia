import type { CharacterState, Quest } from "@/lib/engine/types";
import {
  QUEST_LIBRARY,
  resolveQuestPlaceholders,
  type QuestLibraryTemplate,
} from "@/lib/engine/questLibrary";
import { syncDurationInDescription } from "@/lib/engine/calibration";
import { generateFallbackBuild } from "@/lib/ai/fallback";
import type { ForgedBuild } from "@/lib/ai/schemas";
import { getDictionary, getLocalizedQuestTemplate, interpolate } from "./index";
import type { Language } from "./types";

export interface TranslatedStateOverlay {
  archetypeClass: string;
  archetypeTitle: string;
  archetypeBio: string;
  skills: Array<{ id: string; name: string; description: string }>;
  chapters: Array<{
    index: number;
    title: string;
    subtitle: string;
    theme: string;
    milestoneSummary: string;
    bossTitle: string;
    bossDescription: string;
  }>;
  quests: Array<{
    id: string;
    title: string;
    description: string;
    servesGoal?: string;
    promptHint?: string;
  }>;
}

const VI_DIACRITIC_RE =
  /[ăâđêôơưĂÂĐÊÔƠƯáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/g;

const QUEST_LIBRARY_BY_ID = new Map<string, QuestLibraryTemplate>(
  QUEST_LIBRARY.map((t) => [t.id, t])
);

const FALLBACK_PRESET_SEEDS: readonly string[] = [
  "software engineer",
  "founder business",
  "research scientist",
  "creative writer designer",
  "fitness marathon athlete",
  "balanced life polymath",
];

let cachedPresetPairs: Array<{ en: ForgedBuild; vi: ForgedBuild }> | null = null;

function getFallbackPresetPairs(): Array<{ en: ForgedBuild; vi: ForgedBuild }> {
  if (!cachedPresetPairs) {
    cachedPresetPairs = FALLBACK_PRESET_SEEDS.map((seed) => ({
      en: generateFallbackBuild(seed, "", "en"),
      vi: generateFallbackBuild(seed, "", "vi"),
    }));
  }
  return cachedPresetPairs;
}

function findMatchingFallbackBuild(
  state: CharacterState,
  targetLang: Language
): { source: ForgedBuild; target: ForgedBuild } | null {
  const pairs = getFallbackPresetPairs();
  const stateSkillIds = new Set(state.skills.map((s) => s.id));
  const normalizedClass = state.archetypeClass.trim().toLowerCase();

  for (const pair of pairs) {
    const matchesEnClass = pair.en.archetypeClass.trim().toLowerCase() === normalizedClass;
    const matchesViClass = pair.vi.archetypeClass.trim().toLowerCase() === normalizedClass;
    const skillOverlap = pair.en.skills.filter((s) => stateSkillIds.has(s.id)).length;
    const matchesSkills = skillOverlap >= Math.min(3, pair.en.skills.length);

    if (matchesEnClass || matchesViClass || matchesSkills) {
      const source = matchesViClass ? pair.vi : pair.en;
      const target = targetLang === "vi" ? pair.vi : pair.en;
      return { source, target };
    }
  }
  return null;
}

function applyDurationPrefix(title: string, minutes: number): string {
  if (/^\d{1,3}[mp](?=$|[^\p{L}\p{N}])/iu.test(title)) {
    return title.replace(/^(\d{1,3})([mp])(?=$|[^\p{L}\p{N}])/iu, `${minutes}$2`);
  }
  return title;
}

function localizeServesGoalPrefix(
  servesGoal: string | undefined,
  lang: Language,
  chapterBossMap: Map<number, string>
): string | undefined {
  if (!servesGoal) return servesGoal;
  const dict = getDictionary(lang).engine.questContext;
  const match = servesGoal.match(/^(?:Chapter|Chương)\s+(\d+)(?::\s*(.+))?$/iu);
  if (!match) return servesGoal;
  const index = Number(match[1]);
  const mappedBoss = chapterBossMap.get(index);
  const bossTitle = mappedBoss ?? match[2]?.trim();
  if (bossTitle) {
    return interpolate(dict.servesChapterWithBoss, { index, bossTitle });
  }
  return interpolate(dict.servesChapterOnly, { index });
}

function stableHashHex(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Lightweight heuristic detecting whether persisted CharacterState content is Vietnamese or English.
 */
export function detectStateLanguage(state: CharacterState): Language {
  const coreText = [
    state.archetypeClass,
    state.archetypeTitle,
    state.archetypeBio,
    ...state.skills.slice(0, 5).map((s) => `${s.name} ${s.description}`),
    ...state.chapters.slice(0, 2).map((c) => `${c.title} ${c.bossTitle}`),
  ].join(" ");

  const coreMatches = coreText.match(VI_DIACRITIC_RE);
  if (coreMatches && coreMatches.length >= 2) {
    return "vi";
  }

  const questText = state.quests
    .filter((q) => q.dueDate === state.currentDayKey || q.type === "boss" || q.type === "weekly")
    .slice(0, 6)
    .map((q) => q.title)
    .join(" ");

  const questMatches = questText.match(VI_DIACRITIC_RE);
  if (questMatches && questMatches.length >= 2) {
    return "vi";
  }

  return "en";
}

/**
 * Compact deterministic fingerprint of the character's translatable surface so cached AI
 * overlays automatically refresh when new quests spawn, reroll, or character structure changes.
 */
export function getStateTranslationFingerprint(state: CharacterState): string {
  const activeQuestSigs = state.quests
    .filter(
      (q) =>
        q.dueDate === state.currentDayKey ||
        q.type === "boss" ||
        q.type === "weekly" ||
        q.type === "punishment"
    )
    .map((q) => `${q.id}:${q.templateId ?? ""}:${q.title}`)
    .sort()
    .join("|");

  const skillSigs = state.skills.map((s) => `${s.id}:${s.name}`).join("|");
  const raw = [
    state.archetypeClass,
    `ch:${state.chapters.length}:${state.activeChapterIndex}`,
    `sk:${state.skills.length}:${skillSigs}`,
    `q:${activeQuestSigs}`,
  ].join("::");

  return `v1_${stableHashHex(raw)}`;
}

/**
 * Builds an instant zero-latency local translation overlay for:
 * 1) Any fallback / sample veteran archetype, skills, chapters, boss quests, and weekly challenge
 * 2) Any daily quest spawned from the 52-template QUEST_LIBRARY (preserving placeholders & durations)
 * 3) `servesGoal` chapter prefixes
 */
export function buildLocalStateOverlay(
  state: CharacterState,
  lang: Language
): Partial<TranslatedStateOverlay> {
  const matched = findMatchingFallbackBuild(state, lang);
  const dict = getDictionary(lang).engine;

  const overlay: Partial<TranslatedStateOverlay> = {};
  const skillNameMap = new Map<string, string>(state.skills.map((s) => [s.id, s.name]));
  const chapterTitleMap = new Map<number, string>(state.chapters.map((c) => [c.index, c.title]));
  const chapterBossMap = new Map<number, string>(state.chapters.map((c) => [c.index, c.bossTitle]));

  if (matched) {
    overlay.archetypeClass = matched.target.archetypeClass;
    overlay.archetypeTitle = matched.target.archetypeTitle;
    overlay.archetypeBio = matched.target.archetypeBio;

    const targetSkillById = new Map(matched.target.skills.map((s) => [s.id, s]));
    const overlaidSkills: TranslatedStateOverlay["skills"] = [];
    for (const s of state.skills) {
      const targetSkill = targetSkillById.get(s.id);
      if (targetSkill) {
        overlaidSkills.push({
          id: s.id,
          name: targetSkill.name,
          description: targetSkill.description,
        });
        skillNameMap.set(s.id, targetSkill.name);
      }
    }
    if (overlaidSkills.length > 0) {
      overlay.skills = overlaidSkills;
    }

    const targetChapterByIndex = new Map(matched.target.chapters.map((c) => [c.index, c]));
    const overlaidChapters: TranslatedStateOverlay["chapters"] = [];
    for (const ch of state.chapters) {
      const targetCh = targetChapterByIndex.get(ch.index);
      if (targetCh) {
        overlaidChapters.push({
          index: ch.index,
          title: targetCh.title,
          subtitle: targetCh.subtitle,
          theme: targetCh.theme,
          milestoneSummary: targetCh.milestoneSummary,
          bossTitle: targetCh.bossTitle,
          bossDescription: targetCh.bossDescription,
        });
        chapterTitleMap.set(ch.index, targetCh.title);
        chapterBossMap.set(ch.index, targetCh.bossTitle);
      }
    }
    if (overlaidChapters.length > 0) {
      overlay.chapters = overlaidChapters;
    }
  }

  const activeChapterTitle =
    chapterTitleMap.get(state.activeChapterIndex) ??
    state.realityCalibration?.target90DayOutcome?.trim() ??
    dict.questContext.defaultProject;
  const settingFallback =
    state.realityCalibration?.constraints?.trim() ||
    state.currentBaseline?.trim() ||
    dict.questContext.defaultSetting;
  const settingContext =
    settingFallback.length > 48 ? `${settingFallback.slice(0, 45).trim()}...` : settingFallback;

  const overlaidQuests: TranslatedStateOverlay["quests"] = [];

  for (const quest of state.quests) {
    // 1. Quest Library daily templates (instant 100% deterministic EN/VI translation)
    if (quest.templateId && QUEST_LIBRARY_BY_ID.has(quest.templateId)) {
      const tpl = QUEST_LIBRARY_BY_ID.get(quest.templateId)!;
      const localized = getLocalizedQuestTemplate(tpl, lang);
      const placeholderCtx = {
        project: activeChapterTitle,
        skill: skillNameMap.get(quest.skillId) ?? quest.skillId,
        setting: settingContext,
      };
      const targetMinutes =
        typeof quest.estimatedMinutes === "number" && quest.estimatedMinutes > 0
          ? Math.round(quest.estimatedMinutes)
          : tpl.defaultMinutes;

      const title = applyDurationPrefix(
        resolveQuestPlaceholders(localized.title, placeholderCtx),
        targetMinutes
      );
      const description = syncDurationInDescription(
        resolveQuestPlaceholders(localized.description, placeholderCtx),
        tpl.defaultMinutes,
        targetMinutes
      );
      const promptHint = resolveQuestPlaceholders(localized.promptHint, placeholderCtx);
      const servesGoal = localizeServesGoalPrefix(quest.servesGoal, lang, chapterBossMap);

      overlaidQuests.push({
        id: quest.id,
        title,
        description,
        servesGoal,
        promptHint,
      });
      continue;
    }

    // 2. Matched fallback Chapter Boss quests
    if (quest.type === "boss" && matched) {
      const targetCh = matched.target.chapters.find((c) => c.index === quest.chapterIndex);
      if (targetCh) {
        overlaidQuests.push({
          id: quest.id,
          title: targetCh.bossTitle,
          description: targetCh.bossDescription,
          servesGoal: interpolate(dict.questContext.servesChapterWithBoss, {
            index: targetCh.index,
            bossTitle: targetCh.bossTitle,
          }),
          promptHint: dict.bootstrap.bossPromptHint,
        });
        continue;
      }
    }

    // 3. Matched fallback Weekly Challenge
    if (quest.type === "weekly" && matched) {
      const normalizedTitle = quest.title.trim().toLowerCase();
      const matchesSourceWeekly =
        normalizedTitle === matched.source.weeklyChallenge.title.trim().toLowerCase() ||
        normalizedTitle === matched.target.weeklyChallenge.title.trim().toLowerCase();
      if (matchesSourceWeekly) {
        overlaidQuests.push({
          id: quest.id,
          title: matched.target.weeklyChallenge.title,
          description: matched.target.weeklyChallenge.description,
          servesGoal: localizeServesGoalPrefix(quest.servesGoal, lang, chapterBossMap),
          promptHint: dict.bootstrap.weeklyPromptHint,
        });
        continue;
      }
    }

    // 4. Localize servesGoal prefix for any other quest if needed
    const localizedServes = localizeServesGoalPrefix(quest.servesGoal, lang, chapterBossMap);
    if (localizedServes && localizedServes !== quest.servesGoal) {
      overlaidQuests.push({
        id: quest.id,
        title: quest.title,
        description: quest.description,
        servesGoal: localizedServes,
      });
    }
  }

  if (overlaidQuests.length > 0) {
    overlay.quests = overlaidQuests;
  }

  return overlay;
}

/**
 * Non-destructively overlays local + AI translations onto `state` for display without mutating
 * IDs, numeric XP/levels, `estimatedMinutes`, or persisted storage state.
 */
export function applyStateTranslationOverlay(
  state: CharacterState,
  lang: Language,
  aiOverlay?: TranslatedStateOverlay | null
): CharacterState {
  const local = buildLocalStateOverlay(state, lang);

  const localSkillMap = new Map((local.skills ?? []).map((s) => [s.id, s]));
  const aiSkillMap = new Map((aiOverlay?.skills ?? []).map((s) => [s.id, s]));

  const localChapterMap = new Map((local.chapters ?? []).map((c) => [c.index, c]));
  const aiChapterMap = new Map((aiOverlay?.chapters ?? []).map((c) => [c.index, c]));

  const localQuestMap = new Map((local.quests ?? []).map((q) => [q.id, q]));
  const aiQuestMap = new Map((aiOverlay?.quests ?? []).map((q) => [q.id, q]));

  const nextSkills = state.skills.map((skill) => {
    const fromAi = aiSkillMap.get(skill.id);
    const fromLocal = localSkillMap.get(skill.id);
    if (!fromAi && !fromLocal) return skill;
    return {
      ...skill,
      name: fromAi?.name || fromLocal?.name || skill.name,
      description: fromAi?.description || fromLocal?.description || skill.description,
    };
  });

  const nextChapters = state.chapters.map((ch) => {
    const fromAi = aiChapterMap.get(ch.index);
    const fromLocal = localChapterMap.get(ch.index);
    if (!fromAi && !fromLocal) return ch;
    return {
      ...ch,
      title: fromAi?.title || fromLocal?.title || ch.title,
      subtitle: fromAi?.subtitle || fromLocal?.subtitle || ch.subtitle,
      theme: fromAi?.theme || fromLocal?.theme || ch.theme,
      milestoneSummary:
        fromAi?.milestoneSummary || fromLocal?.milestoneSummary || ch.milestoneSummary,
      bossTitle: fromAi?.bossTitle || fromLocal?.bossTitle || ch.bossTitle,
    };
  });

  const nextQuests: Quest[] = state.quests.map((quest) => {
    const isLibraryTemplate = Boolean(
      quest.templateId && QUEST_LIBRARY_BY_ID.has(quest.templateId)
    );
    const fromLocal = localQuestMap.get(quest.id);
    const fromAi = aiQuestMap.get(quest.id);
    const bossAiChapter = quest.type === "boss" ? aiChapterMap.get(quest.chapterIndex) : undefined;
    if (!fromAi && !fromLocal && !bossAiChapter) return quest;

    // For curated 52-template quests, prefer deterministic local translation (preserves exact
    // user-approved copy and duration scaling); for AI/custom quests, prefer AI overlay.
    const primary = isLibraryTemplate ? fromLocal ?? fromAi : fromAi ?? fromLocal;
    const secondary = isLibraryTemplate ? fromAi : fromLocal;

    return {
      ...quest,
      title:
        primary?.title ||
        secondary?.title ||
        bossAiChapter?.bossTitle ||
        quest.title,
      description:
        primary?.description ||
        secondary?.description ||
        bossAiChapter?.bossDescription ||
        quest.description,
      servesGoal: primary?.servesGoal ?? secondary?.servesGoal ?? quest.servesGoal,
      promptHint: fromLocal?.promptHint ?? quest.promptHint,
    };
  });

  return {
    ...state,
    archetypeClass: aiOverlay?.archetypeClass || local.archetypeClass || state.archetypeClass,
    archetypeTitle: aiOverlay?.archetypeTitle || local.archetypeTitle || state.archetypeTitle,
    archetypeBio: aiOverlay?.archetypeBio || local.archetypeBio || state.archetypeBio,
    skills: nextSkills,
    chapters: nextChapters,
    quests: nextQuests,
  };
}
