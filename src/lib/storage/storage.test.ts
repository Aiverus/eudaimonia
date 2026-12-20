import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSampleVeteranCharacter } from "./bootstrap";
import { isValidCharacterState, LocalGuestAdapter } from "./local-guest";
import { isSupabaseConfigured } from "./supabase";

const originalWindow = globalThis.window;
const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const originalSupabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

afterEach(() => {
  if (originalWindow === undefined) {
    // @ts-expect-error restoring undefined window in node test env
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }
  if (originalSupabaseUrl === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
  }
  if (originalSupabaseKey === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalSupabaseKey;
  }
  vi.restoreAllMocks();
});

function installMockLocalStorage(storage: Partial<Storage>) {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    writable: true,
    value: {
      localStorage: storage,
    },
  });
}

describe("isValidCharacterState", () => {
  it("accepts a valid CharacterState produced by bootstrap", () => {
    const valid = buildSampleVeteranCharacter();
    expect(isValidCharacterState(valid)).toBe(true);
  });

  it("rejects null, primitives, and arrays", () => {
    expect(isValidCharacterState(null)).toBe(false);
    expect(isValidCharacterState(undefined)).toBe(false);
    expect(isValidCharacterState("state")).toBe(false);
    expect(isValidCharacterState([])).toBe(false);
  });

  it("rejects state missing dailyTemplates", () => {
    const state = buildSampleVeteranCharacter() as unknown as Record<string, unknown>;
    delete state.dailyTemplates;
    expect(isValidCharacterState(state)).toBe(false);
  });

  it("rejects state missing or invalid comfortBoundaries", () => {
    const missing = buildSampleVeteranCharacter() as unknown as Record<string, unknown>;
    delete missing.comfortBoundaries;
    expect(isValidCharacterState(missing)).toBe(false);

    const badIntensity = buildSampleVeteranCharacter();
    (badIntensity.comfortBoundaries as unknown as { intensity: string }).intensity =
      "extreme";
    expect(isValidCharacterState(badIntensity)).toBe(false);

    const nonBooleanFlag = buildSampleVeteranCharacter();
    (nonBooleanFlag.comfortBoundaries as unknown as { physical: string }).physical =
      "yes";
    expect(isValidCharacterState(nonBooleanFlag)).toBe(false);
  });

  it("rejects state missing day1Snapshot.attributes or day1Snapshot.skills", () => {
    const missingAttrs = buildSampleVeteranCharacter();
    delete (missingAttrs.day1Snapshot as unknown as Record<string, unknown>).attributes;
    expect(isValidCharacterState(missingAttrs)).toBe(false);

    const arrayAttrs = buildSampleVeteranCharacter();
    (arrayAttrs.day1Snapshot as unknown as Record<string, unknown>).attributes = [];
    expect(isValidCharacterState(arrayAttrs)).toBe(false);

    const missingSkills = buildSampleVeteranCharacter();
    delete (missingSkills.day1Snapshot as unknown as Record<string, unknown>).skills;
    expect(isValidCharacterState(missingSkills)).toBe(false);
  });

  it("rejects invalid date keys on currentDayKey or day1Snapshot.dayKey", () => {
    const badCurrent = buildSampleVeteranCharacter();
    badCurrent.currentDayKey = "2026/01/01";
    expect(isValidCharacterState(badCurrent)).toBe(false);

    const badSnapshot = buildSampleVeteranCharacter();
    badSnapshot.day1Snapshot.dayKey = "not-a-date";
    expect(isValidCharacterState(badSnapshot)).toBe(false);
  });

  it("rejects invalid numeric or boolean invariants", () => {
    const badChapter = buildSampleVeteranCharacter();
    badChapter.activeChapterIndex = 0;
    expect(isValidCharacterState(badChapter)).toBe(false);

    const badStreak = buildSampleVeteranCharacter();
    badStreak.disciplinedStreak = -1;
    expect(isValidCharacterState(badStreak)).toBe(false);

    const nanStreak = buildSampleVeteranCharacter();
    nanStreak.disciplinedStreak = Number.NaN;
    expect(isValidCharacterState(nanStreak)).toBe(false);

    const badLock = buildSampleVeteranCharacter();
    (badLock as unknown as { punishmentLocked: string }).punishmentLocked = "false";
    expect(isValidCharacterState(badLock)).toBe(false);
  });
});

describe("LocalGuestAdapter", () => {
  it("surfaces QuotaExceededError instead of swallowing it", async () => {
    const quotaErr = new Error("Storage quota exceeded");
    quotaErr.name = "QuotaExceededError";
    installMockLocalStorage({
      setItem: () => {
        throw quotaErr;
      },
      getItem: () => null,
      removeItem: () => {},
    });

    const adapter = new LocalGuestAdapter();
    const state = buildSampleVeteranCharacter();
    const res = await adapter.saveState(state);

    expect(res.ok).toBe(false);
    expect(res.quotaExceeded).toBe(true);
    expect(res.error).toMatch(/storage is full/i);
  });

  it("round-trips state with optional ownerUserId and returns empty when cleared", async () => {
    const store = new Map<string, string>();
    installMockLocalStorage({
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    });

    const adapter = new LocalGuestAdapter();
    expect(await adapter.loadState()).toEqual({ status: "empty" });

    const state = buildSampleVeteranCharacter();
    const saveRes = await adapter.saveState(state, "user-abc-123");
    expect(saveRes).toEqual({ ok: true });

    const loaded = await adapter.loadState();
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") {
      expect(loaded.state.id).toBe(state.id);
      expect(loaded.ownerUserId).toBe("user-abc-123");
    }

    const clearRes = await adapter.clearState();
    expect(clearRes).toEqual({ ok: true });
    expect(await adapter.loadState()).toEqual({ status: "empty" });
  });
});

describe("isSupabaseConfigured", () => {
  it("trims env vars and validates http/https URL format", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "  https://example.supabase.co  ";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "  anon-key-value  ";
    expect(isSupabaseConfigured()).toBe(true);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-url";
    expect(isSupabaseConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "ftp://example.supabase.co";
    expect(isSupabaseConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "   ";
    expect(isSupabaseConfigured()).toBe(false);
  });
});
