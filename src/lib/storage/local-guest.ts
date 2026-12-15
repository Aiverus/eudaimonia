import type { CharacterState } from "@/lib/engine";
import type { StorageAdapter } from "./adapter";

const STORAGE_KEY = "eudaimonia_character_state_v1";

export class LocalGuestAdapter implements StorageAdapter {
  readonly mode = "guest" as const;

  async loadState(): Promise<CharacterState | null> {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as CharacterState;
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
    window.localStorage.removeItem(STORAGE_KEY);
  }
}
