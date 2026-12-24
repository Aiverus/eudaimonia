"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Cloud,
  Compass,
  Crown,
  ExternalLink,
  HardDrive,
  Image as ImageIcon,
  ImageOff,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { Quest, QuestType, Skill } from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import {
  formatBytes,
  getLocalProofObjectUrl,
  getQuotaBytesForTier,
  isCloudProofPath,
  isIdbProofRef,
} from "@/lib/storage/proofMedia";
import {
  fetchCloudStorageQuota,
  getSignedProofImageUrl,
  type CloudStorageQuota,
} from "@/lib/storage/supabase";
import { TavernCard } from "@/components/ui/TavernCard";

export type ChronicleFilter = "all" | "daily" | "milestones" | "media";

const HTTP_URL_RE = /^https?:\/\//i;
const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const QUEST_TYPE_PRIORITY: Record<QuestType, number> = {
  boss: 5,
  weekly: 4,
  punishment: 3,
  daily: 2,
  side: 1,
};

export function isValidExternalProofUrl(raw?: string): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!HTTP_URL_RE.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isRenderableImageUrl(raw?: string): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  return (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  );
}

export function isCloudStorageImagePath(raw?: string): boolean {
  return isCloudProofPath(raw);
}

export function isShippedProofQuest(quest: Quest): boolean {
  if (quest.status !== "completed") return false;
  return Boolean(
    quest.proofText?.trim() ||
      isValidExternalProofUrl(quest.proofUrl) ||
      quest.proofImageDataUrl?.trim() ||
      quest.proofOutcomeMetric?.trim() ||
      quest.proofReflection?.trim()
  );
}

export function getShippedProofQuests(quests: Quest[]): Quest[] {
  return quests.filter(isShippedProofQuest);
}

function formatLinkLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./i, "");
    const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
    const combined = `${host}${path}`;
    return combined.length > 46 ? `${combined.slice(0, 43)}...` : combined;
  } catch {
    return rawUrl.trim();
  }
}

function formatCalendarDateLabel(
  dayKey: string,
  currentDayKey: string,
  lang: "en" | "vi"
): string {
  if (dayKey === currentDayKey) {
    return lang === "vi" ? "Hôm nay" : "Today";
  }

  const match = DATE_KEY_RE.exec(dayKey);
  if (!match) return dayKey;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Construct local Date without UTC date-string parsing shifts
  const localDate = new Date(year, month - 1, day);
  if (Number.isNaN(localDate.getTime())) return dayKey;

  try {
    return new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(localDate);
  } catch {
    return dayKey;
  }
}

interface ChronicleProofImageProps {
  refValue: string;
  alt: string;
  bytes?: number;
  isVi: boolean;
  isConfirmingDelete: boolean;
  isDeleting: boolean;
  deleteError?: string | null;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}

const ChronicleProofImage = React.memo(function ChronicleProofImage({
  refValue,
  alt,
  bytes,
  isVi,
  isConfirmingDelete,
  isDeleting,
  deleteError,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: ChronicleProofImageProps) {
  const trimmed = refValue.trim();
  const isIdb = isIdbProofRef(trimmed);
  const isCloud = isCloudProofPath(trimmed);
  const isDirect = isRenderableImageUrl(trimmed);

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(
    isDirect ? trimmed : null
  );
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">(
    isDirect ? "ready" : "loading"
  );

  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;

    if (isDirect) {
      setResolvedUrl(trimmed);
      setStatus("ready");
      return;
    }

    setResolvedUrl(null);
    setStatus("loading");

    if (isIdb) {
      void getLocalProofObjectUrl(trimmed).then((url) => {
        if (!active) {
          if (url && url.startsWith("blob:")) {
            URL.revokeObjectURL(url);
          }
          return;
        }
        if (url) {
          createdBlobUrl = url;
          setResolvedUrl(url);
          setStatus("ready");
        } else {
          setStatus("missing");
        }
      });
    } else if (isCloud) {
      void getSignedProofImageUrl(trimmed).then((url) => {
        if (!active) return;
        if (url) {
          setResolvedUrl(url);
          setStatus("ready");
        } else {
          setStatus("error");
        }
      });
    } else {
      setStatus("error");
    }

    return () => {
      active = false;
      if (createdBlobUrl && createdBlobUrl.startsWith("blob:")) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [trimmed, isDirect, isIdb, isCloud]);

  const sourceLabel = isIdb
    ? isVi
      ? "Ảnh cục bộ"
      : "Local proof"
    : isCloud
    ? isVi
      ? "Ảnh đám mây"
      : "Cloud proof"
    : isVi
    ? "Ảnh minh chứng"
    : "Submitted proof";

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-tavern-border bg-tavern-bg/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-tavern-border/60 px-3 py-1.5 text-[11px] text-ash">
        <div className="flex items-center gap-1.5 min-w-0">
          {isCloud ? (
            <Cloud className="h-3 w-3 shrink-0 text-amber-lantern/80" />
          ) : isIdb ? (
            <HardDrive className="h-3 w-3 shrink-0 text-amber-lantern/80" />
          ) : (
            <ImageIcon className="h-3 w-3 shrink-0 text-amber-lantern/80" />
          )}
          <span className="truncate">{sourceLabel}</span>
          {typeof bytes === "number" && bytes > 0 && (
            <span className="font-mono-num rounded-full border border-tavern-border/80 bg-tavern-walnut/70 px-1.5 py-0.2 text-[10px] text-ash tabular-nums">
              {formatBytes(bytes)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isConfirmingDelete ? (
            <>
              <span className="text-[11px] text-crimson">
                {isVi ? "Xóa ảnh?" : "Remove?"}
              </span>
              <button
                type="button"
                disabled={isDeleting}
                onClick={onConfirmDelete}
                className="inline-flex items-center gap-1 rounded-md border border-crimson/45 bg-crimson/15 px-2 py-0.5 text-[11px] font-medium text-crimson transition-colors hover:bg-crimson/25 disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                <span>{isVi ? "Xác nhận" : "Confirm"}</span>
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={onCancelDelete}
                aria-label={isVi ? "Hủy xóa ảnh" : "Cancel remove image"}
                className="inline-flex items-center rounded-md border border-tavern-border px-1.5 py-0.5 text-[11px] text-ash transition-colors hover:text-parchment disabled:opacity-50"
              >
                <X className="h-3 w-3" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRequestDelete}
              title={isVi ? "Xóa ảnh minh chứng" : "Remove image"}
              aria-label={isVi ? "Xóa ảnh" : "Remove image"}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-ash/85 transition-colors hover:bg-crimson/10 hover:text-crimson"
            >
              <Trash2 className="h-3 w-3" />
              <span className="hidden sm:inline">
                {isVi ? "Xóa ảnh" : "Remove image"}
              </span>
            </button>
          )}
        </div>
      </div>

      {deleteError && (
        <div className="border-b border-crimson/30 bg-crimson/10 px-3 py-1.5 text-[11px] text-crimson">
          {deleteError}
        </div>
      )}

      <div className="p-2.5">
        {status === "loading" && (
          <div className="flex h-28 w-full animate-pulse items-center justify-center rounded-lg border border-tavern-border/50 bg-tavern-walnut/40 text-xs text-ash">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-lantern/80" />
              <span>{isVi ? "Đang tải ảnh minh chứng..." : "Loading proof image..."}</span>
            </span>
          </div>
        )}

        {status === "ready" && resolvedUrl && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={resolvedUrl}
            alt={alt}
            loading="lazy"
            onError={() => setStatus(isIdb ? "missing" : "error")}
            className="max-h-64 w-auto rounded-lg object-contain"
          />
        )}

        {status === "missing" && (
          <div className="inline-flex items-center gap-2 rounded-full border border-tavern-border bg-tavern-walnut/70 px-3 py-1.5 text-[11px] text-ash">
            <ImageOff className="h-3.5 w-3.5 shrink-0 text-ash/80" />
            <span>
              {isVi
                ? "Ảnh cục bộ đã bị xóa khỏi bộ nhớ đệm thiết bị"
                : "Local image cleared from device cache"}
            </span>
          </div>
        )}

        {status === "error" && (
          <div className="inline-flex items-center gap-2 rounded-full border border-tavern-border bg-tavern-walnut/70 px-3 py-1.5 text-[11px] text-ash">
            <ImageOff className="h-3.5 w-3.5 shrink-0 text-ash/80" />
            <span>
              {isCloud
                ? isVi
                  ? "Không thể tải ảnh đám mây ngay lúc này"
                  : "Cloud image unavailable right now"
                : isVi
                ? "Không thể hiển thị ảnh minh chứng"
                : "Proof image could not be loaded"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
});

interface ChronicleViewProps {
  quests: Quest[];
  skills: Skill[];
  currentDayKey: string;
}

export const ChronicleView = React.memo(function ChronicleView({
  quests,
  skills,
  currentDayKey,
}: ChronicleViewProps) {
  const { state, cloudEmail, removeQuestProofImage } = useGame();
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const [filter, setFilter] = useState<ChronicleFilter>("all");
  const [quota, setQuota] = useState<CloudStorageQuota | null>(null);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [confirmDeleteQuestId, setConfirmDeleteQuestId] = useState<string | null>(null);
  const [deletingQuestId, setDeletingQuestId] = useState<string | null>(null);
  const [deleteErrorByQuest, setDeleteErrorByQuest] = useState<Record<string, string>>({});

  const refreshQuota = useCallback(async () => {
    if (!cloudEmail) {
      setQuota(null);
      return;
    }
    setLoadingQuota(true);
    try {
      const res = await fetchCloudStorageQuota();
      if (res) {
        setQuota(res);
      }
    } finally {
      setLoadingQuota(false);
    }
  }, [cloudEmail]);

  useEffect(() => {
    if (!cloudEmail) {
      setQuota(null);
      return;
    }
    void refreshQuota();
  }, [cloudEmail, refreshQuota]);

  const handleConfirmDeleteImage = useCallback(
    async (questId: string) => {
      setDeletingQuestId(questId);
      setDeleteErrorByQuest((prev) => {
        if (!prev[questId]) return prev;
        const next = { ...prev };
        delete next[questId];
        return next;
      });
      try {
        const res = await removeQuestProofImage(questId);
        if (!res.ok) {
          setDeleteErrorByQuest((prev) => ({
            ...prev,
            [questId]:
              res.error ||
              (isVi
                ? "Không thể xóa ảnh minh chứng. Vui lòng thử lại."
                : "Could not remove proof image. Please try again."),
          }));
          return;
        }
        setConfirmDeleteQuestId(null);
        if (cloudEmail) {
          void refreshQuota();
        }
      } finally {
        setDeletingQuestId(null);
      }
    },
    [cloudEmail, isVi, refreshQuota, removeQuestProofImage]
  );

  const copy = useMemo(
    () =>
      isVi
        ? {
            filters: {
              all: "Tất cả",
              daily: "Hàng ngày",
              milestones: "Cột mốc & Tuần",
              media: "Liên kết & Ảnh",
            },
            questTypes: {
              daily: "Hàng ngày",
              weekly: "Thử thách tuần",
              boss: "Cột mốc 90 ngày",
              punishment: "Phục hồi",
              side: "Nhiệm vụ thêm",
            } satisfies Record<QuestType, string>,
            roles: {
              strength_core: "Thế mạnh cốt lõi",
              growth_edge: "Vùng phát triển",
            },
            outcomeLabel: "Kết quả đo được",
            reflectionLabel: "Chiêm nghiệm",
            cloudImageSaved: "Ảnh đã lưu trên đám mây",
            imageAlt: "Ảnh minh chứng hoàn thành",
            proofLinkTitle: "Mở liên kết minh chứng",
            entriesCount: (count: number) => `${count} thành quả`,
            emptyAllTitle: "Nhật ký thành quả của bạn đang chờ trang đầu tiên",
            emptyAllBody:
              "Mỗi khi bạn gửi minh chứng cho nhiệm vụ hằng ngày, thử thách tuần hay cột mốc 90 ngày, tất cả sẽ được lưu thành dòng thời gian rõ ràng tại đây.",
            emptyFilterTitle: "Chưa có thành quả nào trong mục lọc này",
            emptyFilterBody:
              "Thử chuyển sang bộ lọc khác hoặc xem toàn bộ nhật ký thành quả đã hoàn thành.",
            showAll: "Xem tất cả",
          }
        : {
            filters: {
              all: "All",
              daily: "Daily",
              milestones: "Milestones",
              media: "Links & Media",
            },
            questTypes: {
              daily: "Daily",
              weekly: "Weekly Stretch",
              boss: "90-Day Milestone",
              punishment: "Recovery",
              side: "Extra",
            } satisfies Record<QuestType, string>,
            roles: {
              strength_core: "Core Strength",
              growth_edge: "Growth Edge",
            },
            outcomeLabel: "Measured outcome",
            reflectionLabel: "Reflection",
            cloudImageSaved: "Cloud image saved",
            imageAlt: "Submitted proof preview",
            proofLinkTitle: "Open submitted proof link",
            entriesCount: (count: number) =>
              count === 1 ? "1 entry" : `${count} entries`,
            emptyAllTitle: "Your Chronicle is ready for its first entry",
            emptyAllBody:
              "Every daily proof, weekly stretch outcome, 90-day milestone deliverable, and recovery win you submit will build your tangible record of shipped work here.",
            emptyFilterTitle: "No shipped proofs match this filter yet",
            emptyFilterBody:
              "Try switching to another filter or view your complete proof-of-work timeline.",
            showAll: "Show all proofs",
          },
    [isVi]
  );

  const skillById = useMemo(() => {
    const map = new Map<string, Skill>();
    for (const skill of skills) {
      map.set(skill.id, skill);
    }
    return map;
  }, [skills]);

  const shippedQuests = useMemo(() => getShippedProofQuests(quests), [quests]);
  const hasGuestIdbImages = useMemo(
    () =>
      !cloudEmail &&
      shippedQuests.some((q) => isIdbProofRef(q.proofImageDataUrl)),
    [cloudEmail, shippedQuests]
  );

  const effectiveQuota: CloudStorageQuota | null = useMemo(() => {
    if (!cloudEmail) return null;
    if (quota) return quota;
    const planTier = state?.planTier === "pro" ? "pro" : "free";
    return {
      usedBytes: Math.max(0, state?.storageUsedBytes ?? 0),
      quotaBytes: getQuotaBytesForTier(planTier),
      planTier,
    };
  }, [cloudEmail, quota, state?.planTier, state?.storageUsedBytes]);

  const quotaRatio = useMemo(() => {
    if (!effectiveQuota || effectiveQuota.quotaBytes <= 0) return 0;
    return Math.min(1, Math.max(0, effectiveQuota.usedBytes / effectiveQuota.quotaBytes));
  }, [effectiveQuota]);
  const quotaPercent = Math.round(quotaRatio * 100);
  const isFreeQuota = effectiveQuota ? effectiveQuota.planTier !== "pro" : false;
  const isQuotaWarning = isFreeQuota && quotaRatio >= 0.8 && quotaRatio < 1;
  const isQuotaFull = isFreeQuota && quotaRatio >= 1;

  const filterCounts = useMemo(() => {
    let daily = 0;
    let milestones = 0;
    let media = 0;
    for (const q of shippedQuests) {
      if (q.type === "daily") daily += 1;
      if (q.type === "weekly" || q.type === "boss") milestones += 1;
      if (isValidExternalProofUrl(q.proofUrl) || Boolean(q.proofImageDataUrl?.trim())) {
        media += 1;
      }
    }
    return {
      all: shippedQuests.length,
      daily,
      milestones,
      media,
    };
  }, [shippedQuests]);

  const filteredQuests = useMemo(() => {
    return shippedQuests.filter((q) => {
      if (filter === "daily") return q.type === "daily";
      if (filter === "milestones") return q.type === "weekly" || q.type === "boss";
      if (filter === "media") {
        return isValidExternalProofUrl(q.proofUrl) || Boolean(q.proofImageDataUrl?.trim());
      }
      return true;
    });
  }, [shippedQuests, filter]);

  // Group strictly by local calendar date `quest.dueDate` (YYYY-MM-DD), newest date first
  const groupedByDate = useMemo(() => {
    const groups = new Map<string, Quest[]>();
    for (const quest of filteredQuests) {
      const dateKey = quest.dueDate || currentDayKey;
      const bucket = groups.get(dateKey);
      if (bucket) {
        bucket.push(quest);
      } else {
        groups.set(dateKey, [quest]);
      }
    }

    return Array.from(groups.entries())
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([dateKey, items]) => ({
        dateKey,
        items: [...items].sort((a, b) => {
          const timeA = a.completedAt ?? a.createdAt ?? "";
          const timeB = b.completedAt ?? b.createdAt ?? "";
          const timeDiff = timeB.localeCompare(timeA);
          if (timeDiff !== 0) return timeDiff;
          return QUEST_TYPE_PRIORITY[b.type] - QUEST_TYPE_PRIORITY[a.type];
        }),
      }));
  }, [filteredQuests, currentDayKey]);

  const filterOptions: Array<{ id: ChronicleFilter; label: string; count: number }> = [
    { id: "all", label: copy.filters.all, count: filterCounts.all },
    { id: "daily", label: copy.filters.daily, count: filterCounts.daily },
    { id: "milestones", label: copy.filters.milestones, count: filterCounts.milestones },
    { id: "media", label: copy.filters.media, count: filterCounts.media },
  ];

  return (
    <div className="space-y-5">
      {/* Cloud Storage Quota Meter (Authenticated Users) */}
      {cloudEmail && effectiveQuota && (
        <TavernCard
          variant={isQuotaFull ? "crimson" : isQuotaWarning ? "amber" : "surface"}
          className="p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cloud
                className={`h-4 w-4 shrink-0 ${
                  isQuotaFull
                    ? "text-crimson"
                    : isQuotaWarning
                    ? "text-amber-lantern"
                    : "text-amber-lantern/85"
                }`}
              />
              <span className="text-xs font-semibold text-parchment">
                {isVi ? "Dung lượng ảnh đám mây" : "Cloud Proof Storage"}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                  effectiveQuota.planTier === "pro"
                    ? "border-gold/40 bg-gold/12 text-gold"
                    : "border-tavern-border bg-tavern-walnut/80 text-ash"
                }`}
              >
                {effectiveQuota.planTier === "pro" ? "Pro · 500 MB" : "Free · 25 MB"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {loadingQuota && (
                <Loader2 className="h-3 w-3 animate-spin text-ash" />
              )}
              <span
                className={`font-mono-num text-xs font-medium tabular-nums ${
                  isQuotaFull
                    ? "text-crimson"
                    : isQuotaWarning
                    ? "text-amber-lantern"
                    : "text-parchment/90"
                }`}
              >
                {isVi
                  ? `Đã dùng ${formatBytes(effectiveQuota.usedBytes)} / ${formatBytes(
                      effectiveQuota.quotaBytes
                    )}`
                  : `${formatBytes(effectiveQuota.usedBytes)} / ${formatBytes(
                      effectiveQuota.quotaBytes
                    )} used`}
              </span>
            </div>
          </div>

          <div
            role="progressbar"
            aria-label={
              isVi
                ? "Dung lượng ảnh đám mây đã sử dụng"
                : "Cloud proof storage used"
            }
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={quotaPercent}
            className="eu-progress-track mt-2.5 h-1.5 w-full"
          >
            <div
              className={`eu-progress-fill ${
                isQuotaFull
                  ? "eu-progress-fill--crimson"
                  : isQuotaWarning
                  ? "eu-progress-fill--rusty"
                  : ""
              }`.trim()}
              style={{ "--progress-ratio": quotaRatio } as React.CSSProperties}
            />
          </div>

          {(isQuotaWarning || isQuotaFull) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-tavern-border/60 pt-2.5 text-[11px]">
              <div className="flex items-center gap-1.5 text-parchment/90">
                <AlertTriangle
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isQuotaFull ? "text-crimson" : "text-amber-lantern"
                  }`}
                />
                <span>
                  {isVi
                    ? "Xóa các ảnh minh chứng cũ bên dưới để giải phóng dung lượng."
                    : "Delete older proof images below to free space."}
                </span>
              </div>
              <Link
                href="/calibration"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-lantern/45 bg-amber-lantern/15 px-2.5 py-1 text-[11px] font-semibold text-amber-lantern transition-colors hover:bg-amber-lantern/25"
              >
                <Crown className="h-3 w-3" />
                <span>
                  {isVi ? "Nâng cấp Pro (500 MB)" : "Upgrade to Pro (500 MB)"}
                </span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          )}
        </TavernCard>
      )}

      {/* Guest Mode Local Image Notice */}
      {hasGuestIdbImages && (
        <div className="flex items-center gap-2 rounded-xl border border-tavern-border bg-tavern-surface/80 px-3.5 py-2 text-[11px] text-ash">
          <HardDrive className="h-3.5 w-3.5 shrink-0 text-amber-lantern/80" />
          <span>
            {isVi
              ? "Ảnh minh chứng cục bộ chỉ lưu trên thiết bị này cho đến khi bạn đăng nhập đồng bộ."
              : "Local proof images stay on this device until you sign in to sync."}
          </span>
        </div>
      )}

      {/* Filter Pills */}
      <div
        role="group"
        aria-label={isVi ? "Lọc nhật ký thành quả" : "Filter chronicle entries"}
        className="flex flex-wrap items-center gap-2"
      >
        {filterOptions.map((option) => {
          const isActive = filter === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setFilter(option.id)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "border-amber-lantern/60 bg-amber-lantern/15 text-amber-lantern"
                  : "border-tavern-border bg-tavern-surface text-ash hover:border-amber-lantern/30 hover:text-parchment"
              }`}
            >
              <span>{option.label}</span>
              <span
                className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                  isActive
                    ? "bg-amber-lantern/20 text-amber-lantern"
                    : "bg-tavern-walnut text-ash"
                }`}
              >
                {option.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {groupedByDate.length === 0 ? (
        <TavernCard variant="surface" className="p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-lantern/25 bg-amber-lantern/10 text-amber-lantern">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="font-display mt-4 text-base font-semibold text-parchment">
            {shippedQuests.length === 0 ? copy.emptyAllTitle : copy.emptyFilterTitle}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ash">
            {shippedQuests.length === 0 ? copy.emptyAllBody : copy.emptyFilterBody}
          </p>
          {shippedQuests.length > 0 && filter !== "all" && (
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-amber-lantern/40 bg-amber-lantern/15 px-4 py-2 text-xs font-medium text-amber-lantern transition-colors hover:bg-amber-lantern/20"
            >
              {copy.showAll}
            </button>
          )}
        </TavernCard>
      ) : (
        /* Chronological Timeline Grouped by Local Calendar Date */
        <div className="space-y-6">
          {groupedByDate.map((group) => {
            const formattedDate = formatCalendarDateLabel(
              group.dateKey,
              currentDayKey,
              lang
            );
            const isToday = group.dateKey === currentDayKey;

            return (
              <section key={group.dateKey} className="space-y-3">
                {/* Date Group Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg border ${
                        isToday
                          ? "border-amber-lantern/50 bg-amber-lantern/15 text-amber-lantern"
                          : "border-tavern-border bg-tavern-surface text-ash"
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                    </span>
                    <h2 className="font-display text-sm font-semibold text-parchment">
                      {formattedDate}
                    </h2>
                    <span className="font-mono-num text-[11px] text-ash tabular-nums">
                      {group.dateKey}
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] text-ash tabular-nums">
                    {copy.entriesCount(group.items.length)}
                  </span>
                </div>

                {/* Timeline Rail & Cards */}
                <div className="relative space-y-3 border-l border-tavern-border/80 pl-4 sm:pl-5">
                  {group.items.map((quest) => {
                    const skill = skillById.get(quest.skillId);
                    const hasValidUrl = isValidExternalProofUrl(quest.proofUrl);
                    const proofImageRef = quest.proofImageDataUrl?.trim() || "";
                    const hasProofImage = Boolean(proofImageRef);

                    const cardVariant =
                      quest.type === "boss"
                        ? "amber"
                        : quest.type === "punishment"
                        ? "crimson"
                        : "elevated";

                    const typeBadge = getQuestTypeBadgeStyle(quest.type);

                    return (
                      <div key={quest.id} className="relative">
                        {/* Timeline Node Dot */}
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[21px] top-5 h-2.5 w-2.5 rounded-full border-2 border-tavern-bg sm:-left-[25px] ${typeBadge.dotClass}`}
                        />

                        <TavernCard variant={cardVariant} className="p-4 sm:p-5">
                          {/* Top Metadata Row */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {/* Quest Type Badge */}
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${typeBadge.pillClass}`}
                              >
                                {typeBadge.icon}
                                <span>{copy.questTypes[quest.type]}</span>
                              </span>

                              {/* Skill Name */}
                              {skill && (
                                <span className="inline-flex items-center rounded-full border border-tavern-border bg-tavern-walnut/75 px-2.5 py-0.5 text-[11px] text-parchment/90">
                                  {skill.name}
                                </span>
                              )}

                              {/* Optional Core Strength / Growth Edge Role Badge */}
                              {quest.questRole === "strength_core" && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-gold/35 bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-gold">
                                  <Sparkles className="h-3 w-3" />
                                  <span>{copy.roles.strength_core}</span>
                                </span>
                              )}
                              {quest.questRole === "growth_edge" && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-verdant/35 bg-verdant/10 px-2.5 py-0.5 text-[11px] font-medium text-verdant">
                                  <Compass className="h-3 w-3" />
                                  <span>{copy.roles.growth_edge}</span>
                                </span>
                              )}
                            </div>

                            {/* +XP Badge */}
                            <span className="font-mono-num inline-flex items-center rounded-full border border-verdant/30 bg-verdant/10 px-2.5 py-0.5 text-[11px] font-semibold text-verdant tabular-nums">
                              +{quest.xpReward} XP
                            </span>
                          </div>

                          {/* Quest Title */}
                          <h3 className="font-display mt-2.5 text-sm font-semibold leading-snug text-parchment sm:text-base">
                            {quest.title}
                          </h3>

                          {/* Submitted Proof Text */}
                          {quest.proofText?.trim() && (
                            <blockquote className="mt-2.5 rounded-xl border border-tavern-border/70 border-l-2 border-l-amber-lantern/60 bg-tavern-walnut/60 px-3.5 py-2.5 text-xs leading-relaxed text-parchment/90 whitespace-pre-line">
                              &ldquo;{quest.proofText.trim()}&rdquo;
                            </blockquote>
                          )}

                          {/* Measurable Outcome & Reflection */}
                          {(quest.proofOutcomeMetric?.trim() ||
                            quest.proofReflection?.trim()) && (
                            <div className="mt-3 space-y-2">
                              {quest.proofOutcomeMetric?.trim() && (
                                <div className="flex items-start gap-2 rounded-xl border border-tavern-border/60 bg-tavern-bg/70 px-3 py-2 text-xs">
                                  <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-lantern" />
                                  <div className="min-w-0">
                                    <span className="font-medium text-amber-lantern">
                                      {copy.outcomeLabel}:{" "}
                                    </span>
                                    <span className="text-parchment/90">
                                      {quest.proofOutcomeMetric.trim()}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {quest.proofReflection?.trim() && (
                                <div className="flex items-start gap-2 rounded-xl border border-tavern-border/60 bg-tavern-bg/70 px-3 py-2 text-xs">
                                  <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ash" />
                                  <div className="min-w-0">
                                    <span className="font-medium text-ash">
                                      {copy.reflectionLabel}:{" "}
                                    </span>
                                    <span className="italic text-parchment/85">
                                      {quest.proofReflection.trim()}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* External Proof URL */}
                          {hasValidUrl && (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <a
                                href={quest.proofUrl!.trim()}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={copy.proofLinkTitle}
                                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-amber-lantern/35 bg-amber-lantern/10 px-3 py-1 text-[11px] font-medium text-amber-lantern transition-colors hover:border-amber-lantern/60 hover:bg-amber-lantern/15"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" />
                                <span className="truncate">
                                  {formatLinkLabel(quest.proofUrl!)}
                                </span>
                              </a>
                            </div>
                          )}

                          {/* Hybrid Proof Image (IndexedDB, Cloud Signed URL, or Legacy URL) */}
                          {hasProofImage && (
                            <ChronicleProofImage
                              refValue={proofImageRef}
                              alt={`${copy.imageAlt} — ${quest.title}`}
                              bytes={quest.proofImageBytes}
                              isVi={isVi}
                              isConfirmingDelete={confirmDeleteQuestId === quest.id}
                              isDeleting={deletingQuestId === quest.id}
                              deleteError={deleteErrorByQuest[quest.id]}
                              onRequestDelete={() => setConfirmDeleteQuestId(quest.id)}
                              onConfirmDelete={() => {
                                void handleConfirmDeleteImage(quest.id);
                              }}
                              onCancelDelete={() => setConfirmDeleteQuestId(null)}
                            />
                          )}
                        </TavernCard>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
});

function getQuestTypeBadgeStyle(type: QuestType): {
  pillClass: string;
  dotClass: string;
  icon: React.ReactNode;
} {
  switch (type) {
    case "boss":
      return {
        pillClass: "border-gold/45 bg-gold/15 text-gold",
        dotClass: "bg-gold",
        icon: <Crown className="h-3 w-3" />,
      };
    case "weekly":
      return {
        pillClass: "border-amber-lantern/45 bg-amber-lantern/15 text-amber-lantern",
        dotClass: "bg-amber-lantern",
        icon: <TrendingUp className="h-3 w-3" />,
      };
    case "punishment":
      return {
        pillClass: "border-crimson/45 bg-crimson/15 text-crimson",
        dotClass: "bg-crimson",
        icon: <ShieldCheck className="h-3 w-3" />,
      };
    case "side":
      return {
        pillClass: "border-verdant/40 bg-verdant/10 text-verdant",
        dotClass: "bg-verdant",
        icon: <Layers className="h-3 w-3" />,
      };
    case "daily":
    default:
      return {
        pillClass: "border-tavern-border bg-tavern-walnut/80 text-parchment",
        dotClass: "bg-amber-lantern/75",
        icon: <Sparkles className="h-3 w-3 text-amber-lantern" />,
      };
  }
}
