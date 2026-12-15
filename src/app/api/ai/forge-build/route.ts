import { NextResponse } from "next/server";
import {
  ForgeBuildRequestSchema,
  ForgedBuildSchema,
} from "@/lib/ai/schemas";
import { callStructuredLlm } from "@/lib/ai/provider";
import { generateFallbackBuild } from "@/lib/ai/fallback";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ForgeBuildRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill out your 5-year vision, baseline, and Day 1 oath." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    const systemPrompt = `You are the Master Forger of Eudaimonia, a hardcore cozy dark-tavern personal growth RPG for young adults (18-25).
Transform the player's 5-year vision into a grounded, realistic RPG Character Build.
Return ONLY valid JSON matching the exact schema:
{
  "archetypeClass": "2-3 word RPG class name",
  "archetypeTitle": "Starting novice rank title",
  "archetypeBio": "2 crisp sentences connecting their 5-year vision to their build",
  "skills": [4-6 concrete learnable skills with id (snake_case), name, icon (one of: code, book, heart, megaphone, flame, compass, shield, scroll, sparkles, hammer), description, primaryAttribute (vitality|intellect|craft|willpower|charisma), optional secondaryAttribute, decayGraceDays (2-4), chapterIndex (1 for first 4 skills, 2 for the 5th)],
  "chapters": [6 phased chapters spanning yearHorizon 1..5: Chapters 1 & 2 are 90-day Year 1 arcs, Chapters 3-6 span Years 2-5. Each has index, yearHorizon, title, subtitle, theme, milestoneSummary, durationDays, bossTitle, bossDescription, bossSkillId (must match one of your skill ids)],
  "dailyTemplates": [3 concrete, realistic daily quests for Chapter 1 (each 20-60 mins) with id, title, description, skillId (matching skill ids), xpReward (35-60), difficulty (easy|medium|hard), chapterIndex: 1],
  "weeklyChallenge": { "title", "description", "skillId", "xpReward": 110 }
}`;

    const userPrompt = `Player Name: ${input.displayName}
5-Year Vision: ${input.vision5Yr}
Current Starting Baseline: ${input.currentBaseline}
Day 1 Oath: ${input.day1Oath}
Comfort Boundaries: physical=${input.comfortBoundaries.physical}, social=${input.comfortBoundaries.social}, focus=${input.comfortBoundaries.focus}, intensity=${input.comfortBoundaries.intensity}`;

    const llmResult = await callStructuredLlm({
      systemPrompt,
      userPrompt,
      schema: ForgedBuildSchema,
    });

    if (llmResult) {
      // Ensure all referenced skillIds exist in skills
      const validIds = new Set(llmResult.data.skills.map((s) => s.id));
      const fallbackId = llmResult.data.skills[0].id;
      const sanitized = {
        ...llmResult.data,
        chapters: llmResult.data.chapters.map((c) => ({
          ...c,
          bossSkillId: validIds.has(c.bossSkillId) ? c.bossSkillId : fallbackId,
        })),
        dailyTemplates: llmResult.data.dailyTemplates.map((d) => ({
          ...d,
          skillId: validIds.has(d.skillId) ? d.skillId : fallbackId,
        })),
        weeklyChallenge: {
          ...llmResult.data.weeklyChallenge,
          skillId: validIds.has(llmResult.data.weeklyChallenge.skillId)
            ? llmResult.data.weeklyChallenge.skillId
            : fallbackId,
        },
      };
      return NextResponse.json({ build: sanitized, provider: llmResult.provider });
    }

    const fallback = generateFallbackBuild(input.vision5Yr, input.currentBaseline);
    return NextResponse.json({ build: fallback, provider: "fallback" });
  } catch {
    return NextResponse.json(
      { error: "Unable to forge character build right now." },
      { status: 500 }
    );
  }
}
