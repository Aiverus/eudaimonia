import { describe, expect, it } from "vitest";
import {
  en,
  vi,
  QUESTS_VI,
  applyStateTranslationOverlay,
  detectStateLanguage,
  getDictionary,
  getLocalizedQuestTemplate,
  getStateTranslationFingerprint,
  interpolate,
  type TranslatedStateOverlay,
} from "@/lib/i18n";
import { QUEST_LIBRARY, parseDurationMinutesFromTitle } from "@/lib/engine";
import { buildSampleVeteranCharacter } from "@/lib/storage/bootstrap";
import {
  CampfireVerdictRequestSchema,
  ForgeBuildRequestSchema,
  ForgedBuildSchema,
  PunishmentRequestSchema,
  PunishmentResponseSchema,
  TranslateStateRequestSchema,
  TranslatedStateOverlaySchema,
} from "@/lib/ai/schemas";
import {
  generateFallbackBuild,
  generateFallbackPunishment,
  generateFallbackVerdict,
} from "@/lib/ai/fallback";

function collectLeafEntries(
  obj: unknown,
  prefix = ""
): Array<{ path: string; value: unknown }> {
  if (obj === null || typeof obj !== "object") {
    return [{ path: prefix, value: obj }];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap((item, idx) =>
      collectLeafEntries(item, `${prefix}[${idx}]`)
    );
  }
  return Object.keys(obj as Record<string, unknown>)
    .sort()
    .flatMap((key) =>
      collectLeafEntries(
        (obj as Record<string, unknown>)[key],
        prefix ? `${prefix}.${key}` : key
      )
    );
}

function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
  return Array.from(new Set(matches)).sort();
}

describe("i18n dictionaries (en / vi)", () => {
  it("has exact key parity between en and vi dictionaries with non-empty string values", () => {
    const enEntries = collectLeafEntries(en);
    const viEntries = collectLeafEntries(vi);

    const enPaths = enEntries.map((e) => e.path);
    const viPaths = viEntries.map((e) => e.path);

    expect(viPaths).toEqual(enPaths);

    for (const entry of enEntries) {
      expect(typeof entry.value, `en.${entry.path} must be a string`).toBe(
        "string"
      );
      expect(
        (entry.value as string).trim().length,
        `en.${entry.path} must be non-empty`
      ).toBeGreaterThan(0);
    }

    for (const entry of viEntries) {
      expect(typeof entry.value, `vi.${entry.path} must be a string`).toBe(
        "string"
      );
      expect(
        (entry.value as string).trim().length,
        `vi.${entry.path} must be non-empty`
      ).toBeGreaterThan(0);
    }
  });

  it("uses only valid placeholders from en across vi dictionary entries", () => {
    const enMap = new Map(
      collectLeafEntries(en).map((e) => [e.path, e.value as string])
    );
    const viEntries = collectLeafEntries(vi);

    for (const entry of viEntries) {
      const enVal = enMap.get(entry.path) ?? "";
      const enPlaceholders = new Set(extractPlaceholders(enVal));
      const viPlaceholders = extractPlaceholders(entry.value as string);
      for (const ph of viPlaceholders) {
        expect(
          enPlaceholders.has(ph),
          `Unexpected placeholder ${ph} at vi.${entry.path}`
        ).toBe(true);
      }
    }
  });

  it("includes all verbatim user-approved Vietnamese strings", () => {
    const viValues = new Set(
      collectLeafEntries(vi).map((entry) => entry.value as string)
    );

    const approvedStrings = [
      "KIẾN TẠO TƯƠNG LAI CỦA BẠN",
      "Ngày hôm nay",
      "Lộ trình 5 năm",
      "Phân tích",
      "Lửa trại",
      "Viết một dòng trung thực: bạn đã thực sự làm gì?",
      "Ngày nghỉ chủ động",
    ];

    for (const expected of approvedStrings) {
      expect(
        viValues.has(expected),
        `Expected verbatim Vietnamese string "${expected}" in vi dictionary`
      ).toBe(true);
    }
  });

  it("returns the matching dictionary and interpolates templates cleanly", () => {
    expect(getDictionary("en")).toBe(en);
    expect(getDictionary("vi")).toBe(vi);
    expect(interpolate("Xin chào {name}, {count} phút", { name: "Duy", count: 45 })).toBe(
      "Xin chào Duy, 45 phút"
    );
  });
});

describe("QUEST_LIBRARY Vietnamese localization parity", () => {
  it("has 52/52 exact ID parity between QUEST_LIBRARY and QUESTS_VI", () => {
    expect(QUEST_LIBRARY).toHaveLength(52);

    const libraryIds = QUEST_LIBRARY.map((q) => q.id).sort();
    const viIds = Object.keys(QUESTS_VI).sort();

    expect(viIds).toEqual(libraryIds);
    expect(viIds).toHaveLength(52);
  });

  it("has non-empty localized copy and preserves {project}, {skill}, {setting} placeholders", () => {
    const trackedPlaceholders = ["{project}", "{skill}", "{setting}"];

    for (const template of QUEST_LIBRARY) {
      const localized = QUESTS_VI[template.id];
      expect(localized, `Missing QUESTS_VI entry for ${template.id}`).toBeDefined();

      expect(localized.title.trim().length, `${template.id}.title`).toBeGreaterThan(0);
      expect(
        localized.description.trim().length,
        `${template.id}.description`
      ).toBeGreaterThan(0);
      expect(
        localized.promptHint.trim().length,
        `${template.id}.promptHint`
      ).toBeGreaterThan(0);

      for (const field of ["title", "description", "promptHint"] as const) {
        for (const placeholder of trackedPlaceholders) {
          const inEn = template[field].includes(placeholder);
          const inVi = localized[field].includes(placeholder);
          expect(
            inVi,
            `Placeholder ${placeholder} parity mismatch on ${template.id}.${field}`
          ).toBe(inEn);
        }
      }

      expect(getLocalizedQuestTemplate(template, "vi")).toEqual(localized);
      expect(getLocalizedQuestTemplate(template, "en")).toEqual({
        title: template.title,
        description: template.description,
        promptHint: template.promptHint,
      });
    }
  });
});

describe("parseDurationMinutesFromTitle (Vietnamese & exclusions)", () => {
  it("parses Vietnamese minute and hour units accurately", () => {
    expect(parseDurationMinutesFromTitle("60p Tập trung xây dựng sản phẩm")).toEqual({
      minutes: 60,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("45 phút đọc sách")).toEqual({
      minutes: 45,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("1g 30p viết bài")).toEqual({
      minutes: 90,
      detected: true,
    });
    expect(parseDurationMinutesFromTitle("1.5 giờ luyện tập")).toEqual({
      minutes: 90,
      detected: true,
    });
  });

  it("excludes non-duration units like meters and grams", () => {
    expect(parseDurationMinutesFromTitle("chạy 400m").detected).toBe(false);
    expect(parseDurationMinutesFromTitle("800m").detected).toBe(false);
    expect(parseDurationMinutesFromTitle("200g ức gà").detected).toBe(false);
  });
});

describe("AI request schemas language defaults and validation", () => {
  const baseBoundaries = {
    physical: true,
    social: true,
    focus: true,
    intensity: "moderate" as const,
    exclusions: "",
  };

  it("defaults language to 'en' and accepts 'vi' on ForgeBuildRequestSchema", () => {
    const basePayload = {
      displayName: "Duy",
      vision5Yr: "Become a principal engineer shipping calm, reliable software systems.",
      currentBaseline: "Mid-level developer building side projects.",
      day1Oath: "Ship one focused block every single day.",
      comfortBoundaries: baseBoundaries,
    };

    const parsedDefault = ForgeBuildRequestSchema.parse(basePayload);
    expect(parsedDefault.language).toBe("en");

    const parsedVi = ForgeBuildRequestSchema.parse({ ...basePayload, language: "vi" });
    expect(parsedVi.language).toBe("vi");

    expect(() =>
      ForgeBuildRequestSchema.parse({ ...basePayload, language: "fr" })
    ).toThrow();
  });

  it("defaults language to 'en' and accepts 'vi' on CampfireVerdictRequestSchema", () => {
    const basePayload = {
      archetypeClass: "Software & Systems Builder",
      dayStatus: "disciplined" as const,
      winNote: "Completed all deep work sessions.",
      obstacleNote: "Afternoon fatigue.",
      disciplineRating: 5,
      completedCount: 3,
      missedCount: 0,
      streak: 7,
    };

    const parsedDefault = CampfireVerdictRequestSchema.parse(basePayload);
    expect(parsedDefault.language).toBe("en");

    const parsedVi = CampfireVerdictRequestSchema.parse({
      ...basePayload,
      language: "vi",
    });
    expect(parsedVi.language).toBe("vi");

    expect(() =>
      CampfireVerdictRequestSchema.parse({ ...basePayload, language: "jp" })
    ).toThrow();
  });

  it("defaults language to 'en' and accepts 'vi' on PunishmentRequestSchema", () => {
    const basePayload = {
      missedQuestTitles: ["60p Tập trung xây dựng sản phẩm"],
      missedSkillName: "Kỹ năng hệ thống",
      missedSkillId: "skill_systems_craft",
      vision5Yr: "Xây dựng sản phẩm phần mềm bền vững trong 5 năm tới.",
      comfortBoundaries: baseBoundaries,
    };

    const parsedDefault = PunishmentRequestSchema.parse(basePayload);
    expect(parsedDefault.language).toBe("en");

    const parsedVi = PunishmentRequestSchema.parse({
      ...basePayload,
      language: "vi",
    });
    expect(parsedVi.language).toBe("vi");

    expect(() =>
      PunishmentRequestSchema.parse({ ...basePayload, language: "de" })
    ).toThrow();
  });
});

describe("AI Vietnamese fallback generators", () => {
  const VIETNAMESE_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

  it("generateFallbackBuild(..., 'vi') returns valid Vietnamese ForgedBuild with parseable durations", () => {
    const build = generateFallbackBuild(
      "Trở thành kỹ sư phần mềm xây dựng hệ thống trí tuệ nhân tạo bền vững",
      "Đang học lập trình và xây dựng dự án cá nhân mỗi ngày",
      "vi"
    );

    const parsed = ForgedBuildSchema.parse(build);
    expect(VIETNAMESE_DIACRITIC_RE.test(parsed.archetypeClass)).toBe(true);
    expect(VIETNAMESE_DIACRITIC_RE.test(parsed.archetypeBio)).toBe(true);
    expect(parsed.dailyTemplates.length).toBeGreaterThanOrEqual(3);

    const parsedDurations = parsed.dailyTemplates
      .map((tpl) => parseDurationMinutesFromTitle(tpl.title))
      .filter((result) => result.detected)
      .map((result) => result.minutes);

    expect(parsedDurations.length).toBeGreaterThan(0);
    for (const mins of parsedDurations) {
      expect(mins).toBeGreaterThanOrEqual(10);
      expect(mins).toBeLessThanOrEqual(180);
    }
  });

  it("generateFallbackVerdict(..., 'vi') returns valid Vietnamese verdicts for all day statuses", () => {
    const statuses = ["disciplined", "partial", "missed", "inn_rest"] as const;

    for (const dayStatus of statuses) {
      const verdict = generateFallbackVerdict(
        {
          archetypeClass: "Kỹ Sư Phần Mềm & Hệ Thống",
          dayStatus,
          completedCount: dayStatus === "missed" ? 0 : 3,
          missedCount: dayStatus === "disciplined" || dayStatus === "inn_rest" ? 0 : 1,
          streak: dayStatus === "missed" ? 0 : 5,
        },
        "vi"
      );

      expect(verdict.trim().length).toBeGreaterThan(20);
      expect(VIETNAMESE_DIACRITIC_RE.test(verdict)).toBe(true);
    }
  });

  it("generateFallbackPunishment(..., 'vi') returns valid Vietnamese punishment with parseable durations", () => {
    const focusPunishment = generateFallbackPunishment(
      {
        missedQuestTitles: ["60p Tập trung xây dựng sản phẩm"],
        missedSkillName: "Kỹ năng hệ thống",
        comfortBoundaries: {
          physical: false,
          social: false,
          focus: true,
          intensity: "demanding",
          exclusions: "",
        },
      },
      "vi"
    );

    const parsedFocus = PunishmentResponseSchema.parse(focusPunishment);
    expect(VIETNAMESE_DIACRITIC_RE.test(parsedFocus.title)).toBe(true);
    expect(VIETNAMESE_DIACRITIC_RE.test(parsedFocus.description)).toBe(true);
    expect(parseDurationMinutesFromTitle(parsedFocus.title)).toEqual({
      minutes: 60,
      detected: true,
    });

    const physicalPunishment = generateFallbackPunishment(
      {
        missedQuestTitles: ["45p Tập thể lực"],
        missedSkillName: "Thể lực bền bỉ",
        comfortBoundaries: {
          physical: true,
          social: false,
          focus: false,
          intensity: "spartan",
          exclusions: "",
        },
      },
      "vi"
    );

    const parsedPhysical = PunishmentResponseSchema.parse(physicalPunishment);
    expect(VIETNAMESE_DIACRITIC_RE.test(parsedPhysical.title)).toBe(true);
    expect(parseDurationMinutesFromTitle(parsedPhysical.title)).toEqual({
      minutes: 35,
      detected: true,
    });
  });
});

describe("Dynamic state translation overlay & schemas", () => {
  const VIETNAMESE_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

  it("detectStateLanguage accurately distinguishes EN vs VI character states", () => {
    const enState = buildSampleVeteranCharacter("en");
    const viState = buildSampleVeteranCharacter("vi");

    expect(detectStateLanguage(enState)).toBe("en");
    expect(detectStateLanguage(viState)).toBe("vi");
  });

  it("applyStateTranslationOverlay translates sample veteran state into VI without mutating raw state, IDs, XP, or estimatedMinutes", () => {
    const rawState = buildSampleVeteranCharacter("en");
    const libraryTemplate = QUEST_LIBRARY.find((q) => q.id === "lib_crf_01");
    expect(libraryTemplate).toBeDefined();

    // Inject a QUEST_LIBRARY daily quest so we verify deterministic 52-template overlay + estimatedMinutes preservation
    const libQuestId = "q_test_lib_crf_01";
    rawState.quests.push({
      id: libQuestId,
      templateId: "lib_crf_01",
      title: libraryTemplate!.title,
      description: libraryTemplate!.description,
      skillId: rawState.skills[0].id,
      type: "daily",
      status: "pending",
      xpReward: 45,
      difficulty: "medium",
      estimatedMinutes: 45,
      dueDate: rawState.currentDayKey,
      servesGoal: "Chapter 1: Ship Your First Live Project",
      chapterIndex: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const rawSnapshot = structuredClone(rawState);
    const overlaid = applyStateTranslationOverlay(rawState, "vi");

    // Raw state must remain completely untouched
    expect(rawState).toEqual(rawSnapshot);
    expect(overlaid).not.toBe(rawState);

    // Core archetype, skills, chapters, boss/weekly milestones, and library quest are translated to VI
    expect(VIETNAMESE_DIACRITIC_RE.test(overlaid.archetypeClass)).toBe(true);
    expect(VIETNAMESE_DIACRITIC_RE.test(overlaid.archetypeBio)).toBe(true);
    expect(overlaid.skills.map((s) => s.id)).toEqual(rawState.skills.map((s) => s.id));
    expect(overlaid.skills.map((s) => s.currentXp)).toEqual(
      rawState.skills.map((s) => s.currentXp)
    );
    expect(overlaid.skills.every((s) => VIETNAMESE_DIACRITIC_RE.test(s.name))).toBe(true);

    expect(overlaid.chapters.map((c) => c.index)).toEqual(
      rawState.chapters.map((c) => c.index)
    );
    expect(overlaid.chapters.every((c) => VIETNAMESE_DIACRITIC_RE.test(c.title))).toBe(true);
    expect(overlaid.chapters.every((c) => VIETNAMESE_DIACRITIC_RE.test(c.bossTitle))).toBe(
      true
    );

    const bossQuest = overlaid.quests.find((q) => q.type === "boss");
    const weeklyQuest = overlaid.quests.find((q) => q.type === "weekly");
    const libQuest = overlaid.quests.find((q) => q.id === libQuestId);

    expect(bossQuest && VIETNAMESE_DIACRITIC_RE.test(bossQuest.title)).toBe(true);
    expect(weeklyQuest && VIETNAMESE_DIACRITIC_RE.test(weeklyQuest.title)).toBe(true);
    expect(libQuest).toBeDefined();
    expect(VIETNAMESE_DIACRITIC_RE.test(libQuest!.title)).toBe(true);
    expect(libQuest!.estimatedMinutes).toBe(45);
    expect(libQuest!.xpReward).toBe(45);
    expect(libQuest!.servesGoal?.startsWith("Chương 1:")).toBe(true);

    // Fingerprint is deterministic
    expect(getStateTranslationFingerprint(rawState)).toBe(
      getStateTranslationFingerprint(rawSnapshot)
    );
  });

  it("merges AI overlays cleanly on top of local overlay without altering IDs or numeric fields", () => {
    const rawState = buildSampleVeteranCharacter("en");
    const customQuestId = "q_custom_side_ai";
    rawState.quests.push({
      id: customQuestId,
      title: "30m Review architecture notes",
      description: "Audit API boundaries and write down key trade-offs.",
      skillId: rawState.skills[0].id,
      type: "side",
      status: "pending",
      xpReward: 35,
      difficulty: "easy",
      estimatedMinutes: 30,
      dueDate: rawState.currentDayKey,
      chapterIndex: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const aiOverlay: TranslatedStateOverlay = {
      archetypeClass: "Kỹ Sư Hệ Thống Tùy Chỉnh",
      archetypeTitle: "Hành Trình Chương 1",
      archetypeBio: "Tiểu sử được dịch bởi AI.",
      skills: [
        {
          id: rawState.skills[0].id,
          name: "Nghệ Nhân Hệ Thống AI",
          description: "Mô tả kỹ năng được dịch bởi AI.",
        },
      ],
      chapters: [
        {
          index: 1,
          title: "Nền Tảng Xây Dựng AI",
          subtitle: "Năm 1 • Chương 1 (90 Ngày)",
          theme: "Đều đặn mỗi ngày",
          milestoneSummary: "Ra mắt sản phẩm đầu tiên.",
          bossTitle: "Ra Mắt Dự Án Thực Tế",
          bossDescription: "Triển khai dự án công khai có người dùng thật.",
        },
      ],
      quests: [
        {
          id: customQuestId,
          title: "30p Ôn tập ghi chú kiến trúc",
          description: "Rà soát ranh giới API và ghi lại các đánh đổi chính.",
        },
      ],
    };

    const merged = applyStateTranslationOverlay(rawState, "vi", aiOverlay);
    expect(merged.archetypeClass).toBe("Kỹ Sư Hệ Thống Tùy Chỉnh");
    expect(merged.skills[0].name).toBe("Nghệ Nhân Hệ Thống AI");
    expect(merged.skills[0].id).toBe(rawState.skills[0].id);
    expect(merged.skills[0].currentXp).toBe(rawState.skills[0].currentXp);

    const customQuest = merged.quests.find((q) => q.id === customQuestId);
    expect(customQuest?.title).toBe("30p Ôn tập ghi chú kiến trúc");
    expect(customQuest?.estimatedMinutes).toBe(30);
    expect(customQuest?.xpReward).toBe(35);
  });

  it("TranslateStateRequestSchema and TranslatedStateOverlaySchema validate payloads and reject invalid languages", () => {
    const validRequest = {
      archetypeClass: "Software & Systems Builder",
      archetypeTitle: "Chapter 1 Journey",
      archetypeBio: "Building reliable software systems.",
      skills: [
        {
          id: "skill_systems_craft",
          name: "Systems Craft",
          description: "Shipping working software.",
        },
      ],
      chapters: [
        {
          index: 1,
          title: "Core Building Habits",
          subtitle: "Year 1 • Chapter 1 (90 Days)",
          theme: "Daily shipping",
          milestoneSummary: "Ship 1 deployed product.",
          bossTitle: "Ship Your First Live Project",
          bossDescription: "Deploy a live project with real users.",
        },
      ],
      quests: [
        {
          id: "q_1",
          title: "60m Deep Build",
          description: "Ship one clean feature.",
          servesGoal: "Chapter 1: Ship Your First Live Project",
        },
      ],
    };

    const parsedDefault = TranslateStateRequestSchema.parse(validRequest);
    expect(parsedDefault.targetLanguage).toBe("en");

    const parsedVi = TranslateStateRequestSchema.parse({
      ...validRequest,
      targetLanguage: "vi",
    });
    expect(parsedVi.targetLanguage).toBe("vi");

    expect(() =>
      TranslateStateRequestSchema.parse({
        ...validRequest,
        targetLanguage: "es",
      })
    ).toThrow();

    const parsedOverlay = TranslatedStateOverlaySchema.parse({
      archetypeClass: "Kỹ Sư Phần Mềm & Hệ Thống",
      archetypeTitle: "Hành Trình Chương 1",
      archetypeBio: "Xây dựng hệ thống phần mềm bền vững.",
      skills: [
        {
          id: "skill_systems_craft",
          name: "Kỹ Năng Hệ Thống",
          description: "Lập trình và triển khai phần mềm.",
        },
      ],
      chapters: [
        {
          index: 1,
          title: "Thói Quen Xây Dựng Cốt Lõi",
          subtitle: "Năm 1 • Chương 1 (90 Ngày)",
          theme: "Triển khai đều đặn",
          milestoneSummary: "Ra mắt 1 sản phẩm hoàn chỉnh.",
          bossTitle: "Ra Mắt Dự Án Thực Tế Đầu Tiên",
          bossDescription: "Triển khai một dự án công khai cho người dùng thật.",
        },
      ],
      quests: [
        {
          id: "q_1",
          title: "60p Tập trung xây dựng",
          description: "Hoàn thành một tính năng gọn gàng.",
          servesGoal: "Chương 1: Ra Mắt Dự Án Thực Tế Đầu Tiên",
        },
      ],
    });

    expect(parsedOverlay.quests[0].id).toBe("q_1");
    expect(parsedOverlay.chapters[0].index).toBe(1);
  });
});
