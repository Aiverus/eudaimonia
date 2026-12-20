import type { CharacterState } from "@/lib/engine";
import type {
  LoadStateResult,
  StorageAdapter,
  StorageMutationResult,
} from "./adapter";

const STORAGE_KEY = "eudaimonia_character_state_v1";
const DAY_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_INTENSITIES = new Set(["moderate", "demanding", "spartan"]);

interface StoredLocalEnvelope {
  __envelope: 1;
  ownerUserId?: string | null;
  state: CharacterState;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function isValidCharacterState(value: unknown): value is CharacterState {
  if (!isPlainObject(value)) return false;
  const v = value as Partial<CharacterState>;

  if (typeof v.id !== "string" || v.id.length === 0) return false;
  if (typeof v.displayName !== "string" || v.displayName.length === 0) return false;
  if (typeof v.archetypeClass !== "string" || v.archetypeClass.length === 0) return false;
  if (typeof v.currentDayKey !== "string" || !DAY_KEY_REGEX.test(v.currentDayKey)) {
    return false;
  }
  if (
    typeof v.activeChapterIndex !== "number" ||
    !Number.isFinite(v.activeChapterIndex) ||
    v.activeChapterIndex < 1
  ) {
    return false;
  }
  if (
    typeof v.disciplinedStreak !== "number" ||
    !Number.isFinite(v.disciplinedStreak) ||
    v.disciplinedStreak < 0
  ) {
    return false;
  }
  if (typeof v.punishmentLocked !== "boolean") return false;

  if (!Array.isArray(v.dailyTemplates)) return false;
  if (!Array.isArray(v.skills)) return false;
  if (!Array.isArray(v.quests)) return false;
  if (!Array.isArray(v.chapters)) return false;
  if (!Array.isArray(v.dailyLogs)) return false;
  if (!Array.isArray(v.events)) return false;

  if (!isPlainObject(v.comfortBoundaries)) return false;
  const cb = v.comfortBoundaries;
  if (
    typeof cb.physical !== "boolean" ||
    typeof cb.social !== "boolean" ||
    typeof cb.focus !== "boolean" ||
    typeof cb.intensity !== "string" ||
    !VALID_INTENSITIES.has(cb.intensity)
  ) {
    return false;
  }

  if (!isPlainObject(v.day1Snapshot)) return false;
  const snap = v.day1Snapshot;
  if (
    typeof snap.dayKey !== "string" ||
    !DAY_KEY_REGEX.test(snap.dayKey) ||
    !Array.isArray(snap.skills) ||
    !isPlainObject(snap.attributes)
  ) {
    return false;
  }

  return true;
}

export class LocalGuestAdapter implements StorageAdapter {
  readonly mode = "guest" as const;

  async loadState(): Promise<LoadStateResult> {
    if (typeof window === "undefined") return { status: "empty" };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { status: "empty" };
      const parsed: unknown = JSON.parse(raw);

      if (
        isPlainObject(parsed) &&
        parsed.__envelope === 1 &&
        "state" in parsed
      ) {
        const envelope = parsed as unknown as StoredLocalEnvelope;
        if (!isValidCharacterState(envelope.state)) {
          return {
            status: "error",
            error: "Saved local character data is corrupted or invalid.",
          };
        }
        return {
          status: "ok",
          state: envelope.state,
          ownerUserId:
            typeof envelope.ownerUserId === "string"
              ? envelope.ownerUserId
              : null,
        };
      }

      if (!isValidCharacterState(parsed)) {
        return {
          status: "error",
          error: "Saved local character data is corrupted or invalid.",
        };
      }
      return { status: "ok", state: parsed, ownerUserId: null };
    } catch (err) {
      return {
        status: "error",
        error:
          err instanceof Error
            ? err.message
            : "Failed to read character state from browser storage.",
      };
    }
  }

  async saveState(
    state: CharacterState,
    ownerUserId?: string | null
  ): Promise<StorageMutationResult> {
    if (typeof window === "undefined") return { ok: true };
    try {
      const payload: StoredLocalEnvelope = {
        __envelope: 1,
        ownerUserId: ownerUserId ?? null,
        state,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return { ok: true };
    } catch (err) {
      if (isQuotaExceededError(err)) {
        return {
          ok: false,
          quotaExceeded: true,
          error:
            "Browser storage is full. Clear older proof attachments or free browser storage to keep saving locally.",
        };
      }
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to save character state to browser storage.",
      };
    }
  }

  async clearState(): Promise<StorageMutationResult> {
    if (typeof window === "undefined") return { ok: true };
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to clear browser storage.",
      };
    }
  }
}
