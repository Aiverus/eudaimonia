import { NextResponse } from "next/server";
import {
  PunishmentRequestSchema,
  PunishmentResponseSchema,
} from "@/lib/ai/schemas";
import { callStructuredLlm } from "@/lib/ai/provider";
import { generateFallbackPunishment } from "@/lib/ai/fallback";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = PunishmentRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid punishment request." }, { status: 400 });
    }

    const input = parsed.data;
    const allowedCategories = (["focus", "physical", "social"] as const).filter(
      (c) => input.comfortBoundaries[c]
    );
    const categoriesStr =
      allowedCategories.length > 0 ? allowedCategories.join(", ") : "focus";

    const systemPrompt = `You are the Disciplinarian of Eudaimonia, a cozy dark-tavern RPG for 18-25 year olds.
Generate ONE safe, constructive, high-effort or comfort-zone Punishment Quest after the player missed daily quests.
STRICT SAFETY RULES: Never suggest anything physically dangerous, harmful, expensive, or violating user exclusions. Keep it challenging, real, verifiable with a proof note, and completable within 24 hours.
Return ONLY valid JSON: { "title": string, "description": string, "category": "focus"|"physical"|"social", "rationale": string }`;

    const userPrompt = `Missed quests: ${input.missedQuestTitles.join("; ")}
Neglected skill: ${input.missedSkillName}
5-year vision: ${input.vision5Yr}
Allowed categories: ${categoriesStr}
Intensity: ${input.comfortBoundaries.intensity}
Exclusions to strictly respect: ${input.comfortBoundaries.exclusions || "None"}`;

    const llmResult = await callStructuredLlm({
      systemPrompt,
      userPrompt,
      schema: PunishmentResponseSchema,
    });

    const allowedSet = new Set<"focus" | "physical" | "social">(
      allowedCategories.length > 0 ? allowedCategories : ["focus"]
    );

    if (llmResult && allowedSet.has(llmResult.data.category)) {
      return NextResponse.json({
        punishment: llmResult.data,
        provider: llmResult.provider,
      });
    }

    const fallback = generateFallbackPunishment({
      missedQuestTitles: input.missedQuestTitles,
      missedSkillName: input.missedSkillName,
      comfortBoundaries: input.comfortBoundaries,
    });
    return NextResponse.json({ punishment: fallback, provider: "fallback" });
  } catch {
    return NextResponse.json(
      { error: "Failed to generate punishment trial." },
      { status: 500 }
    );
  }
}
