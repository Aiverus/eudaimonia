import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeRemainingMs,
  focusTimerStore,
  formatMmSs,
  parseDurationMinutesFromTitle,
} from "./focusTimer";

describe("Focus Timer Engine", () => {
  beforeEach(() => {
    focusTimerStore.clearForTests();
  });

  it("auto-detects duration from quest titles and defaults to 25m", () => {
    expect(parseDurationMinutesFromTitle("60m Phone-Free Deep Build")).toEqual({
      minutes: 60,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("35m Physical Conditioning")).toEqual({
      minutes: 35,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("1h 15m Exam Prep")).toEqual({
      minutes: 75,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("3 Meaningful Outreach Messages")).toEqual({
      minutes: 25,
      detected: false,
    });
  });

  it("formats remaining milliseconds into tabular MM:SS without drift", () => {
    expect(formatMmSs(60 * 60 * 1000)).toBe("60:00");
    expect(formatMmSs(61_200)).toBe("01:02");
    expect(formatMmSs(0)).toBe("00:00");
  });

  it("enforces a single active timer and calculates drift-free remaining time", () => {
    const t0 = 1_700_000_000_000;
    focusTimerStore.start("q1", 30 * 60_000, t0);

    // 5 minutes later, start q2 -> q1 must auto-pause with 25m left
    const t1 = t0 + 5 * 60_000;
    focusTimerStore.start("q2", 25 * 60_000, t1);

    const e1 = focusTimerStore.getEntry("q1", 30 * 60_000);
    const e2 = focusTimerStore.getEntry("q2", 25 * 60_000);

    expect(e1.status).toBe("paused");
    expect(e1.remainingMs).toBe(25 * 60_000);
    expect(e2.status).toBe("running");
    expect(computeRemainingMs(e2, t1 + 60_000)).toBe(24 * 60_000);
  });

  it("BUG-35: parses decimal hours and avoids distance meter strings", () => {
    expect(parseDurationMinutesFromTitle("1.5h Deep Focus")).toEqual({
      minutes: 90,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("800m track repeat")).toEqual({
      minutes: 25,
      detected: false,
    });
    expect(parseDurationMinutesFromTitle("400m sprint")).toEqual({
      minutes: 25,
      detected: false,
    });
  });

  it("BUG-17: updates idle and reset durations on capacity-mode changes unless customDuration is set", () => {
    const t0 = 1_700_000_000_000;
    // Start and reset q1 without custom duration -> status is idle, customDuration is falsy
    focusTimerStore.start("q1", 60 * 60_000, t0);
    focusTimerStore.reset("q1", 60 * 60_000);

    // Capacity mode switches to Light (40m) -> idle entry reflects new default immediately
    const idleAfterLight = focusTimerStore.getEntry("q1", 40 * 60_000);
    expect(idleAfterLight.durationMs).toBe(40 * 60_000);
    expect(idleAfterLight.remainingMs).toBe(40 * 60_000);

    // Reset also adopts new defaultDurationMs when customDuration is not set
    focusTimerStore.start("q1", 40 * 60_000, t0);
    focusTimerStore.reset("q1", 75 * 60_000);
    const resetAfterDeep = focusTimerStore.getEntry("q1", 75 * 60_000);
    expect(resetAfterDeep.durationMs).toBe(75 * 60_000);
    expect(resetAfterDeep.remainingMs).toBe(75 * 60_000);

    // Explicitly setting custom duration locks it against defaultDurationMs changes
    focusTimerStore.setDuration("q2", 15 * 60_000);
    const customIdle = focusTimerStore.getEntry("q2", 40 * 60_000);
    expect(customIdle.customDuration).toBe(true);
    expect(customIdle.durationMs).toBe(15 * 60_000);
    expect(customIdle.remainingMs).toBe(15 * 60_000);

    focusTimerStore.start("q2", 40 * 60_000, t0);
    focusTimerStore.reset("q2", 75 * 60_000);
    const customAfterReset = focusTimerStore.getEntry("q2", 75 * 60_000);
    expect(customAfterReset.customDuration).toBe(true);
    expect(customAfterReset.durationMs).toBe(15 * 60_000);
    expect(customAfterReset.remainingMs).toBe(15 * 60_000);
  });

  describe("persistence, hydrate validation, and clearAll (BUG-36)", () => {
    const storageMap = new Map<string, string>();
    const originalWindow = globalThis.window;

    beforeEach(() => {
      storageMap.clear();
      const mockWindow = {
        localStorage: {
          getItem: (key: string) => storageMap.get(key) ?? null,
          setItem: (key: string, value: string) => {
            storageMap.set(key, value);
          },
          removeItem: (key: string) => {
            storageMap.delete(key);
          },
        },
      };
      Object.defineProperty(globalThis, "window", {
        value: mockWindow,
        configurable: true,
        writable: true,
      });
    });

    afterEach(() => {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
      focusTimerStore.clearForTests(true);
    });

    it("hydrate() rejects JSON arrays and drops corrupt or NaN entries while preserving valid ones", () => {
      // 1. Array payload is rejected cleanly
      storageMap.set("eudaimonia_focus_timers_v1", JSON.stringify([{ questId: "q1" }]));
      focusTimerStore.clearForTests(false);
      expect(focusTimerStore.getEntry("q1", 25 * 60_000).status).toBe("idle");

      // 2. Mixed valid + corrupt entries: only valid entry survives
      storageMap.set(
        "eudaimonia_focus_timers_v1",
        JSON.stringify({
          valid_q: {
            questId: "valid_q",
            durationMs: 1_800_000,
            remainingMs: 900_000,
            status: "paused",
            customDuration: true,
          },
          bad_status: {
            questId: "bad_status",
            durationMs: 1_500_000,
            remainingMs: 1_500_000,
            status: "bogus",
          },
          bad_duration: {
            questId: "bad_duration",
            durationMs: 0,
            remainingMs: 1000,
            status: "paused",
          },
          nan_remaining: {
            questId: "nan_remaining",
            durationMs: 1_500_000,
            remainingMs: null,
            status: "paused",
          },
          bad_endtime: {
            questId: "bad_endtime",
            durationMs: 1_500_000,
            remainingMs: 1_000_000,
            status: "running",
            endTime: "not-a-number",
          },
          not_object: "corrupt",
        })
      );
      focusTimerStore.clearForTests(false);

      const validEntry = focusTimerStore.getEntry("valid_q", 25 * 60_000);
      expect(validEntry.status).toBe("paused");
      expect(validEntry.remainingMs).toBe(900_000);
      expect(validEntry.customDuration).toBe(true);

      // Corrupt entries were dropped so getEntry returns fresh idle defaults
      expect(focusTimerStore.getEntry("bad_status", 25 * 60_000).status).toBe("idle");
      expect(focusTimerStore.getEntry("bad_duration", 25 * 60_000).durationMs).toBe(25 * 60_000);
      expect(focusTimerStore.getEntry("nan_remaining", 25 * 60_000).status).toBe("idle");
      expect(focusTimerStore.getEntry("bad_endtime", 25 * 60_000).status).toBe("idle");
    });

    it("clearAll() clears in-memory entries, removes STORAGE_KEY from localStorage, and notifies listeners", () => {
      const listener = vi.fn();
      const unsub = focusTimerStore.subscribe("q_clear", listener);

      focusTimerStore.setDuration("q_clear", 45 * 60_000);
      expect(storageMap.has("eudaimonia_focus_timers_v1")).toBe(true);
      expect(focusTimerStore.getEntry("q_clear", 25 * 60_000).durationMs).toBe(45 * 60_000);

      listener.mockClear();
      focusTimerStore.clearAll();

      expect(storageMap.has("eudaimonia_focus_timers_v1")).toBe(false);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(focusTimerStore.getEntry("q_clear", 25 * 60_000).durationMs).toBe(25 * 60_000);
      unsub();
    });
  });
});
