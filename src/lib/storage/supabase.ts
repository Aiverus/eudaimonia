import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  CharacterState,
  PlanTier,
  PsychProfile,
  WorkingStyleProfile,
} from "@/lib/engine";
import type {
  LoadStateResult,
  StorageAdapter,
  StorageMutationResult,
} from "./adapter";
import { isValidCharacterState } from "./local-guest";

const MAX_BOSS_PROOF_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_BOSS_PROOF_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

let cachedClient: SupabaseClient | null = null;

export interface SupabaseAuthSettings {
  googleEnabled: boolean;
  emailEnabled: boolean;
  autoconfirm: boolean;
}

export type SupabaseAuthErrorContext =
  | "otp"
  | "password_signin"
  | "password_signup"
  | "verify_otp"
  | "google"
  | "update_password";

export type ParsedOtpOrMagicLink =
  | { kind: "code"; token: string }
  | {
      kind: "token_hash";
      tokenHash: string;
      otpType: "email" | "magiclink" | "signup" | "recovery";
    }
  | { kind: "session_tokens"; accessToken: string; refreshToken: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUTH_SETTINGS_TIMEOUT_MS = 5000;
const VALID_OTP_TYPES = new Set(["email", "magiclink", "signup", "recovery"]);

let cachedAuthSettingsPromise: Promise<SupabaseAuthSettings | null> | null = null;

export function normalizeEmailInput(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmailInput(email));
}

export function resetSupabaseAuthSettingsCacheForTests(): void {
  cachedAuthSettingsPromise = null;
}

export async function fetchSupabaseAuthSettings(): Promise<SupabaseAuthSettings | null> {
  const env = getSupabaseEnv();
  if (!env) return null;

  if (!cachedAuthSettingsPromise) {
    const endpoint = `${env.url.replace(/\/+$/, "")}/auth/v1/settings`;
    cachedAuthSettingsPromise = (async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, AUTH_SETTINGS_TIMEOUT_MS);
      try {
        const res = await fetch(endpoint, {
          headers: { apikey: env.anonKey },
          signal: controller.signal,
        });
        if (!res.ok) return null;
        const json = (await res.json()) as {
          external?: { google?: unknown; email?: unknown };
          mailer_autoconfirm?: unknown;
        } | null;
        return {
          googleEnabled: Boolean(json?.external?.google),
          emailEnabled: json?.external?.email !== false,
          autoconfirm: Boolean(json?.mailer_autoconfirm),
        };
      } catch {
        return null;
      } finally {
        clearTimeout(timeoutId);
      }
    })();
  }

  return cachedAuthSettingsPromise;
}

export function parseAuthCallbackFromLocation(loc: {
  hash: string;
  search: string;
  pathname: string;
}): { hasAuthSessionCallback: boolean; errorDescription: string | null } {
  const rawHash = loc.hash.startsWith("#") ? loc.hash.slice(1) : loc.hash;
  const rawSearch = loc.search.startsWith("?") ? loc.search.slice(1) : loc.search;
  const hashParams = new URLSearchParams(rawHash);
  const searchParams = new URLSearchParams(rawSearch);

  const rawError =
    hashParams.get("error_description") ??
    searchParams.get("error_description") ??
    hashParams.get("error") ??
    searchParams.get("error");
  if (rawError && rawError.trim()) {
    return {
      hasAuthSessionCallback: false,
      errorDescription: rawError.trim(),
    };
  }

  const hasAuthSessionCallback = Boolean(
    hashParams.get("access_token") ||
      searchParams.get("code") ||
      searchParams.get("token_hash")
  );
  return { hasAuthSessionCallback, errorDescription: null };
}

export function parseOtpOrMagicLinkInput(
  raw: string
): ParsedOtpOrMagicLink | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      return null;
    }

    const rawHash = parsedUrl.hash.startsWith("#")
      ? parsedUrl.hash.slice(1)
      : parsedUrl.hash;
    const hashParams = new URLSearchParams(rawHash);
    const accessToken = hashParams.get("access_token")?.trim();
    const refreshToken = hashParams.get("refresh_token")?.trim();
    if (accessToken && refreshToken) {
      return { kind: "session_tokens", accessToken, refreshToken };
    }

    const tokenHash = (
      parsedUrl.searchParams.get("token_hash") ??
      parsedUrl.searchParams.get("token")
    )?.trim();
    if (tokenHash) {
      const rawType = parsedUrl.searchParams.get("type")?.trim().toLowerCase();
      const otpType =
        rawType && VALID_OTP_TYPES.has(rawType)
          ? (rawType as "email" | "magiclink" | "signup" | "recovery")
          : "magiclink";
      return { kind: "token_hash", tokenHash, otpType };
    }

    return null;
  }

  const cleaned = trimmed.replace(/[\s-]+/g, "");
  if (/^[A-Za-z0-9]{6,10}$/.test(cleaned)) {
    return { kind: "code", token: cleaned };
  }
  return null;
}

export function formatSupabaseAuthError(
  err: unknown,
  context?: SupabaseAuthErrorContext
): string {
  void context;
  let message = "";
  let code = "";
  let status: number | undefined;

  if (typeof err === "string") {
    message = err.trim();
  } else if (err && typeof err === "object") {
    const rec = err as {
      message?: unknown;
      code?: unknown;
      status?: unknown;
      error_description?: unknown;
      error?: unknown;
    };
    if (typeof rec.message === "string") {
      message = rec.message.trim();
    } else if (typeof rec.error_description === "string") {
      message = rec.error_description.trim();
    } else if (typeof rec.error === "string") {
      message = rec.error.trim();
    }
    if (typeof rec.code === "string") {
      code = rec.code.trim().toLowerCase();
    }
    if (typeof rec.status === "number") {
      status = rec.status;
    }
  }

  if (
    code === "email_address_not_authorized" ||
    /email address not authorized/i.test(message)
  ) {
    return "Supabase's built-in test mailer only sends emails to project team members. To allow any @gmail.com user, enable Google OAuth, turn off Confirm Email for testing, or add Custom SMTP in Supabase Auth.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    /rate limit/i.test(message) ||
    status === 429
  ) {
    return "Email rate limit reached on the built-in mailer. Wait a few minutes, or sign in with Email + Password or Google.";
  }

  if (/unsupported provider|provider is not enabled/i.test(message)) {
    return "Google OAuth is not enabled in Supabase Dashboard yet (Authentication -> Sign In / Providers -> Google). Use your @gmail.com email with Password or Magic Link below.";
  }

  if (/invalid login credentials/i.test(message)) {
    return "Incorrect email or password. If you first signed in via Magic Link, use the Magic Link / Code tab once and set a password in Account & Sync.";
  }

  if (/email not confirmed/i.test(message)) {
    return "Your email is not confirmed yet. Check your Gmail inbox (and Spam/Promotions) for the link or 6-digit code.";
  }

  if (/expired|invalid.*token|one-time token not found/i.test(message)) {
    return "That link or code expired (Gmail mobile preview can consume one-time links). Request a new one or paste the confirmation link / 6-digit code directly.";
  }

  return message || "Authentication failed. Please try again.";
}

function getSupabaseEnv(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!url || !anonKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
  } catch {
    return null;
  }
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

export function getSupabaseClient(): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env) return null;
  if (!cachedClient) {
    try {
      cachedClient = createClient(env.url, env.anonKey);
    } catch {
      return null;
    }
  }
  return cachedClient;
}

/**
 * Uploads a milestone / boss proof image to the private `boss-proofs` bucket under
 * `${user.id}/${Date.now()}_${sanitizedName}` and returns ONLY the storage object path.
 */
export async function uploadBossProofImage(
  file: File
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  try {
    if (file.size > MAX_BOSS_PROOF_BYTES) {
      return {
        ok: false,
        error: "Proof image exceeds the 2MB limit. Please choose a smaller image.",
      };
    }
    if (file.type && !ALLOWED_BOSS_PROOF_MIMES.has(file.type)) {
      return {
        ok: false,
        error: "Unsupported image format. Use JPEG, PNG, WebP, or GIF.",
      };
    }

    const client = getSupabaseClient();
    if (!client) {
      return {
        ok: false,
        error: "Cloud storage is not configured.",
      };
    }

    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser();
    if (authError) {
      return {
        ok: false,
        error: authError.message || "Authentication check failed.",
      };
    }
    if (!user) {
      return {
        ok: false,
        error: "Sign in to upload boss proof images to cloud storage.",
      };
    }

    const sanitizedName =
      file.name
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .replace(/_{2,}/g, "_")
        .slice(0, 80) || "proof.png";
    const path = `${user.id}/${Date.now()}_${sanitizedName}`;

    const { data, error } = await client.storage
      .from("boss-proofs")
      .upload(path, file, {
        contentType: file.type || undefined,
        upsert: false,
      });

    if (error) {
      return {
        ok: false,
        error: error.message || "Failed to upload proof image.",
      };
    }

    return { ok: true, path: data?.path ?? path };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Network error while uploading proof image.",
    };
  }
}

/**
 * Cloud persistence adapter backed by Supabase Auth + `character_states` Postgres table.
 * Surfaces explicit status/errors instead of masking failures as empty state.
 */
export class SupabaseCloudAdapter implements StorageAdapter {
  readonly mode = "cloud" as const;

  async loadState(): Promise<LoadStateResult> {
    try {
      const client = getSupabaseClient();
      if (!client) {
        return { status: "error", error: "Cloud sync is not configured." };
      }
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();
      if (authError) {
        return {
          status: "error",
          error: authError.message || "Authentication check failed.",
        };
      }
      if (!user) {
        return { status: "error", error: "No authenticated cloud user." };
      }

      let row: {
        state_json: unknown;
        plan_tier?: unknown;
        working_style_profile?: unknown;
        psych_profile?: unknown;
      } | null = null;

      const primaryRes = await client
        .from("character_states")
        .select("state_json, plan_tier, working_style_profile, psych_profile")
        .eq("user_id", user.id)
        .maybeSingle();

      if (primaryRes.error) {
        const isMissingColumn =
          primaryRes.error.code === "42703" ||
          /column .* does not exist/i.test(primaryRes.error.message ?? "");
        if (!isMissingColumn) {
          return {
            status: "error",
            error:
              primaryRes.error.message ||
              "Failed to load character state from cloud.",
          };
        }
        const fallbackRes = await client
          .from("character_states")
          .select("state_json")
          .eq("user_id", user.id)
          .maybeSingle();
        if (fallbackRes.error) {
          return {
            status: "error",
            error:
              fallbackRes.error.message ||
              "Failed to load character state from cloud.",
          };
        }
        row = fallbackRes.data;
      } else {
        row = primaryRes.data;
      }

      if (!row) {
        return { status: "empty" };
      }
      if (!isValidCharacterState(row.state_json)) {
        return {
          status: "error",
          error: "Cloud character state is corrupted or invalid.",
        };
      }

      const hydratedState: CharacterState = { ...row.state_json };
      if (row.plan_tier === "free" || row.plan_tier === "pro") {
        hydratedState.planTier = row.plan_tier as PlanTier;
      }
      if (
        row.working_style_profile &&
        typeof row.working_style_profile === "object"
      ) {
        hydratedState.workingStyleProfile =
          row.working_style_profile as WorkingStyleProfile;
      }
      if (row.psych_profile && typeof row.psych_profile === "object") {
        hydratedState.psychProfile = row.psych_profile as PsychProfile;
      }

      return { status: "ok", state: hydratedState, ownerUserId: user.id };
    } catch (err) {
      return {
        status: "error",
        error:
          err instanceof Error
            ? err.message
            : "Network error while loading cloud character state.",
      };
    }
  }

  async saveState(state: CharacterState): Promise<StorageMutationResult> {
    try {
      const client = getSupabaseClient();
      if (!client) {
        return { ok: false, error: "Cloud sync is not configured." };
      }
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();
      if (authError) {
        return {
          ok: false,
          error: authError.message || "Authentication check failed.",
        };
      }
      if (!user) {
        return { ok: false, error: "No authenticated cloud user." };
      }

      const baseRow = {
        user_id: user.id,
        display_name: state.displayName,
        archetype_class: state.archetypeClass,
        current_day_key: state.currentDayKey,
        punishment_locked: state.punishmentLocked,
        disciplined_streak: state.disciplinedStreak,
        state_json: { ...state, mode: "cloud" },
        updated_at: new Date().toISOString(),
      };

      const { error } = await client.from("character_states").upsert(
        {
          ...baseRow,
          plan_tier: state.planTier ?? "free",
          working_style_profile: state.workingStyleProfile ?? null,
          psych_profile: state.psychProfile ?? null,
        },
        { onConflict: "user_id" }
      );
      if (error) {
        const isMissingColumn =
          error.code === "42703" ||
          /column .* does not exist/i.test(error.message ?? "");
        if (isMissingColumn) {
          const fallbackSave = await client
            .from("character_states")
            .upsert(baseRow, { onConflict: "user_id" });
          if (fallbackSave.error) {
            return {
              ok: false,
              error:
                fallbackSave.error.message ||
                "Failed to save character state to cloud.",
            };
          }
          return { ok: true };
        }
        return {
          ok: false,
          error: error.message || "Failed to save character state to cloud.",
        };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Network error while saving cloud character state.",
      };
    }
  }

  async clearState(): Promise<StorageMutationResult> {
    try {
      const client = getSupabaseClient();
      if (!client) {
        return { ok: false, error: "Cloud sync is not configured." };
      }
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();
      if (authError) {
        return {
          ok: false,
          error: authError.message || "Authentication check failed.",
        };
      }
      if (!user) {
        return { ok: false, error: "No authenticated cloud user." };
      }
      const { error } = await client
        .from("character_states")
        .delete()
        .eq("user_id", user.id);
      if (error) {
        return {
          ok: false,
          error: error.message || "Failed to clear cloud character state.",
        };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Network error while clearing cloud character state.",
      };
    }
  }
}
