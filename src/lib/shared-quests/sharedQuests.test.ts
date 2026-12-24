import { afterEach, describe, expect, it } from "vitest";
import {
  buildInviteUrl,
  computeMutualDays,
  getRemainingDays,
  isQualifyingMinutes,
  maskPartnerReflection,
  resolveSharedQuestStatus,
  SHARED_QUEST_BONUS_XP,
  validateSharedReflection,
} from "./logic";

describe("Shared Quests Domain Logic", () => {
  it("exports the expected completion bonus XP constant", () => {
    expect(SHARED_QUEST_BONUS_XP).toBe(150);
  });

  describe("computeMutualDays", () => {
    it("counts only distinct dates where 2 distinct users logged", () => {
      const logs = [
        { user_id: "user-a", log_date: "2026-04-01" },
        { user_id: "user-b", log_date: "2026-04-01" },
        { user_id: "user-a", log_date: "2026-04-02" },
        { user_id: "user-b", log_date: "2026-04-03" },
        { user_id: "user-a", log_date: "2026-04-04" },
        { user_id: "user-b", log_date: "2026-04-04" },
      ];
      expect(computeMutualDays(logs)).toBe(2);
    });

    it("ignores 1-user days and duplicate logs from the same user on the same date", () => {
      const logs = [
        { user_id: "user-a", log_date: "2026-04-01" },
        { user_id: "user-a", log_date: "2026-04-01" },
        { user_id: "user-a", log_date: "2026-04-01" },
        { user_id: "user-b", log_date: "2026-04-02" },
        { user_id: "user-b", log_date: "2026-04-02" },
      ];
      expect(computeMutualDays(logs)).toBe(0);
    });

    it("deduplicates repeated logs on a mutual day and ignores blank entries", () => {
      const logs = [
        { user_id: "user-a", log_date: "2026-04-05" },
        { user_id: "user-a", log_date: "2026-04-05" },
        { user_id: "user-b", log_date: "2026-04-05" },
        { user_id: "user-b", log_date: "2026-04-05" },
        { user_id: "", log_date: "2026-04-06" },
        { user_id: "user-a", log_date: "  " },
      ];
      expect(computeMutualDays(logs)).toBe(1);
      expect(computeMutualDays([])).toBe(0);
    });
  });

  describe("maskPartnerReflection", () => {
    it("returns null whenever !myCompletedToday, even if partner logged", () => {
      expect(
        maskPartnerReflection(false, true, "Shipped the onboarding flow.")
      ).toBeNull();
      expect(
        maskPartnerReflection(false, false, "Shipped the onboarding flow.")
      ).toBeNull();
    });

    it("returns null when partner has not completed today or reflection is null", () => {
      expect(
        maskPartnerReflection(true, false, "Shipped the onboarding flow.")
      ).toBeNull();
      expect(maskPartnerReflection(true, true, null)).toBeNull();
    });

    it("returns partner reflection only when both participants logged today", () => {
      expect(
        maskPartnerReflection(true, true, "Wrapped up 45m of deep writing.")
      ).toBe("Wrapped up 45m of deep writing.");
    });
  });

  describe("isQualifyingMinutes", () => {
    it("enforces boundary checks across the 20-60 minute range", () => {
      expect(isQualifyingMinutes(19, 20)).toBe(false);
      expect(isQualifyingMinutes(20, 20)).toBe(true);
      expect(isQualifyingMinutes(24, 25)).toBe(false);
      expect(isQualifyingMinutes(25, 25)).toBe(true);
      expect(isQualifyingMinutes(30, 30)).toBe(true);
      expect(isQualifyingMinutes(44, 45)).toBe(false);
      expect(isQualifyingMinutes(45, 45)).toBe(true);
      expect(isQualifyingMinutes(59, 60)).toBe(false);
      expect(isQualifyingMinutes(60, 60)).toBe(true);
      expect(isQualifyingMinutes(75, 60)).toBe(true);
    });

    it("returns false for non-finite inputs", () => {
      expect(isQualifyingMinutes(Number.NaN, 25)).toBe(false);
      expect(isQualifyingMinutes(30, Number.NaN)).toBe(false);
      expect(isQualifyingMinutes(Number.POSITIVE_INFINITY, 25)).toBe(false);
      expect(isQualifyingMinutes(25, Number.NEGATIVE_INFINITY)).toBe(false);
    });
  });

  describe("getRemainingDays", () => {
    it("computes 7 remaining days on startDate for a startDate..startDate+6 window", () => {
      const startDate = "2026-04-01";
      const endDate = "2026-04-07"; // startDate + 6
      expect(getRemainingDays(endDate, startDate)).toBe(7);
      expect(getRemainingDays(endDate, "2026-04-04")).toBe(4);
      expect(getRemainingDays(endDate, endDate)).toBe(1);
    });

    it("returns 0 when todayKey is past endDate", () => {
      expect(getRemainingDays("2026-04-07", "2026-04-08")).toBe(0);
      expect(getRemainingDays("2026-04-07", "2026-05-01")).toBe(0);
    });

    it("handles month rollovers and null/malformed date keys safely", () => {
      expect(getRemainingDays("2026-05-04", "2026-04-28")).toBe(7);
      expect(getRemainingDays(null, "2026-04-01")).toBe(0);
      expect(getRemainingDays("invalid", "2026-04-01")).toBe(0);
      expect(getRemainingDays("2026-04-07", "2026-02-30")).toBe(0);
    });
  });

  describe("resolveSharedQuestStatus", () => {
    it("returns completed when mutualDays reaches or exceeds targetDays", () => {
      expect(
        resolveSharedQuestStatus("active", 5, 5, "2026-04-07", "2026-04-05")
      ).toBe("completed");
      expect(
        resolveSharedQuestStatus("active", 6, 5, "2026-04-07", "2026-04-10")
      ).toBe("completed");
    });

    it("returns expired when past endDate and below targetDays", () => {
      expect(
        resolveSharedQuestStatus("active", 4, 5, "2026-04-07", "2026-04-08")
      ).toBe("expired");
    });

    it("returns active when within the window and below targetDays", () => {
      expect(
        resolveSharedQuestStatus("active", 2, 5, "2026-04-07", "2026-04-01")
      ).toBe("active");
      expect(
        resolveSharedQuestStatus("active", 4, 5, "2026-04-07", "2026-04-07")
      ).toBe("active");
    });

    it("preserves pending, cancelled, completed, and expired statuses", () => {
      expect(
        resolveSharedQuestStatus("pending", 0, 5, null, "2026-04-01")
      ).toBe("pending");
      expect(
        resolveSharedQuestStatus("cancelled", 5, 5, "2026-04-07", "2026-04-01")
      ).toBe("cancelled");
      expect(
        resolveSharedQuestStatus("completed", 3, 5, "2026-04-07", "2026-04-01")
      ).toBe("completed");
      expect(
        resolveSharedQuestStatus("expired", 2, 5, "2026-04-07", "2026-04-05")
      ).toBe("expired");
    });
  });

  describe("validateSharedReflection", () => {
    it("rejects empty, short (< 5 chars), and low-effort filler reflections", () => {
      expect(validateSharedReflection("").valid).toBe(false);
      expect(validateSharedReflection("   ").valid).toBe(false);
      expect(validateSharedReflection("abcd").valid).toBe(false);
      expect(validateSharedReflection("done").valid).toBe(false);
      expect(validateSharedReflection("DONE!").valid).toBe(false);
      expect(validateSharedReflection("ok").valid).toBe(false);
      expect(validateSharedReflection("okay.").valid).toBe(false);
      expect(validateSharedReflection("all done").valid).toBe(false);
      expect(validateSharedReflection("aaaaa").valid).toBe(false);
    });

    it("accepts meaningful English and Vietnamese sentences", () => {
      expect(
        validateSharedReflection(
          "Finished the database migration and verified all RLS policies."
        )
      ).toEqual({ valid: true });

      expect(
        validateSharedReflection(
          "Hoàn thành bản nháp báo cáo tuần và sửa xong hai lỗi giao diện."
        )
      ).toEqual({ valid: true });
    });
  });

  describe("buildInviteUrl", () => {
    const originalWindow = globalThis.window;

    afterEach(() => {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    });

    it("builds a full URL when an explicit origin is provided", () => {
      expect(buildInviteUrl("AB12CD34", "https://eudaimonia.app")).toBe(
        "https://eudaimonia.app/join/AB12CD34"
      );
      expect(buildInviteUrl("  XY99ZZ00 ", "https://eudaimonia.app///")).toBe(
        "https://eudaimonia.app/join/XY99ZZ00"
      );
    });

    it("returns a relative path when origin is omitted and window is unavailable", () => {
      Object.defineProperty(globalThis, "window", {
        value: undefined,
        configurable: true,
        writable: true,
      });
      expect(buildInviteUrl("INVITE42")).toBe("/join/INVITE42");
    });

    it("uses window.location.origin when origin is omitted in a browser environment", () => {
      Object.defineProperty(globalThis, "window", {
        value: { location: { origin: "https://hearth.eudaimonia.dev/" } },
        configurable: true,
        writable: true,
      });
      expect(buildInviteUrl("HEARTH01")).toBe(
        "https://hearth.eudaimonia.dev/join/HEARTH01"
      );
    });
  });
});
