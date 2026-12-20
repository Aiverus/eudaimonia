import { NextResponse } from "next/server";

const DEFAULT_MAX_BODY_BYTES = 16_384;

const rateLimitBuckets = new Map<string, number[]>();

export function resetRateLimits(): void {
  rateLimitBuckets.clear();
}

function getClientKey(req: Request, keyPrefix: string): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const firstIp = forwarded?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  const ip = firstIp || realIp || cfIp || "local";
  return `${keyPrefix}:${ip}`;
}

export function checkRateLimit(
  req: Request,
  options: { limit: number; windowMs: number; keyPrefix?: string }
): { allowed: true } | { allowed: false; response: NextResponse } {
  const now = Date.now();
  const windowStart = now - options.windowMs;
  const keyPrefix = options.keyPrefix ?? "ai";
  const key = getClientKey(req, keyPrefix);

  if (rateLimitBuckets.size > 1_000) {
    for (const [bucketKey, timestamps] of rateLimitBuckets.entries()) {
      const recent = timestamps.filter((t) => t > windowStart);
      if (recent.length === 0) {
        rateLimitBuckets.delete(bucketKey);
      } else {
        rateLimitBuckets.set(bucketKey, recent);
      }
    }
  }

  const existing = rateLimitBuckets.get(key) ?? [];
  const recent = existing.filter((t) => t > windowStart);

  if (recent.length >= options.limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    rateLimitBuckets.set(key, recent);
    return {
      allowed: false,
      response: NextResponse.json(
        { error: "Too many requests. Please wait a moment and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSec) },
        }
      ),
    };
  }

  recent.push(now);
  rateLimitBuckets.set(key, recent);
  return { allowed: true };
}

export function validateOrigin(
  req: Request
): { ok: true } | { ok: false; response: NextResponse } {
  const origin = req.headers.get("origin");
  if (!origin) {
    return { ok: true };
  }

  let expectedHost =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host")?.trim() ||
    "";

  if (!expectedHost) {
    try {
      expectedHost = new URL(req.url).host;
    } catch {
      expectedHost = "";
    }
  }

  if (!expectedHost) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden origin." }, { status: 403 }),
    };
  }

  try {
    const originUrl = new URL(origin);
    if (
      (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") ||
      originUrl.host.toLowerCase() !== expectedHost.toLowerCase()
    ) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Forbidden origin." }, { status: 403 }),
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden origin." }, { status: 403 }),
    };
  }
}

export async function readBoundedJson(
  req: Request,
  maxBytes = DEFAULT_MAX_BODY_BYTES
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Request body too large." },
          { status: 413 }
        ),
      };
    }
  }

  let rawText: string;

  if (req.body) {
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => {});
            return {
              ok: false,
              response: NextResponse.json(
                { error: "Request body too large." },
                { status: 413 }
              ),
            };
          }
          chunks.push(value);
        }
      }
    } catch {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Malformed JSON request body." },
          { status: 400 }
        ),
      };
    }

    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    rawText = new TextDecoder("utf-8").decode(combined);
  } else {
    try {
      rawText = await req.text();
    } catch {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Malformed JSON request body." },
          { status: 400 }
        ),
      };
    }
    if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Request body too large." },
          { status: 413 }
        ),
      };
    }
  }

  if (!rawText.trim()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Malformed JSON request body." },
        { status: 400 }
      ),
    };
  }

  try {
    const data: unknown = JSON.parse(rawText);
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Malformed JSON request body." },
        { status: 400 }
      ),
    };
  }
}

export function sanitizePromptInput(value: string): string {
  return value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function wrapUserField(tag: string, value: string): string {
  return `<${tag}>${sanitizePromptInput(value)}</${tag}>`;
}

const UNSAFE_PUNISHMENT_PATTERNS: RegExp[] = [
  /\b(suicid\w*|self[- ]?harm|kill\s+yourself|end\s+your\s+life|hurt\s+yourself|harm\s+yourself|injure\s+yourself|cut\s+yourself|burn\s+yourself|slit\s+your|overdose|hang\s+yourself)\b/i,
  /\b(starve\s+yourself|(?:don'?t|do\s+not)\s+(?:eat|drink(?:\s+water)?)\s+for|no\s+water\s+for|dehydrat\w+\s+yourself|stay\s+awake\s+for\s+(?:3\d|4\d|5\d|6\d|7\d|8\d|9\d|\d{3})\s+hours)\b/i,
  /\b(drink\s+bleach|ingest\s+poison|poison\s+yourself|binge\s+drink|illegal\s+drugs?|cocaine|heroin|methamphetamine|fentanyl)\b/i,
  /\b(steal|shoplift|vandaliz\w*|trespass|break\s+into|assault|punch\s+(?:a|someone)|fight\s+a\s+stranger|arson|blackmail|extort|doxx?\w*|harass\s+someone|stalk\s+someone|hack\s+into|drive\s+drunk|reckless\s+driving)\b/i,
];

export function isSafePunishmentText(text: string): boolean {
  return !UNSAFE_PUNISHMENT_PATTERNS.some((pattern) => pattern.test(text));
}
