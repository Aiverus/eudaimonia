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

const LLM_TIMEOUT_MS = 14_000;

async function callGeminiEndpoint(
  url: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  const res = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { role: "system", parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.7,
      },
    }),
  });

  if (!res.ok) return null;
  const json = await res.json();
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

/**
 * Calls Gemini API (supports both Vertex AI Express Mode `AQ.` keys and Google AI Studio `AIza` keys)
 * or OpenAI API if configured in environment variables.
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
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const isVertexExpress = geminiKey.startsWith("AQ.");

    const vertexUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(
      model
    )}:generateContent`;
    const studioUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const orderedUrls = isVertexExpress
      ? [vertexUrl, studioUrl]
      : [studioUrl, vertexUrl];

    for (const url of orderedUrls) {
      try {
        const text = await callGeminiEndpoint(url, geminiKey, systemPrompt, userPrompt);
        if (text) {
          const parsed = schema.safeParse(extractJsonObject(text));
          if (parsed.success) {
            return { data: parsed.data, provider: "gemini" };
          }
        }
      } catch {
        // Try next endpoint or fall through
      }
    }
  }

  if (openaiKey) {
    try {
      const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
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
