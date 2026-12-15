import type { CharacterState } from "@/lib/engine";

export interface StorageAdapter {
  readonly mode: "guest" | "cloud";
  loadState(): Promise<CharacterState | null>;
  saveState(state: CharacterState): Promise<void>;
  clearState(): Promise<void>;
}
