import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { CharacterState } from "@/lib/engine";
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

      const { data, error } = await client
        .from("character_states")
        .select("state_json")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        return {
          status: "error",
          error: error.message || "Failed to load character state from cloud.",
        };
      }
      if (!data) {
        return { status: "empty" };
      }
      if (!isValidCharacterState(data.state_json)) {
        return {
          status: "error",
          error: "Cloud character state is corrupted or invalid.",
        };
      }
      return { status: "ok", state: data.state_json, ownerUserId: user.id };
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

      const { error } = await client.from("character_states").upsert(
        {
          user_id: user.id,
          display_name: state.displayName,
          archetype_class: state.archetypeClass,
          current_day_key: state.currentDayKey,
          punishment_locked: state.punishmentLocked,
          disciplined_streak: state.disciplinedStreak,
          state_json: { ...state, mode: "cloud" },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      if (error) {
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
