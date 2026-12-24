"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Handshake,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { getLocalDateKey } from "@/lib/engine";
import {
  acceptSharedQuest,
  buildInviteUrl,
  fetchSharedQuestByInvite,
  SHARED_QUEST_BONUS_XP,
  type SharedQuestInvitePreview,
} from "@/lib/shared-quests";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";
import { TavernCard } from "@/components/ui/TavernCard";
import { PreferenceControls } from "@/components/ui/PreferenceControls";
import { AuthSyncPanel } from "@/components/auth/AuthSyncPanel";

const COPY = {
  en: {
    brandSubtitle: "Shared Quest Invite",
    backToTavern: "Back to Tavern",
    backHome: "Back to Home",
    goToTavern: "Go to Tavern",
    loadingTitle: "Opening your Shared Quest scroll…",
    loadingBody: "Fetching the commitment terms from the hearth.",
    errorTitle: "Could not load this invite",
    retry: "Try Again",
    notFoundTitle: "Invite not found",
    notFoundBody:
      "This Shared Quest link doesn't match an active invitation. Double-check the link with your friend or head back to the Tavern.",
    expiredTitle: "This invite has expired",
    expiredBody:
      "The 7-day window for this Shared Quest has closed. Ask your friend to open a fresh Shared Quest from the Tavern.",
    cancelledTitle: "This invite was cancelled",
    cancelledBody:
      "The creator closed this Shared Quest invitation before it began. You can start a new one anytime from the Tavern.",
    completedTitle: "This Shared Quest is already complete",
    completedBody:
      "This pact has already crossed the finish line. Head to the Tavern to start a new Shared Quest.",
    takenTitle: "Already accepted by someone else",
    takenBody:
      "Another partner has already locked in this Shared Quest. Shared Quests are 1-on-1 pacts — you can create your own in the Tavern.",
    ownInviteBadge: "Your Invite Link",
    ownInviteTitle: "This is your own Shared Quest invite",
    ownInvitePendingBody:
      "Share this link with one accountability partner. Once they accept, your 7-day window starts together.",
    ownInviteActiveBody:
      "Your Shared Quest is already active with {partner}. Head back to the Tavern to log today's focus session.",
    copyLink: "Copy Invite Link",
    copiedLink: "Invite Link Copied",
    alreadyPartnerBadge: "Joined",
    alreadyPartnerTitle: "You're already in this Shared Quest!",
    alreadyPartnerBody:
      "You and {creator} are already partnered on this pact. Head to the Tavern to complete today's quest and unlock reflections.",
    inviteBadge: "1-on-1 Accountability Pact",
    invitedBy: "{creator} invited you to a Shared Quest",
    commitmentLabel: "The Commitment",
    commitmentSentence:
      "Complete one {min_minutes}-minute Quest + 1-sentence reflection on {target_days} of the next 7 days together.",
    reassuranceLabel: "How It Works",
    reassuranceBody:
      "You each work on your own separate Daily Quests. Reflections unlock only when both finish for the day. Ending below {target_days}/{target_days} never penalizes your personal XP or streaks.",
    pillFocus: "{min_minutes}m focus / day",
    pillDays: "{target_days} of 7 mutual days",
    pillReward: "+{xp} Bonus XP each",
    signInHeading: "Sign in to accept this Shared Quest",
    signInSubtext:
      "Sign in with Google, email & password, or a magic link below — you'll stay right on this invite so you can lock in immediately.",
    signedInAs: "Signed in as {identity}",
    acceptCta: "Accept & Lock In",
    acceptingCta: "Locking In…",
    acceptHelper:
      "Your 7-day Shared Quest window begins today once you lock in.",
    copyFailed: "Could not copy automatically. Please copy the URL from your browser.",
  },
  vi: {
    brandSubtitle: "Lời mời Nhiệm vụ Chung",
    backToTavern: "Quay lại Quán Rượu",
    backHome: "Về Trang chủ",
    goToTavern: "Đến Quán Rượu",
    loadingTitle: "Đang mở cuộn giấy Nhiệm vụ Chung…",
    loadingBody: "Đang tải điều khoản cam kết từ lò sưởi.",
    errorTitle: "Không thể tải lời mời này",
    retry: "Thử lại",
    notFoundTitle: "Không tìm thấy lời mời",
    notFoundBody:
      "Liên kết Nhiệm vụ Chung này không khớp với lời mời nào đang hoạt động. Hãy kiểm tra lại đường dẫn với bạn của bạn hoặc quay về Quán Rượu.",
    expiredTitle: "Lời mời này đã hết hạn",
    expiredBody:
      "Khung thời gian 7 ngày của Nhiệm vụ Chung này đã khép lại. Hãy nhờ bạn của bạn tạo một lời mời mới từ Quán Rượu.",
    cancelledTitle: "Lời mời này đã bị hủy",
    cancelledBody:
      "Người tạo đã đóng lời mời Nhiệm vụ Chung này trước khi bắt đầu. Bạn luôn có thể tạo lời mời mới bất cứ lúc nào trong Quán Rượu.",
    completedTitle: "Nhiệm vụ Chung này đã hoàn tất",
    completedBody:
      "Giao ước này đã về đích. Hãy quay lại Quán Rượu để bắt đầu một Nhiệm vụ Chung mới.",
    takenTitle: "Đã có người khác nhận lời mời",
    takenBody:
      "Một người đồng hành khác đã khóa cam kết cho Nhiệm vụ Chung này. Mỗi Nhiệm vụ Chung là giao ước 1-kèm-1 — bạn có thể tạo lời mời riêng trong Quán Rượu.",
    ownInviteBadge: "Liên kết mời của bạn",
    ownInviteTitle: "Đây là liên kết Nhiệm vụ Chung của chính bạn",
    ownInvitePendingBody:
      "Hãy gửi liên kết này cho một người bạn đồng hành. Ngay khi họ chấp nhận, khung 7 ngày sẽ bắt đầu cùng nhau.",
    ownInviteActiveBody:
      "Nhiệm vụ Chung của bạn đã hoạt động cùng {partner}. Quay lại Quán Rượu để ghi nhận phiên tập trung hôm nay.",
    copyLink: "Sao chép liên kết mời",
    copiedLink: "Đã sao chép liên kết",
    alreadyPartnerBadge: "Đã tham gia",
    alreadyPartnerTitle: "Bạn đã ở trong Nhiệm vụ Chung này rồi!",
    alreadyPartnerBody:
      "Bạn và {creator} đã là đồng đội trong giao ước này. Hãy đến Quán Rượu để hoàn thành nhiệm vụ hôm nay và mở khóa suy ngẫm.",
    inviteBadge: "Giao ước Đồng hành 1-1",
    invitedBy: "{creator} mời bạn tham gia Nhiệm vụ Chung",
    commitmentLabel: "Cam kết chung",
    commitmentSentence:
      "Cùng nhau hoàn thành một Nhiệm vụ {min_minutes} phút + 1 câu suy ngẫm trong {target_days} trên 7 ngày tới.",
    reassuranceLabel: "Cách hoạt động",
    reassuranceBody:
      "Mỗi người vẫn làm Nhiệm vụ Hằng ngày riêng của mình. Suy ngẫm chỉ mở khóa khi cả hai đều hoàn thành trong ngày. Nếu kết thúc dưới {target_days}/{target_days}, XP cá nhân và chuỗi ngày của bạn sẽ không bao giờ bị phạt.",
    pillFocus: "{min_minutes} phút tập trung / ngày",
    pillDays: "{target_days}/7 ngày cùng hoàn thành",
    pillReward: "+{xp} XP thưởng mỗi người",
    signInHeading: "Đăng nhập để chấp nhận Nhiệm vụ Chung này",
    signInSubtext:
      "Đăng nhập bằng Google, email & mật khẩu, hoặc liên kết đăng nhập bên dưới — bạn sẽ ở ngay trang lời mời này để khóa cam kết lập tức.",
    signedInAs: "Đang đăng nhập với {identity}",
    acceptCta: "Chấp nhận & Khóa cam kết",
    acceptingCta: "Đang khóa cam kết…",
    acceptHelper:
      "Khung 7 ngày Nhiệm vụ Chung sẽ bắt đầu ngay hôm nay sau khi bạn khóa cam kết.",
    copyFailed: "Không thể tự sao chép. Vui lòng sao chép đường dẫn từ thanh địa chỉ.",
  },
} as const;

export default function JoinSharedQuestPage() {
  const params = useParams();
  const router = useRouter();
  const { state, hydrated, cloudEmail } = useGame();
  const { lang, interpolate } = useLanguage();
  const { resolvedTheme } = useTheme();

  const rawCode = params?.invite_code;
  const inviteCode = (Array.isArray(rawCode) ? rawCode[0] : rawCode ?? "").trim();

  const t = COPY[lang === "vi" ? "vi" : "en"];
  const isLight = resolvedTheme === "light";
  const amberCtaText = isLight ? "text-[#FFFDF9]" : "text-[#141210]";

  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<SharedQuestInvitePreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const loadInvite = useCallback(async () => {
    if (!inviteCode) {
      setPreview(null);
      setLoadError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    const res = await fetchSharedQuestByInvite(inviteCode);
    if (!res.ok) {
      setPreview(null);
      setLoadError(res.error);
    } else {
      setPreview(res.data);
      setLoadError(null);
    }
    setLoading(false);
  }, [inviteCode]);

  // Fetch on mount and re-fetch whenever auth state changes (so is_creator / is_partner stay accurate)
  useEffect(() => {
    if (!hydrated) return;
    void loadInvite();
  }, [hydrated, cloudEmail, loadInvite]);

  async function handleCopyInviteLink() {
    if (!preview) return;
    setCopyError(null);
    const url = buildInviteUrl(preview.invite_code);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopyError(t.copyFailed);
    }
  }

  async function handleAccept() {
    if (!preview || !cloudEmail || accepting) return;
    setAccepting(true);
    setAcceptError(null);

    const partnerName =
      state?.displayName?.trim() || cloudEmail.split("@")[0] || "Adventurer";
    const todayKey = getLocalDateKey();

    const res = await acceptSharedQuest(inviteCode, partnerName, todayKey);
    if (!res.ok) {
      setAcceptError(res.error);
      setAccepting(false);
      return;
    }

    router.push("/tavern");
  }

  function renderTermsBlock(item: SharedQuestInvitePreview) {
    const commitmentText = interpolate(t.commitmentSentence, {
      min_minutes: item.min_minutes,
      target_days: item.target_days,
    });
    const reassuranceText = interpolate(t.reassuranceBody, {
      target_days: item.target_days,
    });

    return (
      <div className="space-y-4">
        {/* Quick stat pills */}
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-tavern-border bg-tavern-bg/80 px-3 py-1 text-xs font-medium text-parchment">
            <Clock className="h-3.5 w-3.5 text-amber-lantern" aria-hidden="true" />
            {interpolate(t.pillFocus, { min_minutes: item.min_minutes })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-tavern-border bg-tavern-bg/80 px-3 py-1 text-xs font-medium text-parchment">
            <CalendarDays className="h-3.5 w-3.5 text-amber-lantern" aria-hidden="true" />
            {interpolate(t.pillDays, { target_days: item.target_days })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-lantern/30 bg-amber-lantern/10 px-3 py-1 text-xs font-medium text-amber-lantern">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {interpolate(t.pillReward, { xp: SHARED_QUEST_BONUS_XP })}
          </span>
        </div>

        {/* Exact plain-English commitment */}
        <div className="rounded-xl border border-amber-lantern/30 bg-tavern-surface p-4">
          <p className="text-[11px] font-semibold tracking-wider uppercase text-amber-lantern">
            {t.commitmentLabel}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed font-medium text-parchment sm:text-base">
            {commitmentText}
          </p>
        </div>

        {/* Asymmetric goals & zero-penalty reassurance */}
        <div className="flex items-start gap-3 rounded-xl border border-tavern-border bg-tavern-bg/75 p-4">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-verdant/15 text-verdant">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold tracking-wide text-parchment">
              {t.reassuranceLabel}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ash sm:text-sm">
              {reassuranceText}
            </p>
          </div>
        </div>
      </div>
    );
  }

  function renderBody() {
    // 1. Loading
    if (!hydrated || loading) {
      return (
        <TavernCard variant="surface" className="p-6 sm:p-8">
          <div className="animate-pulse space-y-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-tavern-border/60" />
              <div className="space-y-2 flex-1">
                <div className="h-3 w-28 rounded bg-tavern-border/60" />
                <div className="h-5 w-3/4 rounded bg-tavern-border/70" />
              </div>
            </div>
            <div className="h-24 rounded-xl bg-tavern-bg/70 border border-tavern-border/60" />
            <div className="h-20 rounded-xl bg-tavern-bg/50 border border-tavern-border/40" />
            <p className="text-center text-xs text-ash pt-1">
              {t.loadingTitle} — {t.loadingBody}
            </p>
          </div>
        </TavernCard>
      );
    }

    // 2. Network / configuration error
    if (loadError) {
      return (
        <TavernCard variant="surface" className="p-6 sm:p-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-crimson/35 bg-crimson/10 text-crimson">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <h1 className="font-serif text-2xl font-semibold text-parchment">
                {t.errorTitle}
              </h1>
              <p className="text-sm text-ash max-w-md">{loadError}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void loadInvite()}
                className={`inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {t.retry}
              </button>
              <Link
                href="/tavern"
                className="inline-flex items-center gap-2 rounded-xl border border-tavern-border bg-tavern-surface px-4 py-2.5 text-sm font-medium text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
              >
                {t.backToTavern}
              </Link>
            </div>
          </div>
        </TavernCard>
      );
    }

    // 3. Not found
    if (!preview) {
      return (
        <TavernCard variant="surface" className="p-6 sm:p-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-tavern-border bg-tavern-bg text-ash">
              <Users className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <h1 className="font-serif text-2xl font-semibold text-parchment">
                {t.notFoundTitle}
              </h1>
              <p className="text-sm leading-relaxed text-ash max-w-md">
                {t.notFoundBody}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/tavern"
                className={`inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
              >
                {t.backToTavern}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-tavern-border bg-tavern-surface px-4 py-2.5 text-sm font-medium text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
              >
                {t.backHome}
              </Link>
            </div>
          </div>
        </TavernCard>
      );
    }

    // 4. Own invite (creator viewing their own link)
    if (preview.is_creator) {
      const isPending = preview.status === "pending";
      const inviteUrl = buildInviteUrl(preview.invite_code);

      return (
        <TavernCard variant="elevated" className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-lantern/35 bg-amber-lantern/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-amber-lantern">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              {t.ownInviteBadge}
            </span>
            <h1 className="font-serif text-2xl font-semibold text-parchment sm:text-3xl">
              {t.ownInviteTitle}
            </h1>
            <p className="text-sm leading-relaxed text-ash">
              {isPending
                ? t.ownInvitePendingBody
                : preview.status === "active" && preview.partner_name
                ? interpolate(t.ownInviteActiveBody, {
                    partner: preview.partner_name,
                  })
                : preview.status === "completed"
                ? t.completedBody
                : preview.status === "expired"
                ? t.expiredBody
                : t.cancelledBody}
            </p>
          </div>

          {renderTermsBlock(preview)}

          {isPending && (
            <div className="space-y-2">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 font-mono text-xs text-ash truncate">
                  {inviteUrl}
                </div>
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {t.copiedLink}
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      {t.copyLink}
                    </>
                  )}
                </button>
              </div>
              {copyError && (
                <p role="alert" className="text-xs text-crimson">
                  {copyError}
                </p>
              )}
            </div>
          )}

          <div className="pt-1">
            <Link
              href="/tavern"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-tavern-border bg-tavern-surface px-4 py-2.5 text-sm font-medium text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t.backToTavern}
            </Link>
          </div>
        </TavernCard>
      );
    }

    // 5. Already partner
    if (preview.is_partner) {
      return (
        <TavernCard variant="elevated" className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-verdant/35 bg-verdant/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-verdant">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.alreadyPartnerBadge}
            </span>
            <h1 className="font-serif text-2xl font-semibold text-parchment sm:text-3xl">
              {t.alreadyPartnerTitle}
            </h1>
            <p className="text-sm leading-relaxed text-ash">
              {interpolate(t.alreadyPartnerBody, {
                creator: preview.creator_name,
              })}
            </p>
          </div>

          {renderTermsBlock(preview)}

          <Link
            href="/tavern"
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
          >
            {t.goToTavern}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </TavernCard>
      );
    }

    // 6. Expired / cancelled / completed / already accepted by someone else
    if (preview.status !== "pending" || preview.has_partner) {
      let heading: string = t.takenTitle;
      let description: string = t.takenBody;

      if (preview.status === "expired") {
        heading = t.expiredTitle;
        description = t.expiredBody;
      } else if (preview.status === "cancelled") {
        heading = t.cancelledTitle;
        description = t.cancelledBody;
      } else if (preview.status === "completed") {
        heading = t.completedTitle;
        description = t.completedBody;
      }

      return (
        <TavernCard variant="surface" className="p-6 sm:p-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-tavern-border bg-tavern-bg text-amber-lantern">
              <Lock className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <h1 className="font-serif text-2xl font-semibold text-parchment">
                {heading}
              </h1>
              <p className="text-sm leading-relaxed text-ash max-w-md">
                {description}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/tavern"
                className={`inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
              >
                {t.backToTavern}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-tavern-border bg-tavern-surface px-4 py-2.5 text-sm font-medium text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
              >
                {t.backHome}
              </Link>
            </div>
          </div>
        </TavernCard>
      );
    }

    // 7 & 8. Valid pending invite (signed out OR signed in)
    return (
      <TavernCard variant="elevated" className="p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-lantern/35 bg-amber-lantern/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-amber-lantern">
            <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
            {t.inviteBadge}
          </span>
          <h1 className="font-serif text-2xl font-semibold text-parchment sm:text-3xl">
            {interpolate(t.invitedBy, { creator: preview.creator_name })}
          </h1>
        </div>

        {renderTermsBlock(preview)}

        {!cloudEmail ? (
          <div className="space-y-4 border-t border-tavern-border pt-6">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-parchment">
                {t.signInHeading}
              </h2>
              <p className="text-xs leading-relaxed text-ash">
                {t.signInSubtext}
              </p>
            </div>
            <AuthSyncPanel onAuthenticated={() => void loadInvite()} compact />
          </div>
        ) : (
          <div className="space-y-3 border-t border-tavern-border pt-6">
            <p className="text-xs text-ash">
              {interpolate(t.signedInAs, {
                identity: state?.displayName?.trim()
                  ? `${state.displayName.trim()} (${cloudEmail})`
                  : cloudEmail,
              })}
            </p>

            {acceptError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-crimson/35 bg-crimson/10 p-3 text-xs leading-relaxed text-crimson"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{acceptError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleAccept}
              disabled={accepting}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90 disabled:opacity-60`}
            >
              {accepting ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t.acceptingCta}
                </>
              ) : (
                <>
                  <Handshake className="h-4 w-4" aria-hidden="true" />
                  {t.acceptCta}
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-ash">{t.acceptHelper}</p>
          </div>
        )}
      </TavernCard>
    );
  }

  return (
    <div className="relative z-10 min-h-screen bg-tavern-bg/65 text-parchment">
      {/* Top Header */}
      <header className="border-b border-tavern-border bg-tavern-surface/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-lantern/35 bg-amber-lantern/15 text-amber-lantern">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block font-serif text-lg font-semibold tracking-wide text-parchment">
                Eudaimonia
              </span>
              <span className="block text-[11px] text-ash">
                {t.brandSubtitle}
              </span>
            </div>
          </Link>

          <PreferenceControls variant="topbar" />
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        {renderBody()}
      </main>
    </div>
  );
}
