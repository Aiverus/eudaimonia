"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import {
  MINI_IPIP_ITEMS,
  VIA_STRENGTHS,
  buildPsychProfile,
  scoreMiniIpip,
  type BigFiveTrait,
  type MiniIpipScores,
  type ViaStrengthKey,
} from "@/lib/engine";
import { useGame, type RecalibratedPathPayload } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { TavernCard } from "@/components/ui/TavernCard";

type ActiveTab = "via" | "ipip";

const ITEMS_PER_PAGE = 5;
const TOTAL_PAGES = Math.ceil(MINI_IPIP_ITEMS.length / ITEMS_PER_PAGE);

const BIG_FIVE_ORDER: BigFiveTrait[] = [
  "extraversion",
  "agreeableness",
  "conscientiousness",
  "emotionalStability",
  "intellect",
];

const TRAIT_META: Record<
  BigFiveTrait,
  { labelEn: string; labelVi: string; hintEn: string; hintVi: string }
> = {
  extraversion: {
    labelEn: "Extraversion",
    labelVi: "Hướng ngoại",
    hintEn: "Social energy & outward momentum",
    hintVi: "Năng lượng xã hội & chủ động kết nối",
  },
  agreeableness: {
    labelEn: "Agreeableness",
    labelVi: "Dễ mến & Hợp tác",
    hintEn: "Empathy, trust & collaboration",
    hintVi: "Đồng cảm, tin cậy & tinh thần hợp tác",
  },
  conscientiousness: {
    labelEn: "Conscientiousness",
    labelVi: "Tận tâm & Kỷ luật",
    hintEn: "Structure, follow-through & order",
    hintVi: "Trật tự, kỷ luật & khả năng theo đến cùng",
  },
  emotionalStability: {
    labelEn: "Emotional Stability",
    labelVi: "Ổn định cảm xúc",
    hintEn: "Steadiness & calm under pressure",
    hintVi: "Vững vàng & bình tĩnh trước áp lực",
  },
  intellect: {
    labelEn: "Intellect / Imagination",
    labelVi: "Tư duy & Trí tưởng tượng",
    hintEn: "Curiosity, abstraction & original ideas",
    hintVi: "Tò mò, tư duy trừu tượng & sáng tạo",
  },
};

const LIKERT_OPTIONS = [
  { value: 1, shortEn: "Strongly Disagree", shortVi: "Hoàn toàn không đồng ý" },
  { value: 2, shortEn: "Disagree", shortVi: "Không đồng ý" },
  { value: 3, shortEn: "Neutral", shortVi: "Trung lập" },
  { value: 4, shortEn: "Agree", shortVi: "Đồng ý" },
  { value: 5, shortEn: "Strongly Agree", shortVi: "Hoàn toàn đồng ý" },
] as const;

export function DeepCalibrationPanel() {
  const { state, setPlanTier, savePsychProfile, applyRecalibratedPath } = useGame();
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const [activeTab, setActiveTab] = useState<ActiveTab>("via");
  const [selectedVia, setSelectedVia] = useState<ViaStrengthKey[]>([]);
  const [ipipResponses, setIpipResponses] = useState<Record<number, number>>({});
  const [ipipPage, setIpipPage] = useState(0);
  const [savedNotice, setSavedNotice] = useState(false);
  const [recalibrating, setRecalibrating] = useState(false);
  const [recalNotice, setRecalNotice] = useState<string | null>(null);
  const [recalError, setRecalError] = useState<string | null>(null);

  const syncedStateIdRef = useRef<string | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    if (syncedStateIdRef.current === state.id) return;
    syncedStateIdRef.current = state.id;

    if (state.psychProfile) {
      setSelectedVia(state.psychProfile.viaTop5 ?? []);
      if (state.psychProfile.miniIpip?.responses) {
        setIpipResponses(state.psychProfile.miniIpip.responses);
      }
    }
  }, [state]);

  const answeredCount = useMemo(
    () =>
      MINI_IPIP_ITEMS.reduce(
        (acc, item) => (typeof ipipResponses[item.id] === "number" ? acc + 1 : acc),
        0
      ),
    [ipipResponses]
  );

  const allIpipAnswered = answeredCount === MINI_IPIP_ITEMS.length;

  const liveIpipScores: MiniIpipScores | undefined = useMemo(() => {
    if (allIpipAnswered) {
      return scoreMiniIpip(ipipResponses);
    }
    return state?.psychProfile?.miniIpip;
  }, [allIpipAnswered, ipipResponses, state?.psychProfile?.miniIpip]);

  if (!state) return null;

  const isPro = (state.planTier ?? "free") === "pro";
  const psychProfile = state.psychProfile;
  const activeChapter = state.chapters.find(
    (c) => c.index === state.activeChapterIndex
  );

  const pageItems = MINI_IPIP_ITEMS.slice(
    ipipPage * ITEMS_PER_PAGE,
    (ipipPage + 1) * ITEMS_PER_PAGE
  );

  const canSaveProfile = selectedVia.length > 0 || Boolean(liveIpipScores);

  function toggleViaStrength(key: ViaStrengthKey) {
    setSelectedVia((prev) => {
      if (prev.includes(key)) {
        return prev.filter((k) => k !== key);
      }
      if (prev.length >= 5) return prev;
      return [...prev, key];
    });
    setSavedNotice(false);
  }

  function handleSelectLikert(itemId: number, value: number) {
    setIpipResponses((prev) => ({ ...prev, [itemId]: value }));
    setSavedNotice(false);
  }

  function handleSaveProfile() {
    if (!canSaveProfile) return;
    const miniIpip = allIpipAnswered
      ? scoreMiniIpip(ipipResponses)
      : state?.psychProfile?.miniIpip;
    const profile = buildPsychProfile({
      viaTop5: selectedVia,
      miniIpip,
      lang,
    });
    savePsychProfile(profile);
    setSavedNotice(true);
    setRecalNotice(null);
    setRecalError(null);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedTimerRef.current = null;
    }, 3000);
  }

  async function handleRecalibratePath() {
    if (!state || !psychProfile || recalibrating) return;
    setRecalibrating(true);
    setRecalNotice(null);
    setRecalError(null);

    const safeVision =
      state.vision5Yr.trim().length >= 10
        ? state.vision5Yr.trim().slice(0, 1200)
        : `${state.vision5Yr.trim()} — 5-year personal growth path`.slice(0, 1200);

    const payload = {
      vision5Yr: safeVision,
      currentBaseline: state.currentBaseline
        ? state.currentBaseline.slice(0, 600)
        : undefined,
      activeChapterIndex: Math.max(1, Math.min(8, state.activeChapterIndex)),
      activeChapterTitle: (
        activeChapter?.title || `Chapter ${state.activeChapterIndex}`
      ).slice(0, 160),
      skills: state.skills.slice(0, 12).map((s) => ({
        id: s.id,
        name: s.name.slice(0, 80),
        primaryAttribute: s.primaryAttribute,
      })),
      workingStyleProfile: state.workingStyleProfile,
      psychProfile,
      language: lang,
    };

    try {
      const res = await fetch("/api/ai/recalibrate-path", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        | { path?: RecalibratedPathPayload; provider?: string; error?: string }
        | null;

      if (!res.ok || !data?.path) {
        setRecalError(
          data?.error ||
            (isVi
              ? "Không thể hiệu chuẩn lại lộ trình lúc này. Vui lòng thử lại."
              : "Could not recalibrate your path right now. Please try again.")
        );
        return;
      }

      applyRecalibratedPath(data.path);
      setRecalNotice(
        isVi
          ? "Đã hiệu chuẩn lại lộ trình 90 ngày theo tỷ lệ 80/20 (nhiệm vụ đã hoàn thành và XP của bạn vẫn được giữ nguyên)."
          : "Your 90-day path has been recalibrated with the 80/20 Mentor Engine (completed quests and XP were preserved)."
      );
    } catch {
      setRecalError(
        isVi
          ? "Lỗi kết nối khi hiệu chuẩn lộ trình. Vui lòng thử lại."
          : "Network error while recalibrating your path. Please try again."
      );
    } finally {
      setRecalibrating(false);
    }
  }

  return (
    <TavernCard
      id="deep-calibration"
      variant={isPro ? "elevated" : "surface"}
      className="scroll-mt-6 p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
            <Brain className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-parchment">
                {isVi ? "Hiệu chuẩn sâu (Pro)" : "Deep Calibration (Pro)"}
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isPro
                    ? "border-amber-lantern/40 bg-amber-lantern/15 text-amber-lantern"
                    : "border-tavern-border bg-tavern-walnut text-ash"
                }`}
              >
                {isPro ? "Pro" : "Free"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-ash">
              {isVi
                ? "Kết hợp 80% thế mạnh cốt lõi và 20% điểm bứt phá đối trọng cho lộ trình 90 ngày."
                : "Balance 80% core-strength quests with 20% deliberate growth-edge counterweights."}
            </p>
          </div>
        </div>
      </div>

      {/* Free Tier Preview Gate */}
      {!isPro ? (
        <div className="mt-5 rounded-xl border border-tavern-border bg-tavern-bg p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-lantern">
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {isVi ? "Động cơ Cố vấn 80/20" : "The 80/20 Mentor Engine"}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-parchment/90">
                {isVi
                  ? "Thay vì ép bạn sửa mọi điểm yếu cùng lúc, Hiệu chuẩn sâu thiết kế ~80% nhiệm vụ hằng ngày xoay quanh các thế mạnh tự nhiên (VIA Top 5 & Big Five) và dành ~20% cho đúng một kỹ năng đối trọng giúp bạn không bị nghẽn cổ chai."
                  : "Instead of fighting your nature on every front, Deep Calibration aligns ~80% of your daily quests with your core strengths (VIA Top 5 & Big Five) and reserves ~20% for a deliberate growth-edge counterweight so blind spots never bottleneck your 5-year vision."}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-ash">
                <span className="rounded-full border border-tavern-border bg-tavern-surface px-2.5 py-0.5">
                  {isVi ? "Nhập VIA Top 5 thế mạnh" : "VIA Top 5 Strengths Import"}
                </span>
                <span className="rounded-full border border-tavern-border bg-tavern-surface px-2.5 py-0.5">
                  {isVi
                    ? "Trắc nghiệm 20 câu Mini-IPIP Big Five"
                    : "20-Item Mini-IPIP Big Five"}
                </span>
                <span className="rounded-full border border-tavern-border bg-tavern-surface px-2.5 py-0.5">
                  {isVi
                    ? "Hiệu chuẩn lại lộ trình 90 ngày"
                    : "90-Day Path Recalibration"}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPlanTier("pro")}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-lantern px-4 py-2.5 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90"
            >
              <Lock className="h-3.5 w-3.5" />
              {isVi ? "Mở khóa bản xem trước Pro" : "Unlock Pro Preview"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Pro Tabs */}
          <div
            role="tablist"
            aria-label={
              isVi ? "Công cụ hiệu chuẩn tâm lý" : "Deep calibration tools"
            }
            className="grid grid-cols-2 gap-2 rounded-xl border border-tavern-border bg-tavern-bg p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "via"}
              onClick={() => setActiveTab("via")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                activeTab === "via"
                  ? "bg-tavern-surface text-amber-lantern shadow-sm ring-1 ring-amber-lantern/35"
                  : "text-ash hover:text-parchment"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="truncate">
                {isVi ? "VIA Top 5 Thế mạnh" : "VIA Top 5 Strengths"}
              </span>
              <span className="font-mono-num rounded-full bg-tavern-walnut px-1.5 py-0.5 text-[10px] text-parchment">
                {selectedVia.length}/5
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "ipip"}
              onClick={() => setActiveTab("ipip")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                activeTab === "ipip"
                  ? "bg-tavern-surface text-amber-lantern shadow-sm ring-1 ring-amber-lantern/35"
                  : "text-ash hover:text-parchment"
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span className="truncate">
                {isVi ? "Mini-IPIP Big Five" : "20-Item Mini-IPIP"}
              </span>
              <span className="font-mono-num rounded-full bg-tavern-walnut px-1.5 py-0.5 text-[10px] text-parchment">
                {answeredCount}/20
              </span>
            </button>
          </div>

          {/* TAB 1: VIA Top 5 Strengths Import */}
          {activeTab === "via" && (
            <div className="space-y-4 rounded-xl border border-tavern-border bg-tavern-bg p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-parchment">
                    {isVi
                      ? "Chọn tối đa 5 thế mạnh cốt lõi VIA của bạn"
                      : "Select up to 5 VIA Character Strengths"}
                  </div>
                  <p className="text-[11px] leading-relaxed text-ash">
                    {isVi
                      ? "Bạn có thể làm bài khảo sát chính thức miễn phí tại "
                      : "You can take the official external VIA survey at "}
                    <a
                      href="https://www.viacharacter.org/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-medium text-amber-lantern hover:underline"
                    >
                      viacharacter.org
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    {isVi
                      ? " rồi nhập Top 5 kết quả của bạn vào đây."
                      : " and import your top 5 strengths here."}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono-num rounded-full px-2.5 py-1 text-xs font-semibold ${
                      selectedVia.length === 5
                        ? "bg-amber-lantern/15 text-amber-lantern"
                        : "bg-tavern-walnut text-parchment"
                    }`}
                  >
                    {selectedVia.length} / 5
                  </span>
                  {selectedVia.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVia([]);
                        setSavedNotice(false);
                      }}
                      className="text-[11px] text-ash transition-colors hover:text-parchment"
                    >
                      {isVi ? "Xóa chọn" : "Clear"}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {VIA_STRENGTHS.map((strength) => {
                  const selected = selectedVia.includes(strength.key);
                  const disabled = !selected && selectedVia.length >= 5;
                  return (
                    <button
                      key={strength.key}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleViaStrength(strength.key)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                        selected
                          ? "border-amber-lantern/60 bg-amber-lantern/15 font-medium text-amber-lantern"
                          : disabled
                          ? "cursor-not-allowed border-tavern-border/60 bg-tavern-surface/50 text-ash/50"
                          : "border-tavern-border bg-tavern-surface text-parchment hover:border-amber-lantern/45 hover:text-amber-lantern"
                      }`}
                    >
                      {selected && <Check className="h-3 w-3 shrink-0" />}
                      <span>{isVi ? strength.labelVi : strength.labelEn}</span>
                      <span className="text-[10px] opacity-65">
                        · {isVi ? strength.virtueVi : strength.virtueEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: 20-Item Mini-IPIP Big Five */}
          {activeTab === "ipip" && (
            <div className="space-y-4 rounded-xl border border-tavern-border bg-tavern-bg p-4 sm:p-5">
              {/* Transparent Public-Domain Note & Progress */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-parchment">
                    {isVi
                      ? "Tự phản chiếu tính cách Big Five (Mini-IPIP 20 câu)"
                      : "Built-In Big Five Trait Reflection (20-Item Mini-IPIP)"}
                  </div>
                  <p className="text-[11px] leading-relaxed text-ash">
                    {isVi
                      ? "Công cụ tự phản chiếu thuộc phạm vi công cộng (Donnellan et al., 2006) giúp cá nhân hóa nhịp luyện tập — không phải chẩn đoán lâm sàng hay chứng chỉ tâm lý."
                      : "Public-domain Big Five reflection tool (Donnellan et al., 2006) used to tailor your quest cadence — for self-reflection, not a clinical or diagnostic assessment."}
                  </p>
                </div>
                <span className="font-mono-num shrink-0 rounded-full bg-tavern-walnut px-2.5 py-1 text-xs font-semibold text-amber-lantern">
                  {answeredCount} / 20
                </span>
              </div>

              {/* Progress Bar */}
              <div
                role="progressbar"
                aria-label={
                  isVi
                    ? "Tiến độ trả lời Mini-IPIP"
                    : "Mini-IPIP completion progress"
                }
                aria-valuemin={0}
                aria-valuemax={20}
                aria-valuenow={answeredCount}
                className="eu-progress-track h-1.5 w-full"
              >
                <div
                  className="eu-progress-fill"
                  style={
                    {
                      "--progress-ratio": answeredCount / MINI_IPIP_ITEMS.length,
                    } as React.CSSProperties
                  }
                />
              </div>

              {/* Page Questions (5 per page x 4 pages) */}
              <div className="space-y-3">
                {pageItems.map((item) => {
                  const chosen = ipipResponses[item.id];
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-tavern-border/80 bg-tavern-surface p-3.5"
                    >
                      <div className="flex items-baseline gap-2 text-xs font-medium text-parchment">
                        <span className="font-mono-num text-[11px] text-amber-lantern">
                          {item.id}.
                        </span>
                        <span>{isVi ? item.textVi : item.textEn}</span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                        {LIKERT_OPTIONS.map((opt) => {
                          const active = chosen === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleSelectLikert(item.id, opt.value)}
                              title={isVi ? opt.shortVi : opt.shortEn}
                              className={`flex flex-col items-center justify-center rounded-lg border px-1.5 py-2 text-center transition-colors ${
                                active
                                  ? "border-amber-lantern/65 bg-amber-lantern/15 text-amber-lantern"
                                  : "border-tavern-border bg-tavern-bg text-ash hover:border-amber-lantern/40 hover:text-parchment"
                              }`}
                            >
                              <span className="font-mono-num text-xs font-semibold">
                                {opt.value}
                              </span>
                              <span className="mt-0.5 hidden text-[9px] leading-tight sm:block">
                                {isVi ? opt.shortVi : opt.shortEn}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Scale Legend on small screens + Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-ash">
                  {isVi
                    ? `Trang ${ipipPage + 1} / ${TOTAL_PAGES} • 1 = Rất không đồng ý, 5 = Rất đồng ý`
                    : `Page ${ipipPage + 1} of ${TOTAL_PAGES} • 1 = Strongly Disagree, 5 = Strongly Agree`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={ipipPage === 0}
                    onClick={() => setIpipPage((p) => Math.max(0, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-tavern-border bg-tavern-surface px-3 py-1.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern/50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {isVi ? "Trước" : "Back"}
                  </button>
                  <button
                    type="button"
                    disabled={ipipPage >= TOTAL_PAGES - 1}
                    onClick={() =>
                      setIpipPage((p) => Math.min(TOTAL_PAGES - 1, p + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-tavern-border bg-tavern-surface px-3 py-1.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern/50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isVi ? "Tiếp" : "Next"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Live 0-100 Trait Bars once all 20 items are answered (or previously saved) */}
              {liveIpipScores && (
                <div className="mt-4 space-y-3 rounded-xl border border-amber-lantern/25 bg-tavern-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-lantern">
                      {isVi
                        ? "Hồ sơ 5 chiều tính cách (Mini-IPIP)"
                        : "Your Big Five Trait Snapshot (Mini-IPIP)"}
                    </span>
                    <span className="text-[11px] text-ash">0–100</span>
                  </div>
                  <div className="space-y-2.5">
                    {BIG_FIVE_ORDER.map((trait) => {
                      const score = liveIpipScores.normalized[trait];
                      const meta = TRAIT_META[trait];
                      return (
                        <div key={trait} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-medium text-parchment">
                                {isVi ? meta.labelVi : meta.labelEn}
                              </span>
                              <span className="ml-2 hidden text-[11px] text-ash sm:inline">
                                {isVi ? meta.hintVi : meta.hintEn}
                              </span>
                            </div>
                            <span className="font-mono-num font-semibold text-amber-lantern">
                              {score}/100
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={isVi ? meta.labelVi : meta.labelEn}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={score}
                            className="eu-progress-track h-1.5 w-full"
                          >
                            <div
                              className="eu-progress-fill"
                              style={
                                {
                                  "--progress-ratio": Math.max(
                                    0,
                                    Math.min(1, score / 100)
                                  ),
                                } as React.CSSProperties
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Save Profile Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-ash">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-verdant">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isVi
                    ? "Đã lưu hồ sơ tâm lý. Bạn có thể hiệu chuẩn lại lộ trình 90 ngày bên dưới."
                    : "Profile saved. You can now recalibrate your 90-day path below."}
                </span>
              ) : (
                <span>
                  {isVi
                    ? "Lưu VIA Top 5, Mini-IPIP, hoặc cả hai để tổng hợp chiến lược 80/20."
                    : "Save your VIA Top 5, Mini-IPIP, or both to synthesize your 80/20 strategy."}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!canSaveProfile}
              onClick={handleSaveProfile}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" />
              {isVi ? "Lưu hồ sơ hiệu chuẩn" : "Save Calibration Profile"}
            </button>
          </div>

          {/* Synthesized 80/20 Mentor Summary + Recalibrate CTA */}
          {psychProfile && (
            <div className="space-y-4 rounded-xl border border-amber-lantern/35 bg-amber-lantern/[0.06] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-lantern">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {isVi
                      ? "Tóm tắt Cố vấn 80/20"
                      : "80/20 Mentor Summary"}
                  </span>
                </div>
                {psychProfile.viaTop5.length > 0 && (
                  <span className="font-mono-num text-[11px] text-ash">
                    VIA: {psychProfile.viaTop5.length}/5
                    {psychProfile.miniIpip ? " • Mini-IPIP ✓" : ""}
                  </span>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {/* 80% Core Strengths */}
                <div className="rounded-xl border border-tavern-border bg-tavern-surface p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-lantern">
                    {isVi
                      ? "Thế mạnh cốt lõi (~80%)"
                      : "Core Strengths (~80%)"}
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-parchment/90">
                    {psychProfile.coreStrengthsSummary.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-lantern" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 20% Deliberate Growth Edge */}
                <div className="rounded-xl border border-tavern-border bg-tavern-surface p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                    {isVi
                      ? "Điểm bứt phá đối trọng (~20%)"
                      : "Deliberate Growth Edge (~20%)"}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-parchment/90">
                    {psychProfile.growthEdgeSummary}
                  </p>
                </div>
              </div>

              {recalError && (
                <div className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/10 p-3 text-xs text-crimson">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{recalError}</span>
                </div>
              )}

              {recalNotice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-verdant/40 bg-verdant/10 p-3 text-xs text-verdant">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{recalNotice}</span>
                  </div>
                  <Link
                    href="/tavern"
                    className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
                  >
                    {isVi ? "Xem nhiệm vụ hôm nay" : "View Today's Quests"}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-ash">
                  {isVi
                    ? "Cập nhật cột mốc 90 ngày, thử thách tuần và nhiệm vụ chưa hoàn thành theo hồ sơ mới."
                    : "Updates your 90-day milestone, weekly sprint, and upcoming daily quests to match this profile."}
                </p>
                <button
                  type="button"
                  disabled={recalibrating}
                  onClick={handleRecalibratePath}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-lantern px-4 py-2.5 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${recalibrating ? "animate-spin" : ""}`}
                  />
                  {recalibrating
                    ? isVi
                      ? "Đang hiệu chuẩn lộ trình..."
                      : "Recalibrating Path..."
                    : isVi
                    ? "Hiệu chuẩn lại lộ trình 90 ngày"
                    : "Recalibrate 90-Day Path"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </TavernCard>
  );
}
