import { getSupabaseClient } from "@/lib/storage/supabase";
import { maskPartnerReflection } from "./logic";
import type {
  SharedQuestInvitePreview,
  SharedQuestRecord,
  SharedQuestResult,
  SharedQuestState,
  SubmitSharedQuestLogInput,
} from "./types";

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "string" && err.trim()) return err.trim();
  if (err && typeof err === "object") {
    const rec = err as { message?: unknown; details?: unknown; hint?: unknown };
    if (typeof rec.message === "string" && rec.message.trim()) {
      return rec.message.trim();
    }
    if (typeof rec.details === "string" && rec.details.trim()) {
      return rec.details.trim();
    }
  }
  return fallback;
}

function normalizeSharedQuestState(raw: unknown): SharedQuestState | null {
  if (!raw || typeof raw !== "object") return null;
  const state = raw as SharedQuestState;
  const myCompleted = Boolean(state.my_completed_today);
  const partnerCompleted = Boolean(state.partner_completed_today);
  const history = Array.isArray(state.history)
    ? state.history.map((day) => ({
        ...day,
        partner_reflection: maskPartnerReflection(
          Boolean(day.my_completed),
          Boolean(day.partner_completed),
          day.partner_reflection ?? null
        ),
      }))
    : [];

  return {
    ...state,
    quest: state.quest ?? null,
    is_creator: Boolean(state.is_creator),
    partner_name: state.partner_name ?? null,
    mutual_days: typeof state.mutual_days === "number" ? state.mutual_days : 0,
    today: typeof state.today === "string" ? state.today : "",
    my_completed_today: myCompleted,
    my_today_log: state.my_today_log ?? null,
    partner_completed_today: partnerCompleted,
    partner_reflection: maskPartnerReflection(
      myCompleted,
      partnerCompleted,
      state.partner_reflection ?? null
    ),
    partner_quest_title: state.partner_quest_title ?? null,
    partner_minutes:
      typeof state.partner_minutes === "number" ? state.partner_minutes : null,
    history,
  };
}

export async function fetchMySharedQuestState(
  todayKey: string
): Promise<SharedQuestResult<SharedQuestState | null>> {
  try {
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, error: "Cloud sync is not configured." };
    }

    const { data, error } = await client.rpc("get_my_shared_quest_state", {
      p_today: todayKey,
    });

    if (error) {
      return {
        ok: false,
        error: extractErrorMessage(error, "Failed to load shared quest state."),
      };
    }

    return { ok: true, data: normalizeSharedQuestState(data) };
  } catch (err) {
    return {
      ok: false,
      error: extractErrorMessage(err, "Network error loading shared quest state."),
    };
  }
}

export async function fetchSharedQuestByInvite(
  inviteCode: string
): Promise<SharedQuestResult<SharedQuestInvitePreview | null>> {
  try {
    const cleanCode = inviteCode.trim();
    if (!cleanCode) {
      return { ok: false, error: "Invite code is required." };
    }

    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, error: "Cloud sync is not configured." };
    }

    const { data, error } = await client.rpc("get_shared_quest_by_invite", {
      p_invite_code: cleanCode,
    });

    if (error) {
      return {
        ok: false,
        error: extractErrorMessage(error, "Failed to look up shared quest invite."),
      };
    }

    return {
      ok: true,
      data: (data as SharedQuestInvitePreview | null) ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      error: extractErrorMessage(err, "Network error loading shared quest invite."),
    };
  }
}

export async function createSharedQuest(
  minMinutes: number,
  creatorName: string,
  targetDays: number = 7
): Promise<SharedQuestResult<SharedQuestRecord>> {
  try {
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, error: "Cloud sync is not configured." };
    }

    const { data, error } = await client.rpc("create_shared_quest", {
      p_min_minutes: Math.max(5, Math.round(minMinutes)),
      p_creator_name: creatorName.trim() || "Adventurer",
      p_target_days: Math.max(1, Math.round(targetDays)),
    });

    if (error) {
      return {
        ok: false,
        error: extractErrorMessage(error, "Failed to create shared quest."),
      };
    }

    if (!data || typeof data !== "object") {
      return { ok: false, error: "Shared quest was not returned by server." };
    }

    return { ok: true, data: data as SharedQuestRecord };
  } catch (err) {
    return {
      ok: false,
      error: extractErrorMessage(err, "Network error creating shared quest."),
    };
  }
}

export async function acceptSharedQuest(
  inviteCode: string,
  partnerName: string,
  todayKey: string
): Promise<SharedQuestResult<SharedQuestRecord>> {
  try {
    const cleanCode = inviteCode.trim();
    if (!cleanCode) {
      return { ok: false, error: "Invite code is required." };
    }

    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, error: "Cloud sync is not configured." };
    }

    const { data, error } = await client.rpc("accept_shared_quest", {
      p_invite_code: cleanCode,
      p_partner_name: partnerName.trim() || "Adventurer",
      p_today: todayKey,
    });

    if (error) {
      return {
        ok: false,
        error: extractErrorMessage(error, "Failed to accept shared quest."),
      };
    }

    if (!data || typeof data !== "object") {
      return { ok: false, error: "Accepted shared quest was not returned by server." };
    }

    return { ok: true, data: data as SharedQuestRecord };
  } catch (err) {
    return {
      ok: false,
      error: extractErrorMessage(err, "Network error accepting shared quest."),
    };
  }
}

export async function submitSharedQuestLog(
  input: SubmitSharedQuestLogInput
): Promise<SharedQuestResult<SharedQuestState>> {
  try {
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, error: "Cloud sync is not configured." };
    }

    const { data, error } = await client.rpc("submit_shared_quest_log", {
      p_shared_quest_id: input.sharedQuestId,
      p_log_date: input.logDate,
      p_quest_title: input.questTitle.trim(),
      p_minutes_focused: Math.max(0, Math.round(input.minutesFocused)),
      p_reflection_text: input.reflectionText.trim(),
    });

    if (error) {
      return {
        ok: false,
        error: extractErrorMessage(error, "Failed to submit shared quest log."),
      };
    }

    const normalized = normalizeSharedQuestState(data);
    if (!normalized) {
      return { ok: false, error: "Updated shared quest state was not returned." };
    }

    return { ok: true, data: normalized };
  } catch (err) {
    return {
      ok: false,
      error: extractErrorMessage(err, "Network error submitting shared quest log."),
    };
  }
}

export async function leaveSharedQuest(
  sharedQuestId: string
): Promise<SharedQuestResult<SharedQuestRecord>> {
  try {
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, error: "Cloud sync is not configured." };
    }

    const { data, error } = await client.rpc("leave_shared_quest", {
      p_shared_quest_id: sharedQuestId,
    });

    if (error) {
      return {
        ok: false,
        error: extractErrorMessage(error, "Failed to leave shared quest."),
      };
    }

    if (!data || typeof data !== "object") {
      return { ok: false, error: "Updated shared quest was not returned by server." };
    }

    return { ok: true, data: data as SharedQuestRecord };
  } catch (err) {
    return {
      ok: false,
      error: extractErrorMessage(err, "Network error leaving shared quest."),
    };
  }
}
