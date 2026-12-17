import { beforeEach, describe, expect, it } from "vitest";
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
});
