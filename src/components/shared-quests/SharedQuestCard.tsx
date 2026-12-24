"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Lock,
  LogOut,
  MoreHorizontal,
  Send,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { getLocalDateKey } from "@/lib/engine";
import {
  buildInviteUrl,
  createSharedQuest,
  getRemainingDays,
  leaveSharedQuest,
  resolveSharedQuestStatus,
  SHARED_QUEST_BONUS_XP,
  type SharedQuestState,
} from "@/lib/shared-quests";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { AuthSyncPanel } from "@/components/auth/AuthSyncPanel";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { TavernCard } from "@/components/ui/TavernCard";

export interface QualifyingQuestSummary {
  title: string;
  minutes: number;
}

export interface SharedQuestCardProps {
  sharedState: SharedQuestState | null;
  loading: boolean;
  todayKey?: string;
  qualifyingQuestToday?: QualifyingQuestSummary | null;
  onStateChange: (nextState: SharedQuestState | null) => void;
  onOpenManualLog?: (quest: QualifyingQuestSummary) => void;
}

const MIN_MINUTE_OPTIONS = [20, 25, 30, 45, 60] as const;
const DEFAULT_MIN_MINUTES = 25;
const DEFAULT_TARGET_DAYS = 5;

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== "undefined") {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export const SharedQuestCard = React.memo(function SharedQuestCard({
  sharedState,
  loading,
  todayKey,
  qualifyingQuestToday = null,
  onStateChange,
  onOpenManualLog,
}: SharedQuestCardProps) {
  const { state, cloudEmail, claimSharedQuestAchievement } = useGame();
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const effectiveTodayKey = todayKey || getLocalDateKey();

  // Guest auth modal
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Create flow state
  const [showCreateFlow, setShowCreateFlow] = useState(false);
  const [selectedMinutes, setSelectedMinutes] = useState<number>(DEFAULT_MIN_MINUTES);
  const [creating, setCreating] = useState(false);

  // Menu & leave confirmation state
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<null | "invite" | "nudge">(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Inline error feedback
  const [actionError, setActionError] = useState<string | null>(null);

  // Track auto-claimed quest IDs to avoid double-triggering
  const autoClaimedRef = useRef<Set<string>>(new Set());

  const quest = sharedState?.quest ?? null;
  const effectiveStatus = quest
    ? resolveSharedQuestStatus(
        quest.status,
        sharedState?.mutual_days ?? 0,
        quest.target_days,
        quest.end_date,
        effectiveTodayKey
      )
    : null;

  const partnerLabel =
    sharedState?.partner_name?.trim() ||
    quest?.partner_name?.trim() ||
    (isVi ? "Bạn đồng hành" : "Partner");

  const isClaimedInState = Boolean(
    quest && state?.claimedSharedQuestIds?.includes(quest.id)
  );

  // Auto-claim shared quest achievement once completed
  useEffect(() => {
    if (
      !quest ||
      effectiveStatus !== "completed" ||
      isClaimedInState ||
      autoClaimedRef.current.has(quest.id)
    ) {
      return;
    }
    autoClaimedRef.current.add(quest.id);
    claimSharedQuestAchievement(quest.id, partnerLabel, SHARED_QUEST_BONUS_XP);
  }, [
    quest,
    effectiveStatus,
    isClaimedInState,
    partnerLabel,
    claimSharedQuestAchievement,
  ]);

  // Close secondary menu on outside click / Escape
  useEffect(() => {
    if (!menuOpen) return;
    function handlePointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmLeave(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setConfirmLeave(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  function markCopied(kind: "invite" | "nudge") {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopiedKey(kind);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 2200);
  }

  async function handleCopyInvite(inviteCode: string) {
    const url = buildInviteUrl(inviteCode);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      markCopied("invite");
    } else {
      setActionError(
        isVi
          ? "Không thể sao chép liên kết. Hãy chọn và sao chép thủ công."
          : "Could not copy link automatically. Please select and copy it manually."
      );
    }
  }

  async function handleCopyNudge() {
    const appUrl =
      typeof window !== "undefined" && window.location?.origin
        ? `${window.location.origin}/tavern`
        : "/tavern";
    const nudgeText = isVi
      ? `Nhắc nhẹ cho Nhiệm vụ Chung hôm nay (${quest?.min_minutes ?? 25} phút) trên Eudaimonia: ${appUrl}`
      : `Quick nudge for our Shared Quest today (${quest?.min_minutes ?? 25}m focus) on Eudaimonia: ${appUrl}`;
    const ok = await copyTextToClipboard(nudgeText);
    if (ok) {
      markCopied("nudge");
    }
  }

  async function handleCreateQuest() {
    if (creating) return;
    setCreating(true);
    setActionError(null);
    try {
      const creatorName =
        state?.displayName?.trim() || (isVi ? "Nhà thám hiểm" : "Adventurer");
      const res = await createSharedQuest(
        selectedMinutes,
        creatorName,
        DEFAULT_TARGET_DAYS
      );
      if (!res.ok) {
        setActionError(
          res.error ||
            (isVi
              ? "Không thể tạo Nhiệm vụ Chung lúc này."
              : "Could not create a Shared Quest right now.")
        );
        return;
      }

      const nextState: SharedQuestState = {
        quest: res.data,
        is_creator: true,
        partner_name: null,
        mutual_days: 0,
        today: effectiveTodayKey,
        my_completed_today: false,
        my_today_log: null,
        partner_completed_today: false,
        partner_reflection: null,
        partner_quest_title: null,
        partner_minutes: null,
        history: [],
      };

      setShowCreateFlow(false);
      onStateChange(nextState);
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmLeave() {
    if (!quest || leaving) return;
    setLeaving(true);
    setActionError(null);
    try {
      const res = await leaveSharedQuest(quest.id);
      if (!res.ok) {
        setActionError(
          res.error ||
            (isVi
              ? "Không thể rời khỏi Nhiệm vụ Chung lúc này."
              : "Could not leave the Shared Quest right now.")
        );
        return;
      }
      setMenuOpen(false);
      setConfirmLeave(false);
      setShowCreateFlow(false);
      onStateChange(null);
    } finally {
      setLeaving(false);
    }
  }

  function renderSecondaryMenu(label: string) {
    return (
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => {
            setMenuOpen((prev) => !prev);
            setConfirmLeave(false);
          }}
          aria-label={isVi ? "Tùy chọn Nhiệm vụ Chung" : "Shared Quest options"}
          aria-expanded={menuOpen}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ash transition-colors hover:border-tavern-border hover:bg-tavern-walnut hover:text-parchment"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 z-30 mt-1.5 w-60 rounded-xl border border-tavern-border bg-tavern-surface p-2 shadow-lg">
            {!confirmLeave ? (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-crimson transition-colors hover:bg-crimson/10"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ) : (
              <div className="space-y-2.5 p-1.5">
                <p className="text-[11px] leading-relaxed text-ash">
                  {isVi
                    ? "Rời khỏi Nhiệm vụ Chung này? XP cá nhân và chuỗi ngày của bạn sẽ không bị ảnh hưởng."
                    : "Leave this Shared Quest? Your personal XP and streaks will not be affected."}
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={leaving}
                    onClick={() => setConfirmLeave(false)}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-ash hover:text-parchment"
                  >
                    {isVi ? "Hủy" : "Cancel"}
                  </button>
                  <button
                    type="button"
                    disabled={leaving}
                    onClick={handleConfirmLeave}
                    className="rounded-lg bg-crimson px-2.5 py-1 text-[11px] font-semibold text-tavern-surface transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {leaving
                      ? isVi
                        ? "Đang rời..."
                        : "Leaving..."
                      : isVi
                      ? "Xác nhận rời"
                      : "Confirm Leave"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  function renderCreateControls(canCancel: boolean) {
    return (
      <div className="mt-4 space-y-3.5 border-t border-tavern-border pt-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-parchment">
              {isVi
                ? "Thời lượng tối thiểu mỗi nhiệm vụ"
                : "Minimum qualifying quest length"}
            </span>
            <span className="font-mono-num tabular-nums text-[11px] text-amber-lantern">
              {selectedMinutes}m
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MIN_MINUTE_OPTIONS.map((mins) => {
              const active = selectedMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setSelectedMinutes(mins)}
                  className={`font-mono-num tabular-nums rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-amber-lantern bg-amber-lantern text-tavern-surface"
                      : "border-tavern-border bg-tavern-bg text-ash hover:border-amber-lantern/50 hover:text-parchment"
                  }`}
                >
                  {mins}m
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ash">
            {isVi
              ? `Điều khoản rõ ràng: mỗi người hoàn thành 1 nhiệm vụ ≥ ${selectedMinutes}m + 1 câu phản tư trong 5 trên 7 ngày để nhận +${SHARED_QUEST_BONUS_XP} XP. Không phạt nếu bỏ lỡ.`
              : `Plain terms: complete a ${selectedMinutes}m+ quest and a 1-sentence reflection on 5 of 7 days together for +${SHARED_QUEST_BONUS_XP} XP. Zero penalty if missed.`}
          </p>
        </div>

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-2.5 text-xs text-crimson"
          >
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {canCancel && (
            <button
              type="button"
              disabled={creating}
              onClick={() => {
                setShowCreateFlow(false);
                setActionError(null);
              }}
              className="rounded-xl px-3.5 py-2 text-xs font-medium text-ash transition-colors hover:text-parchment"
            >
              {isVi ? "Đóng" : "Cancel"}
            </button>
          )}
          <button
            type="button"
            disabled={creating}
            onClick={handleCreateQuest}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90 disabled:opacity-55"
          >
            <Link2 className="h-3.5 w-3.5" />
            {creating
              ? isVi
                ? "Đang tạo liên kết..."
                : "Creating Link..."
              : isVi
              ? "Tạo liên kết mời"
              : "Create Invite Link"}
          </button>
        </div>
      </div>
    );
  }

  // Loading state (only when signed in and no cached state yet)
  if (loading && !sharedState && cloudEmail) {
    return (
      <TavernCard variant="surface" className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-xl bg-tavern-walnut" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-40 animate-pulse rounded bg-tavern-walnut" />
            <div className="h-2.5 w-64 animate-pulse rounded bg-tavern-walnut/70" />
          </div>
        </div>
      </TavernCard>
    );
  }

  const hasVisibleQuest =
    Boolean(quest) &&
    effectiveStatus !== null &&
    effectiveStatus !== "cancelled";

  // 1. NO ACTIVE / PENDING QUEST (OR GUEST, OR USER OPENED CREATE FLOW FROM COMPLETED/EXPIRED)
  if (!cloudEmail || !hasVisibleQuest || showCreateFlow) {
    return (
      <>
        <TavernCard variant="surface" className="p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
                <Users className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold text-parchment">
                  {isVi ? "Bắt đầu Nhiệm vụ Chung" : "Start a Shared Quest"}
                </h3>
                <p className="mt-0.5 text-xs text-ash">
                  {isVi
                    ? "Đồng hành 1-1 trong 7 ngày — 5 ngày cùng hoàn thành, trao đổi phản tư ẩn, không áp lực."
                    : "Quiet 1-on-1 accountability — 5 mutual days in 7, blind daily reflections, no penalties."}
                </p>
              </div>
            </div>

            {!showCreateFlow && (
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  if (!cloudEmail) {
                    setShowAuthModal(true);
                  } else {
                    setShowCreateFlow(true);
                  }
                }}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-lantern/40 bg-amber-lantern/12 px-3.5 py-2 text-xs font-semibold text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-tavern-surface"
              >
                <Users className="h-3.5 w-3.5" />
                {isVi ? "Mời bạn đồng hành" : "Start a Shared Quest"}
              </button>
            )}
          </div>

          {cloudEmail && showCreateFlow && renderCreateControls(true)}
        </TavernCard>

        {showAuthModal && (
          <ModalPortal
            onClose={() => setShowAuthModal(false)}
            ariaLabel={
              isVi
                ? "Đăng nhập để dùng Nhiệm vụ Chung"
                : "Sign in for Shared Quests"
            }
          >
            <TavernCard
              variant="elevated"
              className="eu-modal-enter my-auto w-full max-w-md bg-tavern-surface p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-lantern">
                    <Users className="h-3.5 w-3.5" />
                    {isVi ? "Nhiệm vụ Chung" : "Shared Quests"}
                  </p>
                  <h2 className="font-display mt-1 text-lg font-semibold text-parchment">
                    {isVi
                      ? "Cần tài khoản đồng bộ đám mây"
                      : "Synced Account Required"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ash">
                    {isVi
                      ? "Nhiệm vụ Chung đồng bộ tiến độ hàng ngày và phản tư giữa hai người. Đăng nhập hoặc tạo tài khoản miễn phí để bắt đầu — dữ liệu hiện tại của bạn sẽ được giữ nguyên."
                      : "Shared Quests sync daily progress and reflections between you and a partner. Sign in or create a free account to start — your local progress stays intact."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(false)}
                  aria-label={isVi ? "Đóng" : "Close"}
                  className="rounded-lg p-1 text-ash transition-colors hover:bg-tavern-walnut hover:text-parchment"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4">
                <AuthSyncPanel
                  compact
                  onAuthenticated={() => setShowAuthModal(false)}
                />
              </div>
            </TavernCard>
          </ModalPortal>
        )}
      </>
    );
  }

  // 2. PENDING STATE
  if (effectiveStatus === "pending" && quest) {
    const inviteUrl = buildInviteUrl(quest.invite_code);
    return (
      <TavernCard variant="surface" className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
              <Users className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-semibold text-parchment">
                  {isVi ? "Nhiệm vụ Chung" : "Shared Quest"}
                </h3>
                <span className="rounded-full border border-amber-lantern/35 bg-amber-lantern/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-lantern">
                  {isVi ? "Đang chờ bạn đồng hành" : "Pending Invite"}
                </span>
              </div>
              <p className="mt-1 text-xs text-ash">
                {isVi
                  ? `Nhiệm vụ ≥ ${quest.min_minutes}m + 1 câu phản tư trong ${quest.target_days} trên 7 ngày.`
                  : `${quest.min_minutes}m quest + 1-sentence reflection on ${quest.target_days} of 7 days.`}
              </p>
            </div>
          </div>

          {renderSecondaryMenu(
            isVi ? "Rời / Hủy nhiệm vụ" : "Leave / Cancel Quest"
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-tavern-border bg-tavern-bg px-3 py-2">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-ash" />
            <input
              type="text"
              readOnly
              value={inviteUrl}
              onFocus={(e) => e.currentTarget.select()}
              aria-label={isVi ? "Liên kết mời" : "Invite link"}
              className="w-full min-w-0 bg-transparent font-mono text-xs text-parchment focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => handleCopyInvite(quest.invite_code)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90"
          >
            {copiedKey === "invite" ? (
              <>
                <Check className="h-3.5 w-3.5" />
                {isVi ? "Đã sao chép!" : "Copied!"}
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                {isVi ? "Sao chép liên kết" : "Copy Link"}
              </>
            )}
          </button>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-2.5 text-xs text-crimson"
          >
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}
      </TavernCard>
    );
  }

  // 3. COMPLETED STATE
  if (effectiveStatus === "completed" && quest && sharedState) {
    return (
      <TavernCard variant="amber" className="p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-lantern">
                <Trophy className="h-3.5 w-3.5" />
                {isVi ? "Hoàn thành Nhiệm vụ Chung" : "Shared Quest Complete"}
              </span>
              <span className="font-mono-num tabular-nums inline-flex items-center gap-1 rounded-full border border-verdant/35 bg-verdant/12 px-2.5 py-0.5 text-[10px] font-semibold text-verdant">
                <Sparkles className="h-3 w-3" />
                {isVi
                  ? `Đã mở khóa Thành tựu (+${SHARED_QUEST_BONUS_XP} XP)`
                  : `Achievement Unlocked (+${SHARED_QUEST_BONUS_XP} XP)`}
              </span>
            </div>

            <h3 className="font-display text-base font-semibold text-parchment">
              {isVi
                ? `Hoàn thành ${quest.target_days}/${quest.target_days} Ngày Đồng Hành`
                : `${quest.target_days}/${quest.target_days} Mutual Days Completed`}
            </h3>
            <p className="text-xs text-ash">
              {isVi
                ? `Cùng với ${partnerLabel} • Nhiệm vụ ${quest.min_minutes}m mỗi ngày`
                : `With ${partnerLabel} • ${quest.min_minutes}m qualifying quests`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setShowCreateFlow(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2.5 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90"
          >
            <Users className="h-3.5 w-3.5" />
            {isVi ? "Tiếp tục tuần tới" : "Run it back next week"}
          </button>
        </div>
      </TavernCard>
    );
  }

  // 4. EXPIRED STATE
  if (effectiveStatus === "expired" && quest && sharedState) {
    return (
      <TavernCard variant="surface" className="p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tavern-walnut text-ash">
              <Users className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold text-parchment">
                {isVi
                  ? `Nhiệm vụ Chung cùng ${partnerLabel}`
                  : `Shared Quest with ${partnerLabel}`}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-ash">
                {isVi
                  ? `Kết thúc ở ${sharedState.mutual_days}/${quest.target_days} Ngày — không ảnh hưởng đến XP cá nhân hay chuỗi ngày của bạn.`
                  : `Ended at ${sharedState.mutual_days}/${quest.target_days} Days — no penalty to your personal XP or streaks.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setShowCreateFlow(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-lantern/40 bg-amber-lantern/12 px-3.5 py-2 text-xs font-semibold text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-tavern-surface"
          >
            <Users className="h-3.5 w-3.5" />
            {isVi ? "Bắt đầu Nhiệm vụ Chung mới" : "Start a new Shared Quest"}
          </button>
        </div>
      </TavernCard>
    );
  }

  // 5. ACTIVE STATE
  if (!quest || !sharedState) return null;

  const targetDays = Math.max(1, quest.target_days || DEFAULT_TARGET_DAYS);
  const mutualDays = Math.min(targetDays, Math.max(0, sharedState.mutual_days));
  const mutualRatio = Math.max(0, Math.min(1, mutualDays / targetDays));
  const remainingDays = getRemainingDays(quest.end_date, effectiveTodayKey);

  const myDone = sharedState.my_completed_today;
  const partnerDone = sharedState.partner_completed_today;
  const partnerReflectionUnlocked =
    myDone && partnerDone && Boolean(sharedState.partner_reflection);

  return (
    <TavernCard variant="surface" className="p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm font-semibold text-parchment">
                <span className="font-mono-num tabular-nums">
                  {mutualDays} / {targetDays}
                </span>{" "}
                {isVi ? "ngày đồng hành" : "mutual days"}
              </h3>
              <span className="font-mono-num tabular-nums inline-flex items-center gap-1 rounded-full border border-tavern-border bg-tavern-bg px-2.5 py-0.5 text-[11px] text-ash">
                <Clock className="h-3 w-3 text-amber-lantern" />
                {isVi
                  ? `Còn ${remainingDays} ngày`
                  : `${remainingDays}d left`}
              </span>
            </div>
            <p className="text-[11px] text-ash">
              {isVi
                ? `Cùng ${partnerLabel} • Tối thiểu ${quest.min_minutes}m mỗi ngày`
                : `With ${partnerLabel} • ${quest.min_minutes}m qualifying quest`}
            </p>
          </div>
        </div>

        {renderSecondaryMenu(isVi ? "Rời nhiệm vụ" : "Leave Quest")}
      </div>

      {/* Masked GPU Progress Bar */}
      <div
        role="progressbar"
        aria-label={
          isVi ? "Tiến độ Nhiệm vụ Chung" : "Shared Quest mutual progress"
        }
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(mutualRatio * 100)}
        className="eu-progress-track mt-3.5 h-1.5 w-full"
      >
        <div
          className={`eu-progress-fill ${
            mutualRatio >= 1 ? "eu-progress-fill--verdant" : ""
          }`.trim()}
          style={{ "--progress-ratio": mutualRatio } as React.CSSProperties}
        />
      </div>

      {/* Side-by-side Today Status Slots */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {/* YOU SLOT */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-3.5 ${
            myDone
              ? "border-verdant/30 bg-verdant/[0.06]"
              : "border-tavern-border bg-tavern-bg"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-parchment">
                {isVi ? "Bạn" : "You"}
              </span>
              {myDone ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-verdant">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isVi ? "Đã hoàn thành" : "Logged"}
                </span>
              ) : (
                <span className="text-[11px] text-ash">
                  {isVi ? "Hôm nay" : "Today"}
                </span>
              )}
            </div>

            {myDone ? (
              <div className="mt-2 space-y-1">
                {sharedState.my_today_log?.reflection_text && (
                  <p className="text-xs leading-relaxed text-parchment/90">
                    &ldquo;{sharedState.my_today_log.reflection_text}&rdquo;
                  </p>
                )}
                {sharedState.my_today_log?.quest_title && (
                  <p className="text-[11px] text-ash">
                    {sharedState.my_today_log.quest_title}
                    {typeof sharedState.my_today_log.minutes_focused === "number" && (
                      <span className="font-mono-num tabular-nums">
                        {" "}
                        · {sharedState.my_today_log.minutes_focused}m
                      </span>
                    )}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-ash">
                {isVi
                  ? `Hoàn thành một Nhiệm vụ ≥ ${quest.min_minutes}m hôm nay.`
                  : `Complete a ${quest.min_minutes}m Quest today.`}
              </p>
            )}
          </div>

          {!myDone && qualifyingQuestToday && onOpenManualLog && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => onOpenManualLog(qualifyingQuestToday)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-lantern/40 bg-amber-lantern/12 px-2.5 py-1.5 text-[11px] font-semibold text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-tavern-surface"
              >
                <Send className="h-3 w-3" />
                {isVi ? "Ghi phản tư" : "Log reflection"}
              </button>
            </div>
          )}
        </div>

        {/* PARTNER SLOT */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-3.5 ${
            partnerReflectionUnlocked
              ? "border-verdant/30 bg-verdant/[0.06]"
              : partnerDone
              ? "border-amber-lantern/30 bg-amber-lantern/[0.05]"
              : "border-tavern-border bg-tavern-bg"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-parchment">
                {partnerLabel}
              </span>
              {partnerDone ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-verdant">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isVi ? "Đã ghi nhận hôm nay" : "Logged today"}
                </span>
              ) : (
                <span className="shrink-0 text-[11px] text-ash">
                  {isVi ? "Đang chờ" : "Pending"}
                </span>
              )}
            </div>

            {partnerReflectionUnlocked ? (
              <div className="mt-2 space-y-1">
                <p className="text-xs leading-relaxed text-parchment/90">
                  &ldquo;{sharedState.partner_reflection}&rdquo;
                </p>
                {sharedState.partner_quest_title && (
                  <p className="text-[11px] text-ash">
                    {sharedState.partner_quest_title}
                    {typeof sharedState.partner_minutes === "number" && (
                      <span className="font-mono-num tabular-nums">
                        {" "}
                        · {sharedState.partner_minutes}m
                      </span>
                    )}
                  </p>
                )}
              </div>
            ) : partnerDone ? (
              <div className="mt-2 space-y-1.5">
                <p
                  aria-hidden="true"
                  className="select-none text-xs leading-relaxed text-parchment/70 blur-[5px]"
                >
                  {isVi
                    ? "Đã hoàn thành phiên tập trung sâu hôm nay và chốt xong mục tiêu chính."
                    : "Wrapped up a focused deep work session and shipped today's core milestone."}
                </p>
                <p className="inline-flex items-center gap-1.5 text-[11px] text-amber-lantern">
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>
                    {isVi
                      ? "Ghi nhận nhiệm vụ đủ điều kiện hôm nay để mở khóa"
                      : "Log your qualifying quest today to unlock"}
                  </span>
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-ash">
                {isVi
                  ? `Đang chờ ${partnerLabel}`
                  : `Waiting on ${partnerLabel}`}
              </p>
            )}
          </div>

          {!partnerDone && (
            <div className="mt-3">
              <button
                type="button"
                onClick={handleCopyNudge}
                className="inline-flex items-center gap-1.5 rounded-lg border border-tavern-border bg-tavern-surface px-2.5 py-1.5 text-[11px] font-medium text-ash transition-colors hover:border-amber-lantern/50 hover:text-parchment"
              >
                {copiedKey === "nudge" ? (
                  <>
                    <Check className="h-3 w-3 text-verdant" />
                    <span className="text-verdant">
                      {isVi ? "Đã sao chép lời nhắc!" : "Reminder copied!"}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>
                      {isVi ? "Sao chép liên kết nhắc nhở" : "Copy reminder link"}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-2.5 text-xs text-crimson"
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
    </TavernCard>
  );
});
