import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSampleVeteranCharacter } from "./bootstrap";
import { isValidCharacterState, LocalGuestAdapter } from "./local-guest";
import {
  fetchSupabaseAuthSettings,
  formatSupabaseAuthError,
  isSupabaseConfigured,
  isValidEmailAddress,
  normalizeEmailInput,
  parseAuthCallbackFromLocation,
  parseOtpOrMagicLinkInput,
  resetSupabaseAuthSettingsCacheForTests,
} from "./supabase";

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
  resetSupabaseAuthSettingsCacheForTests();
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

describe("auth email helpers", () => {
  it("normalizes email input by trimming and lowercasing", () => {
    expect(normalizeEmailInput("  Alice+Tag@Gmail.COM  ")).toBe(
      "alice+tag@gmail.com"
    );
  });

  it("accepts gmail, plus aliases, googlemail, .edu.vn, and custom domains while rejecting invalid emails", () => {
    expect(isValidEmailAddress("user@gmail.com")).toBe(true);
    expect(isValidEmailAddress("  User+eudaimonia@gmail.com ")).toBe(true);
    expect(isValidEmailAddress("user@googlemail.com")).toBe(true);
    expect(isValidEmailAddress("student@university.edu")).toBe(true);
    expect(isValidEmailAddress("sinh.vien@hust.edu.vn")).toBe(true);
    expect(isValidEmailAddress("hello@my-domain.io")).toBe(true);

    expect(isValidEmailAddress("")).toBe(false);
    expect(isValidEmailAddress("not-an-email")).toBe(false);
    expect(isValidEmailAddress("user@")).toBe(false);
    expect(isValidEmailAddress("@gmail.com")).toBe(false);
    expect(isValidEmailAddress("user name@gmail.com")).toBe(false);
    expect(isValidEmailAddress("user@localhost")).toBe(false);
  });
});

describe("parseAuthCallbackFromLocation", () => {
  it("detects implicit hash access_token and PKCE search code / token_hash", () => {
    expect(
      parseAuthCallbackFromLocation({
        pathname: "/",
        search: "",
        hash: "#access_token=abc&refresh_token=def&type=magiclink",
      })
    ).toEqual({ hasAuthSessionCallback: true, errorDescription: null });

    expect(
      parseAuthCallbackFromLocation({
        pathname: "/",
        search: "?code=pkce-code-123",
        hash: "",
      })
    ).toEqual({ hasAuthSessionCallback: true, errorDescription: null });

    expect(
      parseAuthCallbackFromLocation({
        pathname: "/",
        search: "?token_hash=th_123&type=email",
        hash: "",
      })
    ).toEqual({ hasAuthSessionCallback: true, errorDescription: null });

    expect(
      parseAuthCallbackFromLocation({
        pathname: "/tavern",
        search: "",
        hash: "",
      })
    ).toEqual({ hasAuthSessionCallback: false, errorDescription: null });
  });

  it("extracts error_description or error from hash or search", () => {
    expect(
      parseAuthCallbackFromLocation({
        pathname: "/",
        search: "",
        hash: "#error=access_denied&error_description=Email+link+is+invalid+or+has+expired",
      })
    ).toEqual({
      hasAuthSessionCallback: false,
      errorDescription: "Email link is invalid or has expired",
    });

    expect(
      parseAuthCallbackFromLocation({
        pathname: "/",
        search: "?error=server_error",
        hash: "",
      })
    ).toEqual({
      hasAuthSessionCallback: false,
      errorDescription: "server_error",
    });
  });
});

describe("parseOtpOrMagicLinkInput", () => {
  it("parses 6-digit and formatted OTP codes", () => {
    expect(parseOtpOrMagicLinkInput("123456")).toEqual({
      kind: "code",
      token: "123456",
    });
    expect(parseOtpOrMagicLinkInput("  123-456  ")).toEqual({
      kind: "code",
      token: "123456",
    });
    expect(parseOtpOrMagicLinkInput("123 456 78")).toEqual({
      kind: "code",
      token: "12345678",
    });
  });

  it("parses Supabase verify URLs with token or token_hash", () => {
    expect(
      parseOtpOrMagicLinkInput(
        "https://zzyebpvjlruxzplcilkl.supabase.co/auth/v1/verify?token=tok_abc&type=signup&redirect_to=http://localhost:3000"
      )
    ).toEqual({
      kind: "token_hash",
      tokenHash: "tok_abc",
      otpType: "signup",
    });

    expect(
      parseOtpOrMagicLinkInput(
        "https://example.com/?token_hash=hash_xyz"
      )
    ).toEqual({
      kind: "token_hash",
      tokenHash: "hash_xyz",
      otpType: "magiclink",
    });
  });

  it("parses implicit hash session URLs and rejects invalid inputs", () => {
    expect(
      parseOtpOrMagicLinkInput(
        "http://localhost:3000/#access_token=at_123&refresh_token=rt_456&type=magiclink"
      )
    ).toEqual({
      kind: "session_tokens",
      accessToken: "at_123",
      refreshToken: "rt_456",
    });

    expect(parseOtpOrMagicLinkInput("")).toBeNull();
    expect(parseOtpOrMagicLinkInput("123")).toBeNull();
    expect(parseOtpOrMagicLinkInput("https://example.com/no-tokens")).toBeNull();
    expect(parseOtpOrMagicLinkInput("not valid input!")).toBeNull();
  });
});

describe("formatSupabaseAuthError", () => {
  it("maps known Supabase Auth errors to actionable user-friendly messages", () => {
    expect(
      formatSupabaseAuthError(
        { code: "email_address_not_authorized", message: "Email address not authorized" },
        "otp"
      )
    ).toMatch(/built-in test mailer/i);

    expect(
      formatSupabaseAuthError(
        { status: 429, message: "For security purposes..." },
        "otp"
      )
    ).toMatch(/rate limit/i);

    expect(
      formatSupabaseAuthError(
        { code: "over_email_send_rate_limit", message: "Too many emails" },
        "otp"
      )
    ).toMatch(/rate limit/i);

    expect(
      formatSupabaseAuthError(
        { message: "Unsupported provider: provider is not enabled" },
        "google"
      )
    ).toMatch(/Google OAuth is not enabled/i);

    expect(
      formatSupabaseAuthError(
        { message: "Invalid login credentials" },
        "password_signin"
      )
    ).toMatch(/Incorrect email or password/i);

    expect(
      formatSupabaseAuthError(
        { message: "Email not confirmed" },
        "password_signin"
      )
    ).toMatch(/not confirmed yet/i);

    expect(
      formatSupabaseAuthError(
        { message: "Email link is invalid or has expired" },
        "verify_otp"
      )
    ).toMatch(/expired/i);

    expect(formatSupabaseAuthError({ message: "Custom backend failure" })).toBe(
      "Custom backend failure"
    );
    expect(formatSupabaseAuthError(null)).toBe(
      "Authentication failed. Please try again."
    );
  });
});

describe("fetchSupabaseAuthSettings", () => {
  it("returns null when Supabase env is missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    expect(await fetchSupabaseAuthSettings()).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fetches and caches GoTrue settings with apikey header and resets via test helper", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co///";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-123";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        external: { google: true, email: true },
        mailer_autoconfirm: false,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchSupabaseAuthSettings();
    const second = await fetchSupabaseAuthSettings();

    expect(first).toEqual({
      googleEnabled: true,
      emailEnabled: true,
      autoconfirm: false,
    });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://proj.supabase.co/auth/v1/settings",
      expect.objectContaining({
        headers: { apikey: "anon-123" },
      })
    );

    resetSupabaseAuthSettingsCacheForTests();
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        external: { google: false, email: false },
        mailer_autoconfirm: true,
      }),
    });

    const third = await fetchSupabaseAuthSettings();
    expect(third).toEqual({
      googleEnabled: false,
      emailEnabled: false,
      autoconfirm: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it("returns null on non-2xx or network error", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-123";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({ ok: false, status: 500 })
    );
    expect(await fetchSupabaseAuthSettings()).toBeNull();

    resetSupabaseAuthSettingsCacheForTests();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(new Error("network down"))
    );
    expect(await fetchSupabaseAuthSettings()).toBeNull();
    vi.unstubAllGlobals();
  });
});
