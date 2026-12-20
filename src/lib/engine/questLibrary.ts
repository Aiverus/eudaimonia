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
  // RHETORIC & OUTREACH (charisma) — 12 quests
  // =========================================================================
  {
    id: "lib_cha_01",
    domain: "charisma",
    mechanic: "observe",
    tier: 1,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Name who you observed, the specific strength you noticed, and why it mattered.",
    title: "Observe a Strength",
    description:
      "Notice one genuine strength, craft detail, or quiet effort in someone around {setting} and note what made it effective.",
  },
  {
    id: "lib_cha_02",
    domain: "charisma",
    mechanic: "interact",
    tier: 1,
    defaultMinutes: 15,
    xp: 40,
    promptHint: "Share who you complimented, the exact detail you praised, and how they reacted.",
    title: "Genuine Specific Compliment",
    description:
      "Give one person a specific, earned compliment anchored in something they built, said, or handled well — zero generic fluff.",
  },
  {
    id: "lib_cha_03",
    domain: "charisma",
    mechanic: "interact",
    tier: 1,
    defaultMinutes: 20,
    xp: 45,
    promptHint: "Note who you spoke with, how you opened the conversation, and one thing you learned.",
    title: "Initiate a Low-Stakes Conversation",
    description:
      "Start a brief, friendly conversation with someone new or someone you rarely talk to in {setting} without waiting for an excuse.",
  },
  {
    id: "lib_cha_04",
    domain: "charisma",
    mechanic: "challenge",
    tier: 2,
    defaultMinutes: 20,
    xp: 45,
    promptHint: "List the 3 follow-up questions you asked and the most surprising answer you heard.",
    title: "Follow-Up Question Challenge",
    description:
      "In a real conversation today, ask at least 3 thoughtful follow-up questions before steering the topic back to yourself.",
  },
  {
    id: "lib_cha_05",
    domain: "charisma",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Write what you paraphrased back and whether they confirmed you nailed their meaning.",
    title: "Active Listening Check",
    description:
      "During a discussion touching {project} or daily life, paraphrase the other person's core point in your own words before responding.",
  },
  {
    id: "lib_cha_06",
    domain: "charisma",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Note who you reached out to, why them, and what you asked or offered.",
    title: "Warm Outreach / Reconnect",
    description:
      "Send 2–3 warm, zero-fluff messages to peers, mentors, or past collaborators tied to {skill} with real curiosity.",
  },
  {
    id: "lib_cha_07",
    domain: "charisma",
    mechanic: "create",
    tier: 2,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Summarize your 90-second story's setup, turning point, and takeaway.",
    title: "Story Rep",
    description:
      "Draft and deliver (aloud or on voice memo) a crisp 90-second story about a real lesson from {project} with setup, tension, and punchline.",
  },
  {
    id: "lib_cha_08",
    domain: "charisma",
    mechanic: "interact",
    tier: 3,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Share who you asked, your exact question, and the sharpest piece of advice they gave.",
    title: "Ask for a Perspective",
    description:
      "Ask someone whose judgment you respect for honest perspective or critique on one concrete decision in {project}.",
  },
  {
    id: "lib_cha_09",
    domain: "charisma",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Log the name and specific detail you recalled and used naturally.",
    title: "Name-and-Detail Recall",
    description:
      "Remember and naturally use someone's name along with one specific detail they shared earlier in the day or week.",
  },
  {
    id: "lib_cha_10",
    domain: "charisma",
    mechanic: "execute",
    tier: 3,
    defaultMinutes: 20,
    xp: 45,
    promptHint: "Note which vocal habit you spotted in take 1 and how take 2 improved.",
    title: "Vocal Presence & Pace Drill",
    description:
      "Record a 2-minute spoken pitch on {project}, audit filler words and pacing, then re-record with deliberate pauses and steady tone.",
  },
  {
    id: "lib_cha_11",
    domain: "charisma",
    mechanic: "challenge",
    tier: 4,
    defaultMinutes: 25,
    xp: 55,
    promptHint: "State the direct ask you made, who you asked, and the outcome (yes, no, or next step).",
    title: "Direct Request Practice",
    description:
      "Make one clear, respectful, direct request (feedback, an intro, collaboration, or a boundary) for {skill} without hedging.",
  },
  {
    id: "lib_cha_12",
    domain: "charisma",
    mechanic: "reflect",
    tier: 3,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Name the moment you hesitated, the root trigger, and the cleaner line you scripted.",
    title: "Social Friction Post-Mortem",
    description:
      "Review one awkward or avoided social moment from this week, dissect the hesitation, and script a calm opening for next time.",
  },

  // =========================================================================
  // VENTURE EXECUTION (craft) — 10 quests
  // =========================================================================
  {
    id: "lib_crf_01",
    domain: "craft",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 60,
    xp: 55,
    promptHint: "State exactly what you built or advanced during the uninterrupted block.",
    title: "60m Uninterrupted Build Block",
    description:
      "Put your phone in another room and execute a focused 60-minute build block advancing {project} with zero tab-switching.",
  },
  {
    id: "lib_crf_02",
    domain: "craft",
    mechanic: "create",
    tier: 1,
    defaultMinutes: 35,
    xp: 50,
    promptHint: "Name the tiny artifact you shipped and where it now lives (commit, doc, demo, or link).",
    title: "Ship One Tiny Artifact",
    description:
      "Take one concrete, usable piece of {project} all the way from rough draft to finished, shippable artifact today.",
  },
  {
    id: "lib_crf_03",
    domain: "craft",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 30,
    xp: 50,
    promptHint: "Log who reviewed your work and the #1 blunt reality check you received.",
    title: "User / Reality Feedback Check",
    description:
      "Put a real piece of {project} in front of a user, peer, or target customer and record their unfiltered feedback.",
  },
  {
    id: "lib_crf_04",
    domain: "craft",
    mechanic: "execute",
    tier: 2,
    defaultMinutes: 40,
    xp: 50,
    promptHint: "Describe the bottleneck you removed and how much faster or cleaner the workflow is now.",
    title: "Bottleneck Removal",
    description:
      "Pinpoint the single biggest technical, workflow, or setup bottleneck slowing down {skill} and eliminate it cleanly.",
  },
  {
    id: "lib_crf_05",
    domain: "craft",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 25,
    xp: 40,
    promptHint: "List the specific tasks you cut or deferred and the core deliverable you protected.",
    title: "Scope Cut Audit",
    description:
      "Audit your active task list for {project} and deliberately cut or defer 20% of low-leverage busywork to protect shipping speed.",
  },
  {
    id: "lib_crf_06",
    domain: "craft",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Name the benchmark you studied and 2–3 actionable lessons you will steal or avoid.",
    title: "Competitive Teardown",
    description:
      "Study one top-tier reference or competitor in {skill} and write 3 concrete craft insights you can apply to {project}.",
  },
  {
    id: "lib_crf_07",
    domain: "craft",
    mechanic: "create",
    tier: 3,
    defaultMinutes: 30,
    xp: 50,
    promptHint: "Summarize the decision made, key trade-off accepted, and measurable success criterion.",
    title: "Decision Memo",
    description:
      "Write a tight 1-page decision memo laying out the problem, options, trade-offs, and chosen direction for {project}.",
  },
  {
    id: "lib_crf_08",
    domain: "craft",
    mechanic: "challenge",
    tier: 3,
    defaultMinutes: 30,
    xp: 55,
    promptHint: "Share what you published or sent, where it went live, and initial responses.",
    title: "Distribution / Visibility Rep",
    description:
      "Publish a build update, demo clip, or value post putting your {skill} progress in front of real people.",
  },
  {
    id: "lib_crf_09",
    domain: "craft",
    mechanic: "create",
    tier: 3,
    defaultMinutes: 35,
    xp: 50,
    promptHint: "Name the workflow or component you documented and what edge cases you clarified.",
    title: "Zero-Context Handoff Doc",
    description:
      "Document one core workflow, spec, or architecture piece of {project} clearly enough that a stranger could run it cold.",
  },
  {
    id: "lib_crf_10",
    domain: "craft",
    mechanic: "reflect",
    tier: 4,
    defaultMinutes: 25,
    xp: 45,
    promptHint: "List the top failure modes you imagined and the exact safeguard you put in place today.",
    title: "Pre-Mortem Drill",
    description:
      "Imagine {project} failed 90 days from now: identify the 3 most likely causes and implement one concrete safeguard today.",
  },

  // =========================================================================
  // COMMANDER VITALITY (vitality) — 10 quests
  // =========================================================================
  {
    id: "lib_vit_01",
    domain: "vitality",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 35,
    xp: 45,
    promptHint: "Log the movements, sets/reps, or intensity you completed.",
    title: "35m Strength or Resistance Circuit",
    description:
      "Complete a deliberate strength or bodyweight resistance session for {skill} with controlled form and logged working sets.",
  },
  {
    id: "lib_vit_02",
    domain: "vitality",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 30,
    xp: 40,
    promptHint: "Note your route, duration/distance, and how your head felt afterward.",
    title: "Zone 2 / Brisk Outdoor Walk",
    description:
      "Complete 30 minutes of steady Zone 2 cardio or a brisk outdoor walk with zero phone scrolling.",
  },
  {
    id: "lib_vit_03",
    domain: "vitality",
    mechanic: "create",
    tier: 1,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "Name the tight areas you targeted (hips, thoracic spine, shoulders) and drills done.",
    title: "Mobility & Posture Reset",
    description:
      "Run a focused joint-mobility and posture sequence to undo desk stiffness and protect long-term training durability.",
  },
  {
    id: "lib_vit_04",
    domain: "vitality",
    mechanic: "observe",
    tier: 1,
    defaultMinutes: 15,
    xp: 30,
    promptHint: "Note what time you got outside, water intake, and how your morning alertness responded.",
    title: "Morning Sunlight & Hydration",
    description:
      "Get 10–15 minutes of outdoor morning light and hydrate before your first caffeine or social feed check.",
  },
  {
    id: "lib_vit_05",
    domain: "vitality",
    mechanic: "challenge",
    tier: 3,
    defaultMinutes: 25,
    xp: 50,
    promptHint: "Log your interval structure (e.g., 6x30s sprints) and peak effort felt.",
    title: "Sprint / Conditioning Finisher",
    description:
      "Push your cardiovascular ceiling with controlled sprint intervals, hill repeats, or a high-output conditioning circuit.",
  },
  {
    id: "lib_vit_06",
    domain: "vitality",
    mechanic: "execute",
    tier: 2,
    defaultMinutes: 30,
    xp: 40,
    promptHint: "Record your screen-off time, wind-down ritual, and target lights-out hour.",
    title: "Sleep Runway Lock",
    description:
      "Park screens 30 minutes before bed, dim lights, and lock a clean sleep runway so tomorrow's {project} focus starts sharp.",
  },
  {
    id: "lib_vit_07",
    domain: "vitality",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Identify your peak energy hours, afternoon dip time, and one schedule adjustment.",
    title: "Energy-Peak Audit",
    description:
      "Track your energy highs and crashes across {setting} today so you can schedule hard work during your real peak window.",
  },
  {
    id: "lib_vit_08",
    domain: "vitality",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "State what meal or snack you upgraded and how your afternoon energy held up.",
    title: "Fuel Quality Swap",
    description:
      "Prepare or choose one nutrient-dense, high-protein whole-food meal in place of a default convenience or crash-inducing snack.",
  },
  {
    id: "lib_vit_09",
    domain: "vitality",
    mechanic: "reflect",
    tier: 1,
    defaultMinutes: 15,
    xp: 30,
    promptHint: "Note the breathing/NSDR protocol used and how your stress level shifted (1-10).",
    title: "Breathing / Downshift Reset",
    description:
      "Complete 10–15 minutes of physiological sighs, box breathing, or NSDR to clear nervous-system static.",
  },
  {
    id: "lib_vit_10",
    domain: "vitality",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 30,
    xp: 40,
    promptHint: "Log the recovery movement you did (and who joined, if anyone) plus soreness change.",
    title: "Active Recovery Session",
    description:
      "Do a low-impact recovery walk, stretch, or light mobility session — solo outdoors or with a friend — to speed recovery.",
  },

  // =========================================================================
  // INTELLECT & DEEP STUDY (intellect) — 10 quests
  // =========================================================================
  {
    id: "lib_int_01",
    domain: "intellect",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 45,
    xp: 50,
    promptHint: "List the topics you tested yourself on without notes and which gaps you uncovered.",
    title: "45m Active Recall Session",
    description:
      "Close all notes and test yourself from memory on core concepts in {skill}, marking every gap for targeted review.",
  },
  {
    id: "lib_int_02",
    domain: "intellect",
    mechanic: "create",
    tier: 2,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Name the concept you explained from scratch and the jargon you simplified.",
    title: "Feynman Blank-Page Synthesis",
    description:
      "Explain one tough concept from {skill} on a blank page in plain, crisp prose as if teaching an intelligent beginner.",
  },
  {
    id: "lib_int_03",
    domain: "intellect",
    mechanic: "observe",
    tier: 2,
    defaultMinutes: 35,
    xp: 45,
    promptHint: "Cite the source you read and the 3 sharpest insights you extracted.",
    title: "Primary Source Deep Read",
    description:
      "Read a technical paper, foundational chapter, or primary doc relevant to {project} slowly and capture 3 structured notes.",
  },
  {
    id: "lib_int_04",
    domain: "intellect",
    mechanic: "challenge",
    tier: 3,
    defaultMinutes: 40,
    xp: 55,
    promptHint: "Record how many problems you attempted under the clock, score, and hardest snag.",
    title: "Timed Problem Set Drill",
    description:
      "Solve challenging problems in {skill} under a strict timer without peeking at hints until the block ends.",
  },
  {
    id: "lib_int_05",
    domain: "intellect",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 25,
    xp: 40,
    promptHint: "Describe 2–3 mistakes you dissected and the exact heuristic that prevents repeating them.",
    title: "Error Log & Mistake Dissection",
    description:
      "Review 3 recent errors or blind spots in {skill} and codify the exact rule or mental check that eliminates each one.",
  },
  {
    id: "lib_int_06",
    domain: "intellect",
    mechanic: "create",
    tier: 1,
    defaultMinutes: 25,
    xp: 40,
    promptHint: "Describe the connections you mapped and one relationship that finally clicked.",
    title: "Concept Map / Mental Model Sketch",
    description:
      "Draw a 1-page visual map showing how the core principles of {skill} connect directly to {project}.",
  },
  {
    id: "lib_int_07",
    domain: "intellect",
    mechanic: "interact",
    tier: 3,
    defaultMinutes: 25,
    xp: 45,
    promptHint: "Share who you taught or asked and what question deepened your grasp.",
    title: "Peer Teach-Back or Office Hours",
    description:
      "Explain one tricky topic aloud to a peer or bring 2 sharp, prepared questions to a mentor, seminar, or study partner.",
  },
  {
    id: "lib_int_08",
    domain: "intellect",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "Log how many recall cards you reviewed/created and the hardest card mastered.",
    title: "Spaced Repetition Queue Zero",
    description:
      "Clear your spaced-repetition queue or author 8 crisp, high-yield recall cards from today's {skill} study.",
  },
  {
    id: "lib_int_09",
    domain: "intellect",
    mechanic: "observe",
    tier: 3,
    defaultMinutes: 25,
    xp: 45,
    promptHint: "Summarize the strongest counter-argument you wrote and whether it shifted your view.",
    title: "Steelman Counter-Argument",
    description:
      "Research and write the strongest possible argument against your current approach to {project} to expose weak assumptions.",
  },
  {
    id: "lib_int_10",
    domain: "intellect",
    mechanic: "reflect",
    tier: 4,
    defaultMinutes: 30,
    xp: 50,
    promptHint: "List the top takeaways synthesized and the #1 experiment they unlock next.",
    title: "Executive Synthesis Brief",
    description:
      "Distill your recent study in {skill} into a razor-sharp 5-bullet synthesis brief tied directly to {project}.",
  },

  // =========================================================================
  // WILLPOWER & MONK FOCUS (willpower) — 10 quests
  // =========================================================================
  {
    id: "lib_wil_01",
    domain: "willpower",
    mechanic: "execute",
    tier: 1,
    defaultMinutes: 45,
    xp: 50,
    promptHint: "Note where you parked your phone and what you finished during the block.",
    title: "45m Phone-in-Another-Room Block",
    description:
      "Place your phone physically outside your workspace and execute one single-task block on {project} with zero distractions.",
  },
  {
    id: "lib_wil_02",
    domain: "willpower",
    mechanic: "challenge",
    tier: 1,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Share what you did instead of scrolling during your first hour awake.",
    title: "First-Hour No-Feed Oath",
    description:
      "Protect the first 60 minutes after waking completely free of social feeds, news, and short-form video.",
  },
  {
    id: "lib_wil_03",
    domain: "willpower",
    mechanic: "observe",
    tier: 1,
    defaultMinutes: 20,
    xp: 35,
    promptHint: "Name the 2 triggers you spotted and the physical friction you added to each.",
    title: "Friction Environment Audit",
    description:
      "Identify 2 environmental triggers in {setting} that pull you into drift and add real friction (logout, blocker, distance).",
  },
  {
    id: "lib_wil_04",
    domain: "willpower",
    mechanic: "challenge",
    tier: 2,
    defaultMinutes: 35,
    xp: 50,
    promptHint: "Name the avoided task you tackled first and how long resistance lasted once you started.",
    title: "Eat the Frog First",
    description:
      "Complete the single task you have been avoiding most on {project} before touching email, chat, or easy admin.",
  },
  {
    id: "lib_wil_05",
    domain: "willpower",
    mechanic: "reflect",
    tier: 2,
    defaultMinutes: 15,
    xp: 35,
    promptHint: "Describe the distraction urge you caught, the emotion behind it, and how you returned.",
    title: "Impulse Urge-Surfing Log",
    description:
      "Catch one strong distraction impulse today, pause for 3 minutes without giving in, log the trigger, and return to {skill}.",
  },
  {
    id: "lib_wil_06",
    domain: "willpower",
    mechanic: "create",
    tier: 2,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Write at least 2 of the 'If [trigger], then [action]' rules you created.",
    title: "Implementation Intention Script",
    description:
      "Draft 3 concrete 'If [obstacle], then I will [action]' scripts tailored to {setting} and keep them visible at your desk.",
  },
  {
    id: "lib_wil_07",
    domain: "willpower",
    mechanic: "interact",
    tier: 2,
    defaultMinutes: 15,
    xp: 40,
    promptHint: "Note who you checked in with and the exact commitment or proof you shared.",
    title: "Accountability Check-In Ping",
    description:
      "Send a concise commitment or proof-of-work update on {project} to a trusted peer or accountability partner.",
  },
  {
    id: "lib_wil_08",
    domain: "willpower",
    mechanic: "execute",
    tier: 3,
    defaultMinutes: 30,
    xp: 45,
    promptHint: "Log your cutoff time and what helped you honor it cleanly.",
    title: "Digital Sunset Lock",
    description:
      "Shut down recreational screens and work tabs at a fixed evening cutoff so tomorrow's {skill} rep starts with clarity.",
  },
  {
    id: "lib_wil_09",
    domain: "willpower",
    mechanic: "reflect",
    tier: 3,
    defaultMinutes: 20,
    xp: 40,
    promptHint: "Share which promise held, where one slipped, and the concrete guardrail you added.",
    title: "Hard Commitment Review",
    description:
      "Audit every commitment you made to yourself this week, pinpoint one leak, and install a guardrail before tomorrow.",
  },
  {
    id: "lib_wil_10",
    domain: "willpower",
    mechanic: "challenge",
    tier: 4,
    defaultMinutes: 60,
    xp: 60,
    promptHint: "Report the exact duration completed, zero-switch discipline, and concrete output.",
    title: "60m Monastic Deep Sprint",
    description:
      "Execute an unbroken deep-focus sprint on {project} with notifications silenced, single window open, and zero context switches.",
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

export function buildServesGoalLabel(state: CharacterState): string {
  const activeChapter =
    state.chapters.find((c) => c.index === state.activeChapterIndex) ?? state.chapters[0];
  if (!activeChapter) {
    return `Chapter ${state.activeChapterIndex}`;
  }
  return `Chapter ${activeChapter.index}: ${activeChapter.bossTitle}`;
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

function deriveSettingContext(state: CharacterState): string {
  const constraints = state.realityCalibration?.constraints?.trim();
  if (constraints && constraints.length >= 4) {
    return constraints.length > 48 ? `${constraints.slice(0, 45).trim()}...` : constraints;
  }
  const baseline = state.currentBaseline?.trim();
  if (baseline && baseline.length >= 4) {
    return baseline.length > 48 ? `${baseline.slice(0, 45).trim()}...` : baseline;
  }
  return "your daily environment";
}

function deriveProjectContext(state: CharacterState): string {
  const activeChapter =
    state.chapters.find((c) => c.index === state.activeChapterIndex) ?? state.chapters[0];
  if (activeChapter?.title?.trim()) {
    return activeChapter.title.trim();
  }
  const target = state.realityCalibration?.target90DayOutcome?.trim();
  if (target) return target;
  return "your flagship chapter";
}

function applyDurationToTitle(title: string, minutes: number): string {
  if (/^\d{1,3}m\b/i.test(title)) {
    return title.replace(/^\d{1,3}m\b/i, `${minutes}m`);
  }
  return title;
}

export interface SelectRotatedQuestOptions {
  avoidMechanic?: QuestMechanic;
  preferredTier?: MilestoneTier;
  nowIso?: string;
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
  const domain = getQuestDomainForSkill(skill);
  const pool = getTemplatesForDomain(domain);
  const adaptive = computeAdaptiveDomainTier(state, skill.id);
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
    project: deriveProjectContext(state),
    skill: skill.name,
    setting: deriveSettingContext(state),
  };

  const title = applyDurationToTitle(
    resolveQuestPlaceholders(chosen.title, placeholderCtx),
    estimatedMinutes
  );
  const description = syncDurationInDescription(
    resolveQuestPlaceholders(chosen.description, placeholderCtx),
    chosen.defaultMinutes,
    estimatedMinutes
  );
  const promptHint = resolveQuestPlaceholders(chosen.promptHint, placeholderCtx);
  const servesGoal = buildServesGoalLabel(state);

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
