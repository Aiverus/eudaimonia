import type { z } from "zod";

interface LlmJsonCallOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
}

const LLM_TIMEOUT_MS = 14_000;
const GEMINI_FAILOVER_STATUSES = new Set([401, 403, 404]);

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new SyntaxError("Empty LLM response");
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    // Continue to fenced block and balanced object extraction
  }

  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const inner = match[1]?.trim();
    if (!inner) continue;
    try {
      return JSON.parse(inner);
    } catch {
      // Try next fenced block
    }
  }

  let start = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      if (depth > 0) {
        depth--;
        if (depth === 0 && start !== -1) {
          const candidate = trimmed.slice(start, i + 1);
          try {
            return JSON.parse(candidate);
          } catch {
            start = -1;
          }
        }
      }
    }
  }

  throw new SyntaxError("Unable to extract valid JSON object from LLM response");
}

type GeminiEndpointResult =
  | { ok: true; text: string | null }
  | { ok: false; status: number };

async function postGeminiRequest(
  url: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  timeoutMs: number,
  includeThinkingConfig: boolean
): Promise<Response> {
  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    temperature: 0.7,
  };
  if (includeThinkingConfig) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  return fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { role: "system", parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig,
    }),
  });
}

async function callGeminiEndpoint(
  url: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  deadline: number
): Promise<GeminiEndpointResult> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    return { ok: false, status: 408 };
  }

  let res = await postGeminiRequest(
    url,
    apiKey,
    systemPrompt,
    userPrompt,
    remaining,
    true
  );

  // Clean fallback if an endpoint rejects the thinkingConfig field with 400
  if (res.status === 400) {
    const retryRemaining = deadline - Date.now();
    if (retryRemaining > 0) {
      res = await postGeminiRequest(
        url,
        apiKey,
        systemPrompt,
        userPrompt,
        retryRemaining,
        false
      );
    }
  }

  if (!res.ok) {
    return { ok: false, status: res.status };
  }

  const json = await res.json();
  const parts: Array<{ text?: unknown; thought?: unknown }> = Array.isArray(
    json?.candidates?.[0]?.content?.parts
  )
    ? json.candidates[0].content.parts
    : [];

  const text = parts
    .filter((p) => typeof p?.text === "string" && !p.thought)
    .map((p) => p.text as string)
    .join("");

  return { ok: true, text: text || null };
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
  const deadline = Date.now() + LLM_TIMEOUT_MS;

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
      if (deadline - Date.now() <= 0) {
        break;
      }

      try {
        const result = await callGeminiEndpoint(
          url,
          geminiKey,
          systemPrompt,
          userPrompt,
          deadline
        );

        if (!result.ok) {
          console.warn("[ai]", { provider: "gemini", status: result.status });
          if (GEMINI_FAILOVER_STATUSES.has(result.status)) {
            continue;
          }
          break;
        }

        if (result.text) {
          const parsed = schema.safeParse(extractJsonObject(result.text));
          if (parsed.success) {
            return { data: parsed.data, provider: "gemini" };
          }
        }
        break;
      } catch {
        console.warn("[ai]", { provider: "gemini", status: "error" });
        break;
      }
    }
  }

  if (openaiKey && deadline - Date.now() > 0) {
    try {
      const remaining = deadline - Date.now();
      const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(remaining),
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
      } else {
        console.warn("[ai]", { provider: "openai", status: res.status });
      }
    } catch {
      console.warn("[ai]", { provider: "openai", status: "error" });
    }
  }

  return null;
}
