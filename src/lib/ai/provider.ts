import type { z } from "zod";

interface LlmJsonCallOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
}

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned);
}

/**
 * Calls Gemini API or OpenAI API if configured in environment variables.
 * Returns null if no key is configured or if the call fails validation (allowing clean fallback).
 */
export async function callStructuredLlm<T>({
  systemPrompt,
  userPrompt,
  schema,
}: LlmJsonCallOptions<T>): Promise<{ data: T; provider: "gemini" | "openai" } | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.7,
            },
          }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const text: string | undefined =
          json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = schema.safeParse(extractJsonObject(text));
          if (parsed.success) {
            return { data: parsed.data, provider: "gemini" };
          }
        }
      }
    } catch {
      // Fall through to OpenAI or deterministic fallback
    }
  }

  if (openaiKey) {
    try {
      const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          temperature: 0.7,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const text: string | undefined = json?.choices?.[0]?.message?.content;
        if (text) {
          const parsed = schema.safeParse(extractJsonObject(text));
          if (parsed.success) {
            return { data: parsed.data, provider: "openai" };
          }
        }
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  return null;
}
