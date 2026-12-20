import type { CharacterState } from "@/lib/engine";

export type LoadStateResult =
  | { status: "ok"; state: CharacterState; ownerUserId?: string | null }
  | { status: "empty" }
  | { status: "error"; error: string };

export type StorageMutationResult = {
  ok: boolean;
  error?: string;
  quotaExceeded?: boolean;
};

export interface StorageAdapter {
  readonly mode: "guest" | "cloud";
  loadState(): Promise<LoadStateResult>;
  saveState(state: CharacterState): Promise<StorageMutationResult>;
  clearState(): Promise<StorageMutationResult>;
}
