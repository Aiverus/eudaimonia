import type {
  BigFiveTrait,
  CharacterState,
  LearningStyle,
  MiniIpipScores,
  PressureRechargeStyle,
  PsychProfile,
  StalledProjectStyle,
  ViaStrengthKey,
  WorkingStyleProfile,
} from "./types";
import { analyzeHabitPatterns } from "./patterns";
import type { Language } from "@/lib/i18n";

const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// ============================================================================
// 1. Working Style Quick Scenarios (Free Onboarding Calibration)
// ============================================================================

export type WorkingStyleScenarioKey =
  | "stalledProject"
  | "learningStyle"
  | "pressureRecharge";

export interface WorkingStyleScenarioOption<T extends string = string> {
  value: T;
  labelEn: string;
  labelVi: string;
  detailEn: string;
  detailVi: string;
}

export interface WorkingStyleScenario<
  K extends WorkingStyleScenarioKey = WorkingStyleScenarioKey,
  V extends string = string,
> {
  key: K;
  promptEn: string;
  promptVi: string;
  options: [
    WorkingStyleScenarioOption<V>,
    WorkingStyleScenarioOption<V>,
    WorkingStyleScenarioOption<V>,
  ];
}

export interface WorkingStyleAnswers {
  stalledProject: StalledProjectStyle;
  learningStyle: LearningStyle;
  pressureRecharge: PressureRechargeStyle;
}

export const WORKING_STYLE_SCENARIOS: [
  WorkingStyleScenario<"stalledProject", StalledProjectStyle>,
  WorkingStyleScenario<"learningStyle", LearningStyle>,
  WorkingStyleScenario<"pressureRecharge", PressureRechargeStyle>,
] = [
  {
    key: "stalledProject",
    promptEn: "When a key project stalls, what gets you moving fastest?",
    promptVi: "Khi một dự án quan trọng bị chững lại, cách nào giúp bạn bứt tốc nhanh nhất?",
    options: [
      {
        value: "prototype_fast",
        labelEn: "Ship a rough prototype",
        labelVi: "Làm nhanh một bản nháp chạy được",
        detailEn: "Build a scrappy v0 in 20 minutes to expose what actually works.",
        detailVi: "Tạo nhanh bản v0 trong 20 phút để kiểm chứng thực tế.",
      },
      {
        value: "break_into_steps",
        labelEn: "Break into crisp steps",
        labelVi: "Chia nhỏ thành các bước rõ ràng",
        detailEn: "Map the bottleneck into a clear checklist and clear step #1.",
        detailVi: "Tách nút thắt thành danh sách cụ thể và hoàn thành bước #1.",
      },
      {
        value: "talk_it_out",
        labelEn: "Talk it out with someone",
        labelVi: "Trao đổi trực tiếp với người khác",
        detailEn: "Bounce the problem off a peer or mentor to unlock a fresh angle.",
        detailVi: "Thảo luận với bạn bè hoặc mentor để mở ra góc nhìn mới.",
      },
    ],
  },
  {
    key: "learningStyle",
    promptEn: "How do you pick up a difficult new skill fastest?",
    promptVi: "Bạn tiếp thu một kỹ năng khó nhanh nhất theo cách nào?",
    options: [
      {
        value: "build_and_break",
        labelEn: "Build and break things",
        labelVi: "Vừa làm vừa thử và sửa lỗi",
        detailEn: "Jump into real reps immediately and learn from live mistakes.",
        detailVi: "Bắt tay vào thực hành ngay và rút kinh nghiệm từ lỗi sai thực tế.",
      },
      {
        value: "structured_study",
        labelEn: "Structured deep study",
        labelVi: "Học sâu theo lộ trình bài bản",
        detailEn: "Master the mental model, principles, and drills in sequence.",
        detailVi: "Nắm vững nguyên lý, mô hình tư duy và luyện tập theo trình tự.",
      },
      {
        value: "teach_or_discuss",
        labelEn: "Teach or debate it",
        labelVi: "Giảng lại hoặc thảo luận",
        detailEn: "Explain concepts aloud, compare notes, and test ideas with peers.",
        detailVi: "Diễn đạt lại thành lời, so sánh ghi chú và phản biện cùng người khác.",
      },
    ],
  },
  {
    key: "pressureRecharge",
    promptEn: "After a high-pressure stretch, how do you recharge best?",
    promptVi: "Sau giai đoạn áp lực cao, cách nào giúp bạn nạp lại năng lượng tốt nhất?",
    options: [
      {
        value: "solo_quiet",
        labelEn: "Solo quiet decompression",
        labelVi: "Không gian yên tĩnh một mình",
        detailEn: "Unplug from people and notifications to restore mental clarity.",
        detailVi: "Tạm tách khỏi đám đông và thông báo để đầu óc lắng lại.",
      },
      {
        value: "physical_reset",
        labelEn: "Physical reset & movement",
        labelVi: "Vận động để xả áp lực",
        detailEn: "Train, run, or walk outdoors to clear tension from your body.",
        detailVi: "Tập luyện, chạy bộ hoặc đi bộ ngoài trời để giải tỏa căng thẳng.",
      },
      {
        value: "social_momentum",
        labelEn: "Social momentum",
        labelVi: "Năng lượng từ kết nối xã hội",
        detailEn: "Grab a meal, laugh, or co-work with energized people you trust.",
        detailVi: "Gặp gỡ, trò chuyện hoặc làm việc cùng những người tích cực.",
      },
    ],
  },
];

const STALLED_SUMMARY_EN: Record<StalledProjectStyle, string> = {
  prototype_fast: "breaks stalls by shipping fast rough prototypes",
  break_into_steps: "breaks stalls by structuring work into concrete steps",
  talk_it_out: "breaks stalls by thinking aloud with peers or mentors",
};

const LEARNING_SUMMARY_EN: Record<LearningStyle, string> = {
  build_and_break: "learns fastest through hands-on experimentation",
  structured_study: "learns fastest through structured, principle-first study",
  teach_or_discuss: "learns fastest by teaching and discussing ideas",
};

const RECHARGE_SUMMARY_EN: Record<PressureRechargeStyle, string> = {
  solo_quiet: "recharges through quiet solo decompression",
  physical_reset: "recharges through physical movement and training",
  social_momentum: "recharges through energizing social connection",
};

const STALLED_SUMMARY_VI: Record<StalledProjectStyle, string> = {
  prototype_fast: "gỡ bế tắc bằng cách làm nhanh bản nháp thử nghiệm",
  break_into_steps: "gỡ bế tắc bằng cách chia nhỏ thành từng bước cụ thể",
  talk_it_out: "gỡ bế tắc bằng cách trao đổi trực tiếp để mở góc nhìn",
};

const LEARNING_SUMMARY_VI: Record<LearningStyle, string> = {
  build_and_break: "học nhanh nhất qua thực hành và thử-sai trực tiếp",
  structured_study: "học nhanh nhất qua lộ trình nguyên lý bài bản",
  teach_or_discuss: "học nhanh nhất khi giảng lại và thảo luận",
};

const RECHARGE_SUMMARY_VI: Record<PressureRechargeStyle, string> = {
  solo_quiet: "hồi phục năng lượng tốt nhất trong không gian yên tĩnh một mình",
  physical_reset: "hồi phục năng lượng tốt nhất qua vận động thể chất",
  social_momentum: "hồi phục năng lượng tốt nhất qua kết nối xã hội tích cực",
};

export function buildWorkingStyleProfile(
  answers: WorkingStyleAnswers,
  lang: Language = "en",
  nowIso: string = new Date().toISOString()
): WorkingStyleProfile {
  const summary =
    lang === "vi"
      ? `Phong cách vận hành: ${STALLED_SUMMARY_VI[answers.stalledProject]}, ${LEARNING_SUMMARY_VI[answers.learningStyle]}, và ${RECHARGE_SUMMARY_VI[answers.pressureRecharge]}.`
      : `Operating style: ${STALLED_SUMMARY_EN[answers.stalledProject]}, ${LEARNING_SUMMARY_EN[answers.learningStyle]}, and ${RECHARGE_SUMMARY_EN[answers.pressureRecharge]}.`;

  return {
    stalledProject: answers.stalledProject,
    learningStyle: answers.learningStyle,
    pressureRecharge: answers.pressureRecharge,
    summary,
    updatedAt: nowIso,
  };
}

// ============================================================================
// 2. Official 24 VIA Character Strengths Reference (Names & Virtues Only)
// ============================================================================

export interface ViaStrengthMeta {
  key: ViaStrengthKey;
  labelEn: string;
  labelVi: string;
  virtueEn: string;
  virtueVi: string;
}

export const VIA_STRENGTHS: ViaStrengthMeta[] = [
  // Wisdom
  {
    key: "creativity",
    labelEn: "Creativity",
    labelVi: "Sáng tạo",
    virtueEn: "Wisdom",
    virtueVi: "Trí tuệ",
  },
  {
    key: "curiosity",
    labelEn: "Curiosity",
    labelVi: "Tò mò",
    virtueEn: "Wisdom",
    virtueVi: "Trí tuệ",
  },
  {
    key: "judgment",
    labelEn: "Judgment",
    labelVi: "Phán đoán khách quan",
    virtueEn: "Wisdom",
    virtueVi: "Trí tuệ",
  },
  {
    key: "love_of_learning",
    labelEn: "Love of Learning",
    labelVi: "Ham học hỏi",
    virtueEn: "Wisdom",
    virtueVi: "Trí tuệ",
  },
  {
    key: "perspective",
    labelEn: "Perspective",
    labelVi: "Tầm nhìn sâu rộng",
    virtueEn: "Wisdom",
    virtueVi: "Trí tuệ",
  },
  // Courage
  {
    key: "bravery",
    labelEn: "Bravery",
    labelVi: "Dũng cảm",
    virtueEn: "Courage",
    virtueVi: "Can đảm",
  },
  {
    key: "perseverance",
    labelEn: "Perseverance",
    labelVi: "Kiên trì",
    virtueEn: "Courage",
    virtueVi: "Can đảm",
  },
  {
    key: "honesty",
    labelEn: "Honesty",
    labelVi: "Trung thực",
    virtueEn: "Courage",
    virtueVi: "Can đảm",
  },
  {
    key: "zest",
    labelEn: "Zest",
    labelVi: "Nhiệt huyết",
    virtueEn: "Courage",
    virtueVi: "Can đảm",
  },
  // Humanity
  {
    key: "love",
    labelEn: "Love",
    labelVi: "Yêu thương",
    virtueEn: "Humanity",
    virtueVi: "Nhân văn",
  },
  {
    key: "kindness",
    labelEn: "Kindness",
    labelVi: "Tử tế",
    virtueEn: "Humanity",
    virtueVi: "Nhân văn",
  },
  {
    key: "social_intelligence",
    labelEn: "Social Intelligence",
    labelVi: "Trí tuệ xã hội",
    virtueEn: "Humanity",
    virtueVi: "Nhân văn",
  },
  // Justice
  {
    key: "teamwork",
    labelEn: "Teamwork",
    labelVi: "Tinh thần đồng đội",
    virtueEn: "Justice",
    virtueVi: "Công bằng",
  },
  {
    key: "fairness",
    labelEn: "Fairness",
    labelVi: "Công bằng",
    virtueEn: "Justice",
    virtueVi: "Công bằng",
  },
  {
    key: "leadership",
    labelEn: "Leadership",
    labelVi: "Lãnh đạo",
    virtueEn: "Justice",
    virtueVi: "Công bằng",
  },
  // Temperance
  {
    key: "forgiveness",
    labelEn: "Forgiveness",
    labelVi: "Bao dung",
    virtueEn: "Temperance",
    virtueVi: "Điều độ",
  },
  {
    key: "humility",
    labelEn: "Humility",
    labelVi: "Khiêm tốn",
    virtueEn: "Temperance",
    virtueVi: "Điều độ",
  },
  {
    key: "prudence",
    labelEn: "Prudence",
    labelVi: "Thận trọng",
    virtueEn: "Temperance",
    virtueVi: "Điều độ",
  },
  {
    key: "self_regulation",
    labelEn: "Self-Regulation",
    labelVi: "Tự chủ",
    virtueEn: "Temperance",
    virtueVi: "Điều độ",
  },
  // Transcendence
  {
    key: "appreciation_of_beauty",
    labelEn: "Appreciation of Beauty & Excellence",
    labelVi: "Cảm thụ cái đẹp & sự xuất sắc",
    virtueEn: "Transcendence",
    virtueVi: "Siêu việt",
  },
  {
    key: "gratitude",
    labelEn: "Gratitude",
    labelVi: "Biết ơn",
    virtueEn: "Transcendence",
    virtueVi: "Siêu việt",
  },
  {
    key: "hope",
    labelEn: "Hope",
    labelVi: "Hy vọng",
    virtueEn: "Transcendence",
    virtueVi: "Siêu việt",
  },
  {
    key: "humor",
    labelEn: "Humor",
    labelVi: "Hài hước",
    virtueEn: "Transcendence",
    virtueVi: "Siêu việt",
  },
  {
    key: "spirituality",
    labelEn: "Spirituality",
    labelVi: "Sống có ý nghĩa & tâm linh",
    virtueEn: "Transcendence",
    virtueVi: "Siêu việt",
  },
];

const VIA_STRENGTH_MAP = new Map<ViaStrengthKey, ViaStrengthMeta>(
  VIA_STRENGTHS.map((s) => [s.key, s])
);

// ============================================================================
// 3. Public-Domain 20-Item Mini-IPIP (Donnellan et al., 2006)
// ============================================================================

export interface MiniIpipItem {
  id: number;
  trait: BigFiveTrait;
  reverse: boolean;
  textEn: string;
  textVi: string;
}

export const MINI_IPIP_ITEMS: MiniIpipItem[] = [
  {
    id: 1,
    trait: "extraversion",
    reverse: false,
    textEn: "Am the life of the party.",
    textVi: "Tôi thường là tâm điểm khuấy động không khí trong các buổi tụ họp.",
  },
  {
    id: 2,
    trait: "agreeableness",
    reverse: false,
    textEn: "Sympathize with others' feelings.",
    textVi: "Tôi dễ đồng cảm với cảm xúc của người khác.",
  },
  {
    id: 3,
    trait: "conscientiousness",
    reverse: false,
    textEn: "Get chores done right away.",
    textVi: "Tôi thường hoàn thành việc cần làm ngay lập tức.",
  },
  {
    id: 4,
    trait: "emotionalStability",
    reverse: true,
    textEn: "Have frequent mood swings.",
    textVi: "Tâm trạng của tôi thường xuyên thay đổi thất thường.",
  },
  {
    id: 5,
    trait: "intellect",
    reverse: false,
    textEn: "Have a vivid imagination.",
    textVi: "Tôi có trí tưởng tượng phong phú.",
  },
  {
    id: 6,
    trait: "extraversion",
    reverse: true,
    textEn: "Don't talk a lot.",
    textVi: "Tôi không nói nhiều.",
  },
  {
    id: 7,
    trait: "agreeableness",
    reverse: true,
    textEn: "Am not interested in other people's problems.",
    textVi: "Tôi không quan tâm lắm đến vấn đề của người khác.",
  },
  {
    id: 8,
    trait: "conscientiousness",
    reverse: true,
    textEn: "Often forget to put things back in their proper place.",
    textVi: "Tôi thường quên đặt đồ đạc lại đúng chỗ.",
  },
  {
    id: 9,
    trait: "emotionalStability",
    reverse: false,
    textEn: "Am relaxed most of the time.",
    textVi: "Phần lớn thời gian tôi cảm thấy thư thái, bình tĩnh.",
  },
  {
    id: 10,
    trait: "intellect",
    reverse: true,
    textEn: "Am not interested in abstract ideas.",
    textVi: "Tôi không hứng thú với các ý tưởng trừu tượng.",
  },
  {
    id: 11,
    trait: "extraversion",
    reverse: false,
    textEn: "Talk to a lot of different people at parties.",
    textVi: "Tôi trò chuyện với nhiều người khác nhau trong các buổi gặp mặt.",
  },
  {
    id: 12,
    trait: "agreeableness",
    reverse: false,
    textEn: "Feel others' emotions.",
    textVi: "Tôi cảm nhận rõ cảm xúc của những người xung quanh.",
  },
  {
    id: 13,
    trait: "conscientiousness",
    reverse: false,
    textEn: "Like order.",
    textVi: "Tôi thích sự ngăn nắp và trật tự.",
  },
  {
    id: 14,
    trait: "emotionalStability",
    reverse: true,
    textEn: "Get upset easily.",
    textVi: "Tôi dễ cảm thấy khó chịu hoặc bức bối.",
  },
  {
    id: 15,
    trait: "intellect",
    reverse: true,
    textEn: "Have difficulty understanding abstract ideas.",
    textVi: "Tôi thấy khó tiếp thu các khái niệm trừu tượng.",
  },
  {
    id: 16,
    trait: "extraversion",
    reverse: true,
    textEn: "Keep in the background.",
    textVi: "Tôi thường giữ mình ở phía sau, ít nổi bật.",
  },
  {
    id: 17,
    trait: "agreeableness",
    reverse: true,
    textEn: "Am not really interested in others.",
    textVi: "Tôi không thực sự quan tâm đến người khác.",
  },
  {
    id: 18,
    trait: "conscientiousness",
    reverse: true,
    textEn: "Make a mess of things.",
    textVi: "Tôi hay làm mọi thứ trở nên bừa bộn, thiếu tổ chức.",
  },
  {
    id: 19,
    trait: "emotionalStability",
    reverse: false,
    textEn: "Seldom feel blue.",
    textVi: "Tôi hiếm khi cảm thấy buồn bã, chán nản.",
  },
  {
    id: 20,
    trait: "intellect",
    reverse: true,
    textEn: "Do not have a good imagination.",
    textVi: "Tôi không có trí tưởng tượng tốt.",
  },
];

const BIG_FIVE_TRAITS: BigFiveTrait[] = [
  "extraversion",
  "agreeableness",
  "conscientiousness",
  "emotionalStability",
  "intellect",
];

function clampLikert(value: number): number {
  if (!Number.isFinite(value)) return 3;
  return Math.min(5, Math.max(1, Math.round(value)));
}

export function scoreMiniIpip(
  responses: Record<number, number>,
  completedAt: string = new Date().toISOString()
): MiniIpipScores {
  const sanitizedResponses: Record<number, number> = {};
  const sums: Record<BigFiveTrait, number> = {
    extraversion: 0,
    agreeableness: 0,
    conscientiousness: 0,
    emotionalStability: 0,
    intellect: 0,
  };
  const counts: Record<BigFiveTrait, number> = {
    extraversion: 0,
    agreeableness: 0,
    conscientiousness: 0,
    emotionalStability: 0,
    intellect: 0,
  };

  for (const item of MINI_IPIP_ITEMS) {
    const raw = responses[item.id];
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const clamped = clampLikert(raw);
    sanitizedResponses[item.id] = clamped;
    const scored = item.reverse ? 6 - clamped : clamped;
    sums[item.trait] += scored;
    counts[item.trait] += 1;
  }

  const means = {} as Record<BigFiveTrait, number>;
  const normalized = {} as Record<BigFiveTrait, number>;

  for (const trait of BIG_FIVE_TRAITS) {
    const mean = counts[trait] > 0 ? sums[trait] / counts[trait] : 3;
    means[trait] = Number(mean.toFixed(2));
    normalized[trait] = Math.round(((mean - 1) / 4) * 100);
  }

  return {
    means,
    normalized,
    responses: sanitizedResponses,
    completedAt,
  };
}

// ============================================================================
// 4. Psychological Profile Synthesis (~80% Core Strengths / ~20% Growth Edge)
// ============================================================================

const TRAIT_LEVERAGE_EN: Record<BigFiveTrait, string> = {
  extraversion:
    "High Extraversion: build momentum through live feedback, accountability partners, and visible milestones.",
  agreeableness:
    "High Agreeableness: leverage trust-building, collaborative mentorship, and empathetic communication.",
  conscientiousness:
    "High Conscientiousness: anchor your week around repeatable checklists, clear metrics, and streak discipline.",
  emotionalStability:
    "High Emotional Stability: stay calm under tight deadlines and tackle high-stakes challenges head-on.",
  intellect:
    "High Intellect & Imagination: turn original synthesis, deep inquiry, and creative problem-solving into daily output.",
};

const TRAIT_LEVERAGE_VI: Record<BigFiveTrait, string> = {
  extraversion:
    "Hướng ngoại cao: tạo đà bằng phản hồi trực tiếp, bạn đồng hành và các cột mốc công khai.",
  agreeableness:
    "Dễ mến & hợp tác cao: tận dụng khả năng xây dựng niềm tin, lắng nghe và kết nối đồng đội.",
  conscientiousness:
    "Tận tâm cao: giữ nhịp bằng checklist rõ ràng, chỉ số đo lường và kỷ luật chuỗi ngày.",
  emotionalStability:
    "Ổn định cảm xúc cao: giữ cái đầu lạnh trước áp lực và chủ động xử lý các thử thách khó.",
  intellect:
    "Tư duy & trí tưởng tượng cao: chuyển hóa khả năng phân tích sâu và sáng tạo thành sản phẩm cụ thể mỗi ngày.",
};

function synthesizeGrowthEdge(
  viaTop5: ViaStrengthKey[],
  miniIpip: MiniIpipScores | undefined,
  lang: Language
): string {
  if (miniIpip) {
    const n = miniIpip.normalized;
    if (n.conscientiousness < 50) {
      return lang === "vi"
        ? "Điểm rèn luyện đối trọng (20%): Khóa cứng một khung giờ 25–45 phút không thể thương lượng mỗi ngày trước khi chuyển việc, để ý tưởng biến thành kết quả thực."
        : "Deliberate growth edge (20%): Lock one daily non-negotiable 25–45m execution block before context-switching so ideas turn into finished output.";
    }
    if (n.agreeableness >= 65 || n.intellect >= 65) {
      return lang === "vi"
        ? "Điểm rèn luyện đối trọng (20%): Ra quyết định dứt khoát và xuất bản bản v1 nhanh hơn thay vì hỏi thêm quá nhiều ý kiến hay nghiên cứu kéo dài."
        : "Deliberate growth edge (20%): Make fast, decisive calls and ship v1 without over-consulting others or over-researching every angle.";
    }
    if (n.emotionalStability < 50) {
      return lang === "vi"
        ? "Điểm rèn luyện đối trọng (20%): Dùng nghi thức hạ nhiệt 5 phút và chọn đúng một bước kiểm soát được khi áp lực tăng cao."
        : "Deliberate growth edge (20%): Use a 5-minute stress reset and isolate one controllable next step whenever pressure spikes.";
    }
    if (n.extraversion < 45) {
      return lang === "vi"
        ? "Điểm rèn luyện đối trọng (20%): Chủ động chia sẻ tiến độ hoặc đặt một câu hỏi trực tiếp với người ngoài vùng quen thuộc ít nhất mỗi tuần một lần."
        : "Deliberate growth edge (20%): Share one visible progress update or make one direct outreach ask each week outside your quiet bubble.";
    }
    if (n.conscientiousness >= 75 && n.intellect < 50) {
      return lang === "vi"
        ? "Điểm rèn luyện đối trọng (20%): Dành một phiên thử nghiệm mở mỗi tuần để phá vỡ lối mòn và kiểm thử hướng tiếp cận mới."
        : "Deliberate growth edge (20%): Schedule one open-ended experiment each week to prevent rigid tunnel vision.";
    }
  }

  const virtues = viaTop5
    .map((key) => VIA_STRENGTH_MAP.get(key)?.virtueEn)
    .filter((v): v is string => Boolean(v));
  const wisdomCount = virtues.filter((v) => v === "Wisdom").length;
  const humanityCount = virtues.filter((v) => v === "Humanity").length;

  if (wisdomCount >= 2) {
    return lang === "vi"
      ? "Điểm rèn luyện đối trọng (20%): Ưu tiên xuất bản bản thử nghiệm thực tế thay vì chỉ nghiên cứu và tối ưu mãi trên lý thuyết."
      : "Deliberate growth edge (20%): Bias toward shipping imperfect real-world reps instead of staying in research and planning mode.";
  }
  if (humanityCount >= 2) {
    return lang === "vi"
      ? "Điểm rèn luyện đối trọng (20%): Rèn cách đặt ranh giới rõ ràng và đưa ra đề nghị trực tiếp mà không quá ngại làm phật lòng người khác."
      : "Deliberate growth edge (20%): Practice setting clear boundaries and making direct asks without over-accommodating others.";
  }

  return lang === "vi"
    ? "Điểm rèn luyện đối trọng (20%): Mỗi ngày dành một nhiệm vụ ngắn cho kỹ năng còn né tránh để cân bằng với các điểm mạnh cốt lõi."
    : "Deliberate growth edge (20%): Dedicate one short daily rep to an avoided skill so your core strengths aren't bottlenecked by a blind spot.";
}

export function buildPsychProfile(input: {
  viaTop5: ViaStrengthKey[];
  miniIpip?: MiniIpipScores;
  lang?: Language;
  nowIso?: string;
}): PsychProfile {
  const lang: Language = input.lang ?? "en";
  const nowIso = input.nowIso ?? new Date().toISOString();

  const dedupedVia: ViaStrengthKey[] = [];
  for (const key of input.viaTop5) {
    if (VIA_STRENGTH_MAP.has(key) && !dedupedVia.includes(key)) {
      dedupedVia.push(key);
    }
    if (dedupedVia.length >= 5) break;
  }

  const coreStrengthsSummary: string[] = [];

  if (dedupedVia.length > 0) {
    const labels = dedupedVia
      .map((key) => {
        const meta = VIA_STRENGTH_MAP.get(key);
        return meta ? (lang === "vi" ? meta.labelVi : meta.labelEn) : key;
      })
      .join(", ");

    coreStrengthsSummary.push(
      lang === "vi"
        ? `Trục sức mạnh VIA cốt lõi (80%): ${labels} — thiết kế nhiệm vụ hằng ngày xoay quanh các điểm mạnh tự nhiên này.`
        : `Core VIA leverage (80%): ${labels} — design most daily quests to channel these natural strengths.`
    );
  }

  if (input.miniIpip) {
    const rankedTraits = [...BIG_FIVE_TRAITS]
      .map((trait) => ({ trait, score: input.miniIpip!.normalized[trait] }))
      .sort((a, b) => b.score - a.score);

    const topTraits = rankedTraits.filter((t) => t.score >= 65).slice(0, 2);
    const chosen = topTraits.length > 0 ? topTraits : rankedTraits.slice(0, 1);

    for (const item of chosen) {
      coreStrengthsSummary.push(
        lang === "vi"
          ? TRAIT_LEVERAGE_VI[item.trait]
          : TRAIT_LEVERAGE_EN[item.trait]
      );
    }
  }

  if (coreStrengthsSummary.length === 0) {
    coreStrengthsSummary.push(
      lang === "vi"
        ? "Tập trung 80% thời lượng vào các nhiệm vụ thực thi phù hợp với thế mạnh tự nhiên của bạn."
        : "Focus 80% of your daily effort on execution quests aligned with your natural strengths."
    );
  }

  const growthEdgeSummary = synthesizeGrowthEdge(
    dedupedVia,
    input.miniIpip,
    lang
  );

  return {
    viaTop5: dedupedVia,
    ...(input.miniIpip ? { miniIpip: input.miniIpip } : {}),
    coreStrengthsSummary,
    growthEdgeSummary,
    updatedAt: nowIso,
  };
}

// ============================================================================
// 5. Logged-Days Counter & Contextual Upgrade Insight (Day 5+ Trigger)
// ============================================================================

/**
 * Counts unique local YYYY-MM-DD date strings across `state.dailyLogs`
 * and completed `state.quests` (`dueDate`). Never uses raw UTC timestamps.
 */
export function getLoggedDaysCount(state: CharacterState): number {
  const uniqueDays = new Set<string>();

  for (const log of state.dailyLogs) {
    if (typeof log.dayKey === "string" && DAY_KEY_PATTERN.test(log.dayKey)) {
      uniqueDays.add(log.dayKey);
    }
  }

  for (const quest of state.quests) {
    if (
      quest.status === "completed" &&
      typeof quest.dueDate === "string" &&
      DAY_KEY_PATTERN.test(quest.dueDate)
    ) {
      uniqueDays.add(quest.dueDate);
    }
  }

  return uniqueDays.size;
}

export interface ContextualUpgradeInsight {
  eligible: boolean;
  loggedDays: number;
  headline: string;
  detail: string;
}

export function getContextualUpgradeInsight(
  state: CharacterState,
  lang: Language = "en"
): ContextualUpgradeInsight {
  const loggedDays = getLoggedDaysCount(state);
  const eligible = (state.planTier ?? "free") !== "pro" && loggedDays >= 5;

  const report = analyzeHabitPatterns(state, lang);
  const concreteInsight =
    report.insights.find(
      (i) =>
        i.id === "pat_trigger" ||
        i.id === "pat_consistency_weekend" ||
        i.id === "pat_consistency_weekday" ||
        i.id === "pat_alignment_skew"
    ) ??
    report.insights.find(
      (i) => i.id !== "pat_trigger_empty" && i.id !== "pat_consistency_early"
    );

  if (concreteInsight) {
    const headline =
      lang === "vi"
        ? `Sau ${loggedDays} ngày ghi nhận, hệ thống phát hiện: ${concreteInsight.headline}`
        : `After ${loggedDays} logged days, a clear pattern emerged: ${concreteInsight.headline}`;
    const detail =
      lang === "vi"
        ? `${concreteInsight.evidence} Mở khóa Hiệu chỉnh Tâm lý sâu (Pro) để điều chỉnh lại 80% nhiệm vụ theo điểm mạnh và 20% theo điểm rèn luyện đối trọng.`
        : `${concreteInsight.evidence} Unlock Deep Psychological Calibration (Pro) to recalibrate your path to 80% core strengths and 20% targeted growth edge.`;

    return {
      eligible,
      loggedDays,
      headline,
      detail,
    };
  }

  const headline =
    lang === "vi"
      ? `Bạn đã duy trì ${loggedDays} ngày ghi nhận tiến độ`
      : `You have logged ${loggedDays} active days of real data`;
  const detail =
    lang === "vi"
      ? `Chuỗi kỷ luật tốt nhất của bạn đạt ${state.bestStreak} ngày. Mở khóa Hiệu chỉnh Tâm lý sâu (Pro) để cá nhân hóa lại lộ trình theo điểm mạnh VIA và trắc nghiệm Mini-IPIP.`
      : `Your best disciplined streak is ${state.bestStreak} days. Unlock Deep Psychological Calibration (Pro) to recalibrate your quests around your VIA strengths and Mini-IPIP traits.`;

  return {
    eligible,
    loggedDays,
    headline,
    detail,
  };
}
