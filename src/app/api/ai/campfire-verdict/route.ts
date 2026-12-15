import { NextResponse } from "next/server";
import { z } from "zod";
import { CampfireVerdictRequestSchema } from "@/lib/ai/schemas";
import { callStructuredLlm } from "@/lib/ai/provider";
import { generateFallbackCampfireVerdict } from "@/lib/ai/fallback";

const VerdictOutSchema = z.object({
  verdictNote: z.string().min(10).max(320),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CampfireVerdictRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid campfire reflection." }, { status: 400 });
    }

    const input = parsed.data;
    const llmResult = await callStructuredLlm({
      systemPrompt:
        'You are the Campfire Keeper of Eudaimonia. Write a crisp, grounded 2-sentence verdict responding honestly to the player\'s evening reflection. Warm dark-tavern tone, zero cheese, honest accountability. Return JSON: {"verdictNote": string}',
      userPrompt: `Class: ${input.archetypeClass}
Day status: ${input.dayStatus} (completed ${input.completedCount}, missed ${input.missedCount}, streak ${input.streak})
Discipline self-rating: ${input.disciplineRating}/5
Win: ${input.winNote}
Obstacle/Excuse: ${input.obstacleNote}`,
      schema: VerdictOutSchema,
    });

    if (llmResult) {
      return NextResponse.json({
        verdictNote: llmResult.data.verdictNote,
        provider: llmResult.provider,
      });
    }

    return NextResponse.json({
      verdictNote: generateFallbackCampfireVerdict(input),
      provider: "fallback",
    });
  } catch {
    return NextResponse.json(
      { verdictNote: "The ledger closes at midnight. Carry what you learned into tomorrow." },
      { status: 200 }
    );
  }
}
