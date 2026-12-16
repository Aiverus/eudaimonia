import type { CharacterState } from "@/lib/engine";
import type { StorageAdapter } from "./adapter";

const STORAGE_KEY = "eudaimonia_character_state_v1";

export function isValidCharacterState(value: unknown): value is CharacterState {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<CharacterState>;
  return (
    typeof v.id === "string" &&
    typeof v.currentDayKey === "string" &&
    Array.isArray(v.skills) &&
    Array.isArray(v.quests) &&
    Array.isArray(v.chapters) &&
    Array.isArray(v.dailyLogs) &&
    Array.isArray(v.events) &&
    Boolean(v.day1Snapshot && typeof v.day1Snapshot.dayKey === "string")
  );
}

export class LocalGuestAdapter implements StorageAdapter {
  readonly mode = "guest" as const;

  async loadState(): Promise<CharacterState | null> {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return isValidCharacterState(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  async saveState(state: CharacterState): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  async clearState(): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
}
