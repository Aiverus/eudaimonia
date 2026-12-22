import type {
  AttributeKey,
  CharacterState,
  MilestoneTier,
  Quest,
  QuestDifficulty,
  QuestMechanic,
  RecentQuestEntry,
  Skill,
} from "./types";
import { addDaysToDayKey, daysBetweenDayKeys } from "./decay";
import {
  CAPACITY_MULTIPLIER,
  computeAdaptiveDomainTier,
  getRealityCalibration,
  syncDurationInDescription,
  TIER_DURATION_MULTIPLIER,
  TIER_XP_MULTIPLIER,
} from "./calibration";
import {
  getDictionary,
  getLocalizedQuestTemplate,
  interpolate,
  type Language,
} from "@/lib/i18n";

export type QuestLibraryDomain = AttributeKey;

export interface QuestLibraryTemplate {
  id: string;
  domain: QuestLibraryDomain;
  mechanic: QuestMechanic;
  tier: MilestoneTier;
  defaultMinutes: number;
  xp: number;
  promptHint: string;
  title: string;
  description: string;
}

export const QUEST_LIBRARY: QuestLibraryTemplate[] = [
  // =========================================================================
  // COMMUNICATION & OUTREACH (charisma) — 12 quests
  // =========================================================================
  {
    id: "lib_cha_01",
    domain: "charisma",
    mechanic: "observe",
    tier: 1,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Name who you observed, the specific strength you noticed, and why it stood out.",
    title: "Notice One Specific Strength in Someone Today",
    description:
      "Pay attention to one thing someone around {setting} does well today, and write down what made it effective.",
  },
  {
    id: "lib_cha_02",
    domain: "charisma",
    mechanic: "interact",
    tier: 1,
    defaultMinutes: 15,
    xp: 40,
    promptHint: "Share who you complimented, the exact detail you praised, and how they reacted.",
    title: "Give One Specific, Genuine Compliment",
    description:
      "Compliment one person on something specific they built, said, or handled well today.",
  },
  {
    id: "lib_cha_03",
    domain: "charisma",
    mechanic: "interact",
    tier: 1,
    defaultMinutes: 20,
    xp: 45,
    promptHint: "Note who you spoke with, how you opened the conversation, and one thing you learned.",
    title: "Start a Short Friendly Conversation",
    description:
      "Say hello and have a brief 2-minute chat with someone new or someone you rarely talk to in {setting}.",
  },
  {
    id: "lib_cha_04",
    domain: "charisma",
    mechanic: "challenge",
    tier: 2,
    defaultMinutes: 20,
    xp: 45,
    promptHint: "List the 3 follow-up questions you asked and the most surprising answer you heard.",
    title: "Ask 3 Follow-Up Questions in One Conversation",
    description:
      "In a real conversation today, ask 3 genuinely curious follow-up questions before talking about yourself.",
  },
  {
    id: "lib_cha_05",
    domain: "charisma",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Write what you summarized back and whether they confirmed you understood them.",
    title: "Summarize Someone's Point Before Replying",
    description:
      "During a conversation about {project} or daily life, repeat the other person's main point in your own words to make sure you understood them.",
  },
  {
    id: "lib_cha_06",
    domain: "charisma",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Note who you reached out to, why them, and what you asked or offered.",
    title: "Reconnect With 2 People You Respect",
    description:
      "Send 2–3 short, thoughtful messages to classmates, peers, or mentors connected to {skill}.",
  },
  {
    id: "lib_cha_07",
    domain: "charisma",
    mechanic: "create",
    tier: 2,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Summarize your 90-second story's setup, turning point, and takeaway.",
    title: "Practice Telling a 90-Second Story Out Loud",
    description:
      "Outline and speak aloud (or record a voice memo of) a clear 90-second story about a real lesson from {project}.",
  },
  {
    id: "lib_cha_08",
    domain: "charisma",
    mechanic: "interact",
    tier: 3,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Share who you asked, your exact question, and the most useful advice they gave.",
    title: "Ask Someone for Honest Advice",
    description:
      "Ask someone whose judgment you trust for their honest opinion on one specific decision in {project}.",
  },
  {
    id: "lib_cha_09",
    domain: "charisma",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Log the name and specific detail you recalled and used naturally.",
    title: "Remember and Use Someone's Name and Detail",
    description:
      "Intentionally remember and use someone's name along with one detail they mentioned earlier.",
  },
  {
    id: "lib_cha_10",
    domain: "charisma",
    mechanic: "execute",
    tier: 3,
    defaultMinutes: 20,
    xp: 45,
    promptHint: "Note which speaking habit you spotted in take 1 and how take 2 improved.",
    title: "Record and Improve a 2-Minute Explanation",
    description:
      "Record yourself explaining {project} for 2 minutes, listen for filler words or rushing, and record one cleaner take.",
  },
  {
    id: "lib_cha_11",
    domain: "charisma",
    mechanic: "challenge",
    tier: 4,
    defaultMinutes: 25,
    xp: 55,
    promptHint: "State the direct ask you made, who you asked, and the outcome (yes, no, or next step).",
    title: "Make One Clear, Direct Request",
    description:
      "Ask clearly and politely for one thing that helps your {skill} (feedback, an introduction, help, or a boundary) without over-apologizing.",
  },
  {
    id: "lib_cha_12",
    domain: "charisma",
    mechanic: "reflect",
    tier: 3,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Name the moment you hesitated, why it felt awkward, and what you will say next time.",
    title: "Reflect on One Awkward Conversation",
    description:
      "Think back to one tense or hesitant social moment this week, note why it felt awkward, and write down what you will say next time.",
  },

  // =========================================================================
  // BUILDING & EXECUTION (craft) — 10 quests
  // =========================================================================
  {
    id: "lib_crf_01",
    domain: "craft",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 60,
    xp: 55,
    promptHint: "State exactly what you built or finished during the uninterrupted session.",
    title: "60m Focused Work Session on Your Main Project",
    description:
      "Put your phone in another room and spend 60 minutes working directly on {project} without switching tabs.",
  },
  {
    id: "lib_crf_02",
    domain: "craft",
    mechanic: "create",
    tier: 1,
    defaultMinutes: 35,
    xp: 50,
    promptHint: "Name the small piece of work you finished and where it lives (commit, draft, or link).",
    title: "Finish and Share One Small Piece of Work",
    description:
      "Take one small part of {project} from rough draft to finished output today (a commit, draft, design, or note).",
  },
  {
    id: "lib_crf_03",
    domain: "craft",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 30,
    xp: 50,
    promptHint: "Log who reviewed your work and the #1 piece of honest feedback you received.",
    title: "Show Your Work to One Real Person for Feedback",
    description:
      "Share a piece of {project} with a real user, classmate, or peer and write down their honest reaction.",
  },
  {
    id: "lib_crf_04",
    domain: "craft",
    mechanic: "execute",
    tier: 2,
    defaultMinutes: 40,
    xp: 50,
    promptHint: "Describe the blocker you fixed and how much smoother the workflow is now.",
    title: "40m Fix Your Biggest Workflow Blocker",
    description:
      "Spend 40 minutes fixing the single most annoying bug, mess, or setup issue slowing down {skill}.",
  },
  {
    id: "lib_crf_05",
    domain: "craft",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 25,
    xp: 40,
    promptHint: "List the tasks you removed or postponed and the main deliverable you protected.",
    title: "Cut Low-Priority Tasks From Your To-Do List",
    description:
      "Review your task list for {project} and remove or postpone at least 2 low-impact items so you can focus on what matters.",
  },
  {
    id: "lib_crf_06",
    domain: "craft",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Name the example you studied and 2–3 concrete ideas you can borrow or avoid.",
    title: "Study One Great Example in Your Field",
    description:
      "Spend 30 minutes studying a strong example or product in {skill} and write down 3 concrete ideas you can apply to {project}.",
  },
  {
    id: "lib_crf_07",
    domain: "craft",
    mechanic: "create",
    tier: 3,
    defaultMinutes: 30,
    xp: 50,
    promptHint: "Summarize the decision you chose, the main trade-off, and how you will measure success.",
    title: "Write a One-Page Decision Note",
    description:
      "Write a short note on one open decision in {project}: list the options, trade-offs, and the path you are choosing.",
  },
  {
    id: "lib_crf_08",
    domain: "craft",
    mechanic: "challenge",
    tier: 3,
    defaultMinutes: 30,
    xp: 55,
    promptHint: "Share what you posted or sent, where it went live, and any initial replies.",
    title: "Share a Short Progress Update Publicly",
    description:
      "Post or send a clear update, demo, or short write-up showing what you built or learned in {skill} this week.",
  },
  {
    id: "lib_crf_09",
    domain: "craft",
    mechanic: "create",
    tier: 3,
    defaultMinutes: 35,
    xp: 50,
    promptHint: "Name the workflow or part you documented and what unclear steps you fixed.",
    title: "Write Clear How-To Notes for Your Project",
    description:
      "Clean up instructions, README notes, or steps for {project} so your future self (or someone new) could pick it up in 5 minutes.",
  },
  {
    id: "lib_crf_10",
    domain: "craft",
    mechanic: "reflect",
    tier: 4,
    defaultMinutes: 25,
    xp: 45,
    promptHint: "List the 3 risks you identified and the one preventative step you took today.",
    title: "Spot 3 Risks That Could Slow Your Project",
    description:
      "List the 3 most likely reasons {project} could stall over the next 90 days, and take one step to prevent the biggest one today.",
  },

  // =========================================================================
  // HEALTH & ENERGY (vitality) — 10 quests
  // =========================================================================
  {
    id: "lib_vit_01",
    domain: "vitality",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 35,
    xp: 45,
    promptHint: "Log the exercises, sets/reps, or intensity you completed.",
    title: "35m Strength or Bodyweight Workout",
    description:
      "Complete a 35-minute strength or bodyweight training session for {skill} with steady form and log what you did.",
  },
  {
    id: "lib_vit_02",
    domain: "vitality",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 30,
    xp: 40,
    promptHint: "Note your route, duration or distance, and how you felt afterward.",
    title: "30m Brisk Outdoor Walk Without Your Phone",
    description:
      "Take a 30-minute brisk walk or light jog outside without scrolling on your phone.",
  },
  {
    id: "lib_vit_03",
    domain: "vitality",
    mechanic: "create",
    tier: 1,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "Name the tight areas you stretched (hips, shoulders, upper back) and exercises done.",
    title: "20m Stretching & Posture Reset",
    description:
      "Spend 20 minutes stretching tight hips, shoulders, and upper back to undo desk stiffness.",
  },
  {
    id: "lib_vit_04",
    domain: "vitality",
    mechanic: "observe",
    tier: 1,
    defaultMinutes: 15,
    xp: 30,
    promptHint: "Note what time you went outside, water drunk, and how awake you felt.",
    title: "Get 15m of Morning Sunlight & Water",
    description:
      "Step outside for 10–15 minutes of natural morning light and drink a full glass of water before checking social feeds.",
  },
  {
    id: "lib_vit_05",
    domain: "vitality",
    mechanic: "challenge",
    tier: 3,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Log your interval structure (e.g., 6x30s sprints) and effort level.",
    title: "25m Cardio Intervals Session",
    description:
      "Complete 25 minutes of structured cardio intervals (running, cycling, jump rope, or stairs) with steady recovery breaks.",
  },
  {
    id: "lib_vit_06",
    domain: "vitality",
    mechanic: "execute",
    tier: 2,
    defaultMinutes: 30,
    xp: 40,
    promptHint: "Record your screen-off time, wind-down routine, and target bedtime.",
    title: "Turn Off Screens 30m Before Bed",
    description:
      "Put away bright screens 30 minutes before sleep and dim your room so you wake up rested for {project}.",
  },
  {
    id: "lib_vit_07",
    domain: "vitality",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Identify your sharpest focus hours, afternoon dip time, and one schedule tweak.",
    title: "Notice Your Peak Energy Hours Today",
    description:
      "Pay attention to when your focus feels sharpest and when it dips across {setting} today, and note the best time for hard work.",
  },
  {
    id: "lib_vit_08",
    domain: "vitality",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "State what meal or snack you swapped and how your afternoon energy felt.",
    title: "Swap One Processed Snack for a Whole-Food Meal",
    description:
      "Choose one balanced, high-protein whole-food meal or snack today instead of sugary or processed convenience food.",
  },
  {
    id: "lib_vit_09",
    domain: "vitality",
    mechanic: "reflect",
    tier: 1,
    defaultMinutes: 15,
    xp: 30,
    promptHint: "Note the breathing method used and how your stress shifted (1-10).",
    title: "15m Slow Breathing & Stress Reset",
    description:
      "Spend 10–15 minutes doing slow nasal or box breathing in a quiet spot to lower stress and clear your head.",
  },
  {
    id: "lib_vit_10",
    domain: "vitality",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 30,
    xp: 40,
    promptHint: "Log the light movement you did (and who joined, if anyone) plus how your body felt.",
    title: "30m Light Recovery Movement",
    description:
      "Do 30 minutes of easy, low-intensity movement—a relaxed walk, gentle swim, or light stretch—to help your body recover.",
  },

  // =========================================================================
  // LEARNING & DEEP STUDY (intellect) — 10 quests
  // =========================================================================
  {
    id: "lib_int_01",
    domain: "intellect",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 45,
    xp: 50,
    promptHint: "List the topics you tested yourself on without notes and what gaps you found.",
    title: "45m Test Yourself From Memory (No Notes)",
    description:
      "Close your notes for 45 minutes and write down everything you can recall on key topics in {skill}, then check what you missed.",
  },
  {
    id: "lib_int_02",
    domain: "intellect",
    mechanic: "create",
    tier: 2,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Name the concept you explained from scratch and the jargon you simplified.",
    title: "30m Explain One Hard Concept in Simple Words",
    description:
      "Pick one difficult idea in {skill} and write a clear 1-page explanation in everyday language, as if teaching a beginner.",
  },
  {
    id: "lib_int_03",
    domain: "intellect",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 35,
    xp: 45,
    promptHint: "Cite what you read and the 3 clearest takeaways you wrote down.",
    title: "35m Read One Important Source & Take 3 Notes",
    description:
      "Spend 35 minutes reading a core chapter, paper, or guide related to {project} and write 3 clear takeaways.",
  },
  {
    id: "lib_int_04",
    domain: "intellect",
    mechanic: "challenge",
    tier: 3,
    defaultMinutes: 40,
    xp: 55,
    promptHint: "Record how many problems you attempted, your score, and the hardest snag.",
    title: "40m Practice Problems Under a Timer",
    description:
      "Work through challenging practice problems in {skill} for 40 minutes without checking hints or solutions until the timer ends.",
  },
  {
    id: "lib_int_05",
    domain: "intellect",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 25,
    xp: 40,
    promptHint: "Describe 2–3 mistakes you reviewed and the simple check that prevents each one.",
    title: "25m Review Recent Mistakes & How to Fix Them",
    description:
      "Look over 2–3 recent mistakes in {skill} for 25 minutes and write down the simple check that prevents repeating each one.",
  },
  {
    id: "lib_int_06",
    domain: "intellect",
    mechanic: "create",
    tier: 1,
    defaultMinutes: 25,
    xp: 40,
    promptHint: "Describe the connections you sketched and one idea that clicked.",
    title: "25m Sketch a One-Page Concept Map",
    description:
      "Spend 25 minutes drawing a 1-page diagram showing how the main ideas in {skill} connect to {project}.",
  },
  {
    id: "lib_int_07",
    domain: "intellect",
    mechanic: "interact",
    tier: 3,
    defaultMinutes: 25,
    xp: 45,
    promptHint: "Share who you taught or asked and what question deepened your understanding.",
    title: "25m Teach a Topic to Someone or Ask a Mentor",
    description:
      "Spend 25 minutes explaining a tricky concept aloud to a friend, or bring 2 prepared questions to office hours or a mentor.",
  },
  {
    id: "lib_int_08",
    domain: "intellect",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "Log how many flashcards you reviewed or created and the toughest one learned.",
    title: "20m Review Flashcards or Study Notes",
    description:
      "Spend 20 minutes clearing your review flashcards or writing 8 clear question-and-answer cards from today's {skill} session.",
  },
  {
    id: "lib_int_09",
    domain: "intellect",
    mechanic: "observe",
    tier: 3,
    defaultMinutes: 25,
    xp: 45,
    promptHint: "Summarize the strongest objection you wrote and whether it changed your plan.",
    title: "25m Challenge Your Own Plan's Weak Spots",
    description:
      "Spend 25 minutes writing down the strongest arguments against your current approach to {project} so you can spot blind spots early.",
  },
  {
    id: "lib_int_10",
    domain: "intellect",
    mechanic: "reflect",
    tier: 4,
    defaultMinutes: 30,
    xp: 50,
    promptHint: "List the 5 takeaways you wrote and the #1 next step they unlock.",
    title: "30m Summarize What You Learned in 5 Bullet Points",
    description:
      "Spend 30 minutes distilling your recent study in {skill} into 5 clear bullet points you can use directly on {project}.",
  },

  // =========================================================================
  // FOCUS & CONSISTENCY (willpower) — 10 quests
  // =========================================================================
  {
    id: "lib_wil_01",
    domain: "willpower",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 45,
    xp: 50,
    promptHint: "Note where you left your phone and what you finished during the session.",
    title: "45m Deep Work With Phone in Another Room",
    description:
      "Leave your phone outside your room and work on {project} for 45 uninterrupted minutes.",
  },
  {
    id: "lib_wil_02",
    domain: "willpower",
    mechanic: "challenge",
    tier: 1,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Share what you did instead of scrolling during your first 30 minutes awake.",
    title: "30m Morning Routine Before Checking Any Feeds",
    description:
      "Spend your first 30 minutes awake getting ready, moving, or planning—without opening social media, news, or messages.",
  },
  {
    id: "lib_wil_03",
    domain: "willpower",
    mechanic: "observe",
    tier: 1,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "Name the 2 distractions you spotted and how you made each harder to reach.",
    title: "Remove 2 Distractions From Your Workspace",
    description:
      "Spot 2 things in {setting} that pull your attention away and make them harder to reach (log out, block a site, or clear your desk).",
  },
  {
    id: "lib_wil_04",
    domain: "willpower",
    mechanic: "challenge",
    tier: 2,
    defaultMinutes: 35,
    xp: 50,
    promptHint: "Name the task you started with and how long resistance lasted once you began.",
    title: "35m Start With the Task You Have Been Avoiding",
    description:
      "Spend 35 minutes working on the single task on {project} you have been putting off before checking email or easy chores.",
  },
  {
    id: "lib_wil_05",
    domain: "willpower",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Describe the urge you noticed, what triggered it, and how you returned to work.",
    title: "Pause 3 Minutes Before Giving In to a Distraction",
    description:
      "When you feel the urge to check your phone or switch tasks today, wait 3 minutes, write down what triggered it, and return to {skill}.",
  },
  {
    id: "lib_wil_06",
    domain: "willpower",
    mechanic: "create",
    tier: 2,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Write at least 2 of the 'If distracted, then I will...' rules you created.",
    title: "Write 3 'If Distracted, Then I Will...' Rules",
    description:
      "Write 3 simple 'If [distraction happens], then I will [specific response]' rules for {setting} and keep them visible where you work.",
  },
  {
    id: "lib_wil_07",
    domain: "willpower",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 15,
    xp: 40,
    promptHint: "Note who you messaged and the specific task you committed to finishing.",
    title: "Send a Quick Progress Check-In to a Friend",
    description:
      "Send a short message to a friend or study partner sharing the one thing on {project} you are finishing today.",
  },
  {
    id: "lib_wil_08",
    domain: "willpower",
    mechanic: "execute",
    tier: 3,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Log your cutoff time and what helped you stick to it tonight.",
    title: "Shut Down Screens at a Set Evening Cutoff",
    description:
      "Close work tabs and entertainment screens at a set time tonight (at least 30 minutes early) so tomorrow's {skill} session starts fresh.",
  },
  {
    id: "lib_wil_09",
    domain: "willpower",
    mechanic: "reflect",
    tier: 3,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Share which habit held up, where you slipped, and the adjustment you chose.",
    title: "Review Your Weekly Habits & Add One Guardrail",
    description:
      "Spend 20 minutes checking which habits held up this week, where you slipped, and one practical adjustment for tomorrow.",
  },
  {
    id: "lib_wil_10",
    domain: "willpower",
    mechanic: "challenge",
    tier: 4,
    defaultMinutes: 60,
    xp: 60,
    promptHint: "Report how long you focused, what you finished, and if you avoided switching tabs.",
    title: "60m Distraction-Free Single-Task Session",
    description:
      "Mute all notifications, keep only one work window open, and focus on {project} for 60 uninterrupted minutes.",
  },
];

export function getQuestDomainForSkill(skill: Skill): QuestLibraryDomain {
  return skill.primaryAttribute;
}

export function getTemplatesForDomain(domain: QuestLibraryDomain): QuestLibraryTemplate[] {
  return QUEST_LIBRARY.filter((t) => t.domain === domain);
}

export function resolveQuestPlaceholders(
  text: string,
  context: { project: string; skill: string; setting: string }
): string {
  return text
    .replace(/\{project\}/g, context.project)
    .replace(/\{skill\}/g, context.skill)
    .replace(/\{setting\}/g, context.setting);
}

export function buildServesGoalLabel(
  state: CharacterState,
  lang: Language = "en"
): string {
  const dict = getDictionary(lang).engine.questContext;
  const activeChapter =
    state.chapters.find((c) => c.index === state.activeChapterIndex) ?? state.chapters[0];
  if (!activeChapter) {
    return interpolate(dict.servesChapterOnly, { index: state.activeChapterIndex });
  }
  return interpolate(dict.servesChapterWithBoss, {
    index: activeChapter.index,
    bossTitle: activeChapter.bossTitle,
  });
}

export function pruneRecentQuestEntries(
  entries: RecentQuestEntry[],
  referenceDayKey: string,
  maxAgeDays: number = 14
): RecentQuestEntry[] {
  return entries.filter((entry) => {
    const age = daysBetweenDayKeys(entry.dayKey, referenceDayKey);
    return age >= 0 && age <= maxAgeDays;
  });
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function difficultyForTier(tier: MilestoneTier): QuestDifficulty {
  if (tier <= 1) return "easy";
  if (tier <= 2) return "medium";
  return "hard";
}

function deriveSettingContext(state: CharacterState, lang: Language = "en"): string {
  const constraints = state.realityCalibration?.constraints?.trim();
  if (constraints && constraints.length >= 4) {
    return constraints.length > 48 ? `${constraints.slice(0, 45).trim()}...` : constraints;
  }
  const baseline = state.currentBaseline?.trim();
  if (baseline && baseline.length >= 4) {
    return baseline.length > 48 ? `${baseline.slice(0, 45).trim()}...` : baseline;
  }
  return getDictionary(lang).engine.questContext.defaultSetting;
}

function deriveProjectContext(state: CharacterState, lang: Language = "en"): string {
  const activeChapter =
    state.chapters.find((c) => c.index === state.activeChapterIndex) ?? state.chapters[0];
  if (activeChapter?.title?.trim()) {
    return activeChapter.title.trim();
  }
  const target = state.realityCalibration?.target90DayOutcome?.trim();
  if (target) return target;
  return getDictionary(lang).engine.questContext.defaultProject;
}

function applyDurationToTitle(title: string, minutes: number): string {
  if (/^\d{1,3}[mp](?=$|[^\p{L}\p{N}])/iu.test(title)) {
    return title.replace(/^(\d{1,3})([mp])(?=$|[^\p{L}\p{N}])/iu, `${minutes}$2`);
  }
  return title;
}

export interface SelectRotatedQuestOptions {
  avoidMechanic?: QuestMechanic;
  preferredTier?: MilestoneTier;
  nowIso?: string;
  lang?: Language;
}

/**
 * Selects a rotated daily quest for `skill` on `dayKey`, enforcing:
 * (a) never reuse a templateId within the last 7 days in `recentQuestIds[domain]`
 * (b) avoid repeating the same mechanic on consecutive days in that domain
 * (c) attach `servesGoal`, `tier`, `estimatedMinutes`, `mechanic`, `promptHint`
 */
export function selectRotatedQuestForSkill(
  state: CharacterState,
  skill: Skill,
  dayKey: string,
  excludeTemplateIds: string[] = [],
  options: SelectRotatedQuestOptions = {}
): Quest {
  const lang: Language = options.lang ?? "en";
  const domain = getQuestDomainForSkill(skill);
  const pool = getTemplatesForDomain(domain);
  const adaptive = computeAdaptiveDomainTier(state, skill.id, lang);
  const targetTier: MilestoneTier = options.preferredTier ?? adaptive.tier;

  const history = state.recentQuestIds?.[domain] ?? [];
  const recent7DayIds = new Set(
    history
      .filter((entry) => {
        const delta = daysBetweenDayKeys(entry.dayKey, dayKey);
        return delta >= 0 && delta < 7;
      })
      .map((entry) => entry.templateId)
  );

  // Determine previous day's mechanic (or most recent prior day's mechanic)
  const yesterdayKey = addDaysToDayKey(dayKey, -1);
  const yesterdayEntries = history.filter((e) => e.dayKey === yesterdayKey);
  const priorEntries = [...history]
    .filter((e) => e.dayKey < dayKey)
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey));
  const previousMechanic: QuestMechanic | undefined =
    options.avoidMechanic ??
    yesterdayEntries[yesterdayEntries.length - 1]?.mechanic ??
    priorEntries[0]?.mechanic;

  const excluded = new Set([...recent7DayIds, ...excludeTemplateIds]);

  const notExcluded = pool.filter((t) => !excluded.has(t.id));
  const notExcludedDiffMech = previousMechanic
    ? notExcluded.filter((t) => t.mechanic !== previousMechanic)
    : notExcluded;

  const tierAlignedDiffMech = notExcludedDiffMech.filter(
    (t) => Math.abs(t.tier - targetTier) <= 1
  );
  const exactTierDiffMech = notExcludedDiffMech.filter((t) => t.tier === targetTier);

  let candidates: QuestLibraryTemplate[];
  if (exactTierDiffMech.length > 0) {
    candidates = exactTierDiffMech;
  } else if (tierAlignedDiffMech.length > 0) {
    candidates = tierAlignedDiffMech;
  } else if (notExcludedDiffMech.length > 0) {
    candidates = notExcludedDiffMech;
  } else if (notExcluded.length > 0) {
    candidates = notExcluded;
  } else {
    const fallbackDiff = pool.filter(
      (t) =>
        !excludeTemplateIds.includes(t.id) &&
        (!previousMechanic || t.mechanic !== previousMechanic)
    );
    candidates = fallbackDiff.length > 0 ? fallbackDiff : pool;
  }

  const seed = stableHash(`${dayKey}:${skill.id}:${excludeTemplateIds.join(",")}`);
  const chosen = candidates[seed % candidates.length];

  const calibration = getRealityCalibration(state);
  const baseEstimatedMinutes = Math.max(
    10,
    Math.round((chosen.defaultMinutes * TIER_DURATION_MULTIPLIER[targetTier]) / 5) * 5
  );
  const estimatedMinutes = Math.max(
    10,
    Math.round((baseEstimatedMinutes * CAPACITY_MULTIPLIER[calibration.capacityMode]) / 5) * 5
  );
  const xpReward = Math.round(chosen.xp * TIER_XP_MULTIPLIER[targetTier]);

  const placeholderCtx = {
    project: deriveProjectContext(state, lang),
    skill: skill.name,
    setting: deriveSettingContext(state, lang),
  };

  const localized = getLocalizedQuestTemplate(chosen, lang);
  const title = applyDurationToTitle(
    resolveQuestPlaceholders(localized.title, placeholderCtx),
    estimatedMinutes
  );
  const description = syncDurationInDescription(
    resolveQuestPlaceholders(localized.description, placeholderCtx),
    chosen.defaultMinutes,
    estimatedMinutes
  );
  const promptHint = resolveQuestPlaceholders(localized.promptHint, placeholderCtx);
  const servesGoal = buildServesGoalLabel(state, lang);

  return {
    id: `q_day_${dayKey}_${skill.id}_${chosen.id}`,
    templateId: chosen.id,
    type: "daily",
    title,
    description,
    skillId: skill.id,
    xpReward,
    difficulty: difficultyForTier(targetTier),
    status: "pending",
    dueDate: dayKey,
    chapterIndex: Math.min(skill.chapterIndex, state.activeChapterIndex),
    createdAt: options.nowIso ?? new Date().toISOString(),
    mechanic: chosen.mechanic,
    tier: targetTier,
    estimatedMinutes,
    baseEstimatedMinutes,
    promptHint,
    servesGoal,
  };
}
