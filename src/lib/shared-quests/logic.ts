import type { SharedQuestStatus } from "./types";

export const SHARED_QUEST_BONUS_XP = 150;

const DAY_KEY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const FILLER_REFLECTIONS = new Set([
  "ok",
  "okay",
  "k",
  "kk",
  "done",
  "good",
  "nice",
  "fine",
  "yes",
  "yep",
  "yeah",
  "nope",
  "finished",
  "completed",
  "complete",
  "test",
  "testing",
  "asdf",
  "asdfg",
  "qwerty",
  "none",
  "nothing",
  "idk",
  "same",
  "great",
  "cool",
  "worked",
  "did it",
  "all done",
]);

function parseDayKeyToCalendarUtcMs(dayKey: string): number | null {
  const match = DAY_KEY_REGEX.exec(dayKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

function diffDayKeys(fromDayKey: string, toDayKey: string): number | null {
  const fromMs = parseDayKeyToCalendarUtcMs(fromDayKey);
  const toMs = parseDayKeyToCalendarUtcMs(toDayKey);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Counts distinct `log_date` entries where exactly 2 distinct users logged completion.
 */
export function computeMutualDays(
  logs: Array<{ user_id: string; log_date: string }>
): number {
  const usersByDate = new Map<string, Set<string>>();
  for (const log of logs) {
    const date = log.log_date?.trim();
    const userId = log.user_id?.trim();
    if (!date || !userId) continue;
    let set = usersByDate.get(date);
    if (!set) {
      set = new Set<string>();
      usersByDate.set(date, set);
    }
    set.add(userId);
  }

  let mutual = 0;
  for (const userSet of usersByDate.values()) {
    if (userSet.size === 2) {
      mutual += 1;
    }
  }
  return mutual;
}

/**
 * Enforces blind reflection exchange: returns partnerReflection only when both
 * participants have completed today's shared quest log.
 */
export function maskPartnerReflection(
  myCompletedToday: boolean,
  partnerCompletedToday: boolean,
  partnerReflection: string | null
): string | null {
  if (!myCompletedToday || !partnerCompletedToday) {
    return null;
  }
  return partnerReflection;
}

/**
 * Returns true if focused minutes meet or exceed the quest's minimum minute threshold.
 */
export function isQualifyingMinutes(
  minutes: number,
  minMinutes: number
): boolean {
  if (!Number.isFinite(minutes) || !Number.isFinite(minMinutes)) {
    return false;
  }
  return minutes >= Math.max(0, minMinutes);
}

/**
 * Computes remaining calendar days (inclusive of endDate) using local YYYY-MM-DD arithmetic.
 * Returns 0 when endDate is null, malformed, or already in the past.
 */
export function getRemainingDays(
  endDate: string | null,
  todayKey: string
): number {
  if (!endDate) return 0;
  const diff = diffDayKeys(todayKey, endDate);
  if (diff === null) return 0;
  return Math.max(0, diff + 1);
}

/**
 * Resolves the effective lifecycle status of a shared quest given progress and local calendar date.
 */
export function resolveSharedQuestStatus(
  status: SharedQuestStatus,
  mutualDays: number,
  targetDays: number,
  endDate: string | null,
  todayKey: string
): SharedQuestStatus {
  if (status === "cancelled") return "cancelled";
  if (status === "completed") return "completed";
  if (status === "pending") return "pending";

  if (targetDays > 0 && mutualDays >= targetDays) {
    return "completed";
  }

  if (status === "expired") return "expired";

  if (endDate) {
    const diff = diffDayKeys(todayKey, endDate);
    if (diff !== null && diff < 0) {
      return "expired";
    }
  }

  return "active";
}

/**
 * Validates a shared quest reflection before submission.
 * Requires >= 5 trimmed chars and rejects low-effort filler text.
 */
export function validateSharedReflection(text: string): {
  valid: boolean;
  message?: string;
} {
  const trimmed = text.trim();
  if (trimmed.length < 5) {
    return {
      valid: false,
      message: "Write at least 5 characters reflecting on your focus session.",
    };
  }

  const normalized = trimmed
    .toLowerCase()
    .replace(/[.!?,;:\-_'"]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (
    FILLER_REFLECTIONS.has(normalized) ||
    /^([a-z0-9])\1+$/i.test(normalized.replace(/\s+/g, ""))
  ) {
    return {
      valid: false,
      message:
        "Share a brief, specific note about what you accomplished instead of filler text.",
    };
  }

  return { valid: true };
}

/**
 * Builds the shareable invite URL (`/join/${inviteCode}`).
 */
export function buildInviteUrl(inviteCode: string, origin?: string): string {
  const cleanCode = encodeURIComponent(inviteCode.trim());
  const path = `/join/${cleanCode}`;
  const cleanOrigin = origin?.trim().replace(/\/+$/, "");
  if (cleanOrigin) {
    return `${cleanOrigin}${path}`;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin.replace(/\/+$/, "")}${path}`;
  }
  return path;
}
