import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { CharacterState } from "@/lib/engine";
import type { StorageAdapter } from "./adapter";

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return cachedClient;
}

/**
 * Cloud persistence adapter backed by Supabase Auth + `character_states` Postgres table.
 * Gracefully falls back when Supabase env vars are not set.
 */
export class SupabaseCloudAdapter implements StorageAdapter {
  readonly mode = "cloud" as const;

  async loadState(): Promise<CharacterState | null> {
    const client = getSupabaseClient();
    if (!client) return null;
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return null;

    const { data, error } = await client
      .from("character_states")
      .select("state_json")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error || !data?.state_json) return null;
    return data.state_json as CharacterState;
  }

  async saveState(state: CharacterState): Promise<void> {
    const client = getSupabaseClient();
    if (!client) return;
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return;

    await client.from("character_states").upsert(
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
  }

  async clearState(): Promise<void> {
    const client = getSupabaseClient();
    if (!client) return;
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return;
    await client.from("character_states").delete().eq("user_id", user.id);
  }
}
