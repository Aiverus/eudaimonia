import { describe, expect, it, vi } from "vitest";
import {
  AMBIENT_SOUNDSCAPES,
  ambientAudioEngine,
  type AmbientSoundscape,
} from "@/lib/timer/ambientAudio";
import {
  CampfireVerdictRequestSchema,
  RecentHistoryDaySchema,
  type RecentHistoryDay,
} from "@/lib/ai/schemas";
import { generateFallbackCampfireVerdict } from "@/lib/ai/fallback";
import { buildDefaultPunishmentQuest } from "@/lib/engine/judgment";
import type { ComfortBoundaries } from "@/lib/engine/types";

describe("Phase 2.1: Ambient Audio Engine & Soundscapes", () => {
  it("exports 3 soundscapes (hearth, rain, brown) with EN and VI labels", () => {
    expect(AMBIENT_SOUNDSCAPES).toHaveLength(3);
    const ids = AMBIENT_SOUNDSCAPES.map((s) => s.id);
    expect(ids).toEqual(["hearth", "rain", "brown"]);

    for (const meta of AMBIENT_SOUNDSCAPES) {
      expect(meta.label.en.trim().length).toBeGreaterThan(0);
      expect(meta.label.vi.trim().length).toBeGreaterThan(0);
      expect(meta.description.en.trim().length).toBeGreaterThan(0);
      expect(meta.description.vi.trim().length).toBeGreaterThan(0);
    }
  });

  it("operates safely without AudioContext/window: clamps volume 0..1, switches soundscapes, and stops without throwing", () => {
    const initial = ambientAudioEngine.getState();
    expect(typeof initial.playing).toBe("boolean");
    expect(["hearth", "rain", "brown"]).toContain(initial.soundscape);
    expect(initial.volume).toBeGreaterThanOrEqual(0);
    expect(initial.volume).toBeLessThanOrEqual(1);

    const listener = vi.fn();
    const unsubscribe = ambientAudioEngine.subscribe(listener);

    try {
      // Volume clamping
      ambientAudioEngine.setVolume(-0.5);
      expect(ambientAudioEngine.getState().volume).toBe(0);

      ambientAudioEngine.setVolume(2.75);
      expect(ambientAudioEngine.getState().volume).toBe(1);

      ambientAudioEngine.setVolume(0.45);
      expect(ambientAudioEngine.getState().volume).toBe(0.45);

      ambientAudioEngine.setVolume(Number.NaN);
      expect(ambientAudioEngine.getState().volume).toBe(0.45);

      // Soundscape switching
      const sequence: AmbientSoundscape[] = ["rain", "brown", "hearth"];
      for (const sc of sequence) {
        expect(() => ambientAudioEngine.setSoundscape(sc)).not.toThrow();
        expect(ambientAudioEngine.getState().soundscape).toBe(sc);
      }

      // Safe no-op playback controls without AudioContext
      expect(() => ambientAudioEngine.play()).not.toThrow();
      expect(() => ambientAudioEngine.play("rain")).not.toThrow();
      expect(ambientAudioEngine.getState().soundscape).toBe("rain");
      expect(() => ambientAudioEngine.toggle()).not.toThrow();
      expect(() => ambientAudioEngine.stop()).not.toThrow();
      expect(ambientAudioEngine.getState().playing).toBe(false);

      expect(listener).toHaveBeenCalled();
    } finally {
      unsubscribe();
      ambientAudioEngine.setSoundscape("hearth");
      ambientAudioEngine.setVolume(0.45);
      ambientAudioEngine.stop();
    }
  });
});

describe("Phase 2.3: RecentHistoryDaySchema & CampfireVerdictRequestSchema", () => {
  const makeDay = (dayKey: string, overrides: Partial<RecentHistoryDay> = {}): RecentHistoryDay => ({
    dayKey,
    status: "disciplined",
    completedCount: 3,
    missedCount: 0,
    disciplineRating: 4,
    winNote: "Finished core build block",
    obstacleNote: "None noted",
    completedHoursLocal: [8, 9, 10],
    skippedQuestTitles: [],
    ...overrides,
  });

  it("accepts valid 3-day and 7-day recentHistory payloads", () => {
    const threeDays = [
      makeDay("2026-12-01"),
      makeDay("2026-12-02", { status: "partial", completedCount: 2, missedCount: 1 }),
      makeDay("2026-12-03"),
    ];

    const sevenDays = [
      makeDay("2026-12-01"),
      makeDay("2026-12-02"),
      makeDay("2026-12-03"),
      makeDay("2026-12-04"),
      makeDay("2026-12-05"),
      makeDay("2026-12-06"),
      makeDay("2026-12-07"),
    ];

    for (const history of [threeDays, sevenDays]) {
      const result = CampfireVerdictRequestSchema.safeParse({
        archetypeClass: "Software & Systems Builder",
        dayStatus: "disciplined",
        winNote: "Shipped feature end-to-end",
        obstacleNote: "Late afternoon fatigue",
        disciplineRating: 4,
        completedCount: 3,
        missedCount: 0,
        streak: 5,
        recentHistory: history,
        language: "en",
      });
      expect(result.success).toBe(true);
    }
  });

  it("rejects invalid dayKey formats in RecentHistoryDaySchema and CampfireVerdictRequestSchema", () => {
    const badDayKeys = [
      "2026/12/01",
      "12-01-2026",
      "2026-12-1",
      "2026-12-01T10:00:00Z",
      "yesterday",
      "",
    ];

    for (const badKey of badDayKeys) {
      const dayResult = RecentHistoryDaySchema.safeParse(makeDay(badKey));
      expect(dayResult.success).toBe(false);

      const reqResult = CampfireVerdictRequestSchema.safeParse({
        archetypeClass: "Software & Systems Builder",
        dayStatus: "partial",
        winNote: "Completed 2 quests",
        obstacleNote: "Distracted by phone",
        disciplineRating: 3,
        completedCount: 2,
        missedCount: 1,
        streak: 2,
        recentHistory: [makeDay("2026-12-01"), makeDay(badKey)],
        language: "en",
      });
      expect(reqResult.success).toBe(false);
    }
  });

  it("rejects recentHistory exceeding 7 entries", () => {
    const eightDays = Array.from({ length: 8 }, (_, i) =>
      makeDay(`2026-12-0${i + 1}`)
    );
    const result = CampfireVerdictRequestSchema.safeParse({
      archetypeClass: "Software & Systems Builder",
      dayStatus: "disciplined",
      winNote: "Solid day",
      obstacleNote: "None",
      disciplineRating: 5,
      completedCount: 3,
      missedCount: 0,
      streak: 8,
      recentHistory: eightDays,
      language: "en",
    });
    expect(result.success).toBe(false);
  });
});

describe("Phase 2.3: generateFallbackCampfireVerdict (Day 3+ Behavioral Observation)", () => {
  it("detects a morning time-of-day completion cluster in EN and VI", () => {
    const recentHistory: RecentHistoryDay[] = [
      {
        dayKey: "2026-12-01",
        status: "disciplined",
        completedCount: 3,
        missedCount: 0,
        disciplineRating: 4,
        completedHoursLocal: [7, 9, 10],
      },
      {
        dayKey: "2026-12-02",
        status: "partial",
        completedCount: 2,
        missedCount: 1,
        disciplineRating: 3,
        completedHoursLocal: [8, 10],
      },
      {
        dayKey: "2026-12-03",
        status: "disciplined",
        completedCount: 3,
        missedCount: 0,
        disciplineRating: 5,
        completedHoursLocal: [8, 9, 11],
      },
    ];

    const enVerdict = generateFallbackCampfireVerdict({
      archetypeClass: "Software & Systems Builder",
      dayStatus: "disciplined",
      completedCount: 3,
      missedCount: 0,
      streak: 4,
      recentHistory,
      language: "en",
    });
    expect(enVerdict).toMatch(/morning|5–11 AM/i);
    expect(enVerdict).toMatch(/100%/);
    expect(enVerdict).not.toMatch(/great job|keep it up/i);

    const viVerdict = generateFallbackCampfireVerdict({
      archetypeClass: "Software & Systems Builder",
      dayStatus: "disciplined",
      completedCount: 3,
      missedCount: 0,
      streak: 4,
      recentHistory,
      language: "vi",
    });
    expect(viVerdict).toMatch(/buổi sáng|5h–11h/i);
    expect(viVerdict).toMatch(/100%/);
  });

  it("detects a repeated skipped quest across 3+ days in EN and VI", () => {
    const recentHistory: RecentHistoryDay[] = [
      {
        dayKey: "2026-12-01",
        status: "partial",
        completedCount: 2,
        missedCount: 1,
        disciplineRating: 3,
        completedHoursLocal: [9, 14],
        skippedQuestTitles: ["35m Strength & Cardio Workout"],
      },
      {
        dayKey: "2026-12-02",
        status: "partial",
        completedCount: 2,
        missedCount: 1,
        disciplineRating: 3,
        completedHoursLocal: [10, 15],
        skippedQuestTitles: ["35m Strength & Cardio Workout"],
      },
      {
        dayKey: "2026-12-03",
        status: "partial",
        completedCount: 2,
        missedCount: 1,
        disciplineRating: 3,
        completedHoursLocal: [11, 16],
        skippedQuestTitles: ["35m Strength & Cardio Workout"],
      },
    ];

    const enVerdict = generateFallbackCampfireVerdict({
      archetypeClass: "Independent Founder",
      dayStatus: "partial",
      completedCount: 2,
      missedCount: 1,
      streak: 1,
      recentHistory,
      language: "en",
    });
    expect(enVerdict).toContain("35m Strength & Cardio Workout");
    expect(enVerdict).toMatch(/3 times/);
    expect(enVerdict).toMatch(/10 minutes/i);

    const viVerdict = generateFallbackCampfireVerdict({
      archetypeClass: "Independent Founder",
      dayStatus: "partial",
      completedCount: 2,
      missedCount: 1,
      streak: 1,
      recentHistory,
      language: "vi",
    });
    expect(viVerdict).toContain("35m Strength & Cardio Workout");
    expect(viVerdict).toMatch(/3 lần/);
    expect(viVerdict).toMatch(/10 phút/i);
  });

  it("detects a recurring obstacle trigger across recent days in EN and VI", () => {
    const recentHistory: RecentHistoryDay[] = [
      {
        dayKey: "2026-12-01",
        status: "partial",
        completedCount: 2,
        missedCount: 1,
        disciplineRating: 3,
        obstacleNote: "Got pulled into phone scrolling after dinner",
      },
      {
        dayKey: "2026-12-02",
        status: "partial",
        completedCount: 1,
        missedCount: 2,
        disciplineRating: 2,
        obstacleNote: "Watched YouTube on my phone instead of starting",
      },
    ];

    const enVerdict = generateFallbackCampfireVerdict({
      archetypeClass: "Creative Maker",
      dayStatus: "partial",
      completedCount: 2,
      missedCount: 1,
      streak: 0,
      obstacleNote: "Phone notifications broke my focus again",
      recentHistory,
      language: "en",
    });
    expect(enVerdict).toMatch(/phone|screen/i);
    expect(enVerdict).toMatch(/3 of your last 3/);

    const viVerdict = generateFallbackCampfireVerdict({
      archetypeClass: "Creative Maker",
      dayStatus: "partial",
      completedCount: 2,
      missedCount: 1,
      streak: 0,
      obstacleNote: "Lướt điện thoại quá lâu buổi tối",
      recentHistory: [
        {
          dayKey: "2026-12-01",
          status: "partial",
          completedCount: 2,
          missedCount: 1,
          disciplineRating: 3,
          obstacleNote: "Bị phân tâm vì mạng xã hội trên điện thoại",
        },
        {
          dayKey: "2026-12-02",
          status: "partial",
          completedCount: 1,
          missedCount: 2,
          disciplineRating: 2,
          obstacleNote: "Lướt màn hình trước giờ làm việc",
        },
      ],
      language: "vi",
    });
    expect(viVerdict).toMatch(/màn hình|điện thoại/i);
    expect(viVerdict).toMatch(/3 ngày gần đây/);
  });
});

describe("Phase 2.4: buildDefaultPunishmentQuest (Gentle 5-Minute Restart Momentum)", () => {
  const boundaries: ComfortBoundaries = {
    physical: true,
    social: true,
    focus: true,
    intensity: "demanding",
    exclusions: "",
  };

  it("generates a 5-minute chapter-tied Restart Momentum quest in EN", () => {
    const quest = buildDefaultPunishmentQuest(
      boundaries,
      "Systems Craft",
      "skill_systems_craft",
      "2026-12-05",
      1,
      "2026-12-06T08:00:00.000Z",
      "en",
      {
        chapterTitle: "Core Building Habits",
        bossTitle: "Ship Your First Live Project",
      }
    );

    expect(quest.type).toBe("punishment");
    expect(quest.status).toBe("locked_in");
    expect(quest.difficulty).toBe("easy");
    expect(quest.estimatedMinutes).toBe(5);
    expect(quest.baseEstimatedMinutes).toBe(5);
    expect(quest.skillId).toBe("skill_systems_craft");
    expect(quest.chapterIndex).toBe(1);
    expect(quest.title).toContain("5m Restart Momentum");
    expect(quest.title).toContain("Systems Craft");
    expect(quest.description).toContain("Ship Your First Live Project");
    expect(quest.description).toMatch(/5 calm minutes/i);
    expect(quest.servesGoal).toContain("Chapter 1");
    expect(quest.servesGoal).toContain("Ship Your First Live Project");
  });

  it("generates a 5-minute chapter-tied Restart Momentum quest in VI", () => {
    const quest = buildDefaultPunishmentQuest(
      boundaries,
      "Kỹ thuật Hệ thống",
      "skill_systems_craft",
      "2026-12-05",
      2,
      "2026-12-06T08:00:00.000Z",
      "vi",
      {
        chapterTitle: "Chiều sâu Kỹ thuật",
        bossTitle: "Ra mắt Sản phẩm Đầu tiên",
      }
    );

    expect(quest.type).toBe("punishment");
    expect(quest.status).toBe("locked_in");
    expect(quest.difficulty).toBe("easy");
    expect(quest.estimatedMinutes).toBe(5);
    expect(quest.baseEstimatedMinutes).toBe(5);
    expect(quest.chapterIndex).toBe(2);
    expect(quest.title).toContain("5p Khởi động lại nhịp độ");
    expect(quest.title).toContain("Kỹ thuật Hệ thống");
    expect(quest.description).toContain("Ra mắt Sản phẩm Đầu tiên");
    expect(quest.description).toMatch(/5 phút nhẹ nhàng/i);
    expect(quest.servesGoal).toContain("Chương 2");
    expect(quest.servesGoal).toContain("Ra mắt Sản phẩm Đầu tiên");
  });
});
