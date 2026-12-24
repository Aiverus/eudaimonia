"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckSquare,
  Cloud,
  Compass,
  Flame,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";
import { getOverallCharacterLevel, type PlanTier } from "@/lib/engine";
import { TavernCard } from "@/components/ui/TavernCard";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { PreferenceControls } from "@/components/ui/PreferenceControls";
import { AuthSyncPanel } from "@/components/auth/AuthSyncPanel";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const { lang, dict, interpolate } = useLanguage();
  const {
    state,
    hydrated,
    cloudEmail,
    storageError,
    clearStorageError,
    retryCloudSync,
    justAuthenticatedFromCallback,
    clearAuthCallbackFlag,
    resetCharacter,
    setPlanTier,
  } = useGame();

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);

  const isLight = resolvedTheme === "light";
  const amberCtaText = isLight ? "text-[#FFFDF9]" : "text-[#14100b]";

  const navItems = [
    { href: "/tavern", label: dict.nav.today, icon: CheckSquare, badge: null as string | null },
    { href: "/tree", label: dict.nav.fiveYearPath, icon: Compass, badge: null as string | null },
    { href: "/log", label: dict.nav.insights, icon: Sparkles, badge: null as string | null },
    { href: "/calibration", label: dict.nav.calibration, icon: SlidersHorizontal, badge: "Pro" },
  ];

  useEffect(() => {
    if (hydrated && justAuthenticatedFromCallback && state) {
      clearAuthCallbackFlag();
    }
  }, [hydrated, justAuthenticatedFromCallback, state, clearAuthCallbackFlag]);

  function closeAccountModal() {
    setShowAccountModal(false);
    setConfirmingReset(false);
  }

  async function handleRetrySync() {
    setRetryingSync(true);
    try {
      await retryCloudSync();
    } finally {
      setRetryingSync(false);
    }
  }

  const currentPlanTier: PlanTier = state?.planTier ?? "free";
  const isProPreview = currentPlanTier === "pro";

  const accountModal = showAccountModal ? (
    <ModalPortal
      onClose={closeAccountModal}
      ariaLabel={dict.nav.accountModalAria}
    >
      <TavernCard variant="elevated" className="my-auto w-full max-w-md p-6">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-parchment">
              {dict.nav.accountModalTitle}
            </h2>
            <p className="mt-1 text-xs text-ash">
              {cloudEmail
                ? interpolate(dict.nav.syncedAs, { email: cloudEmail })
                : dict.nav.guestSyncHint}
            </p>
          </div>
          <button
            type="button"
            aria-label={dict.nav.closeSettingsAria}
            onClick={closeAccountModal}
            className="rounded-lg p-1 text-ash transition-colors hover:bg-parchment/5 hover:text-parchment"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scroll-divider my-4" />

        <AuthSyncPanel onAuthenticated={closeAccountModal} />

        {state && (
          <>
            <div className="scroll-divider my-4" />

            {/* Compact Plan Tier Section (Dev/Preview Toggle) */}
            <div className="rounded-xl border border-tavern-border bg-tavern-bg p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-parchment">
                      {lang === "vi" ? "Gói sử dụng" : "Plan Tier"}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        isProPreview
                          ? "border-amber-lantern/45 bg-amber-lantern/12 text-amber-lantern"
                          : "border-tavern-border bg-tavern-surface text-ash"
                      }`}
                    >
                      {isProPreview
                        ? lang === "vi"
                          ? "Pro Preview"
                          : "Pro Preview"
                        : lang === "vi"
                          ? "Miễn phí"
                          : "Free"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-ash">
                    {isProPreview
                      ? lang === "vi"
                        ? "Đã bật Hiệu chỉnh chuyên sâu & tái cân chỉnh 80/20 ở chế độ xem trước."
                        : "Deep Calibration and 80/20 path recalibration are active in preview."
                      : lang === "vi"
                        ? "Bao gồm theo dõi hằng ngày & định hình phong cách làm việc."
                        : "Includes core daily tracking and working-style calibration."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPlanTier(isProPreview ? "free" : "pro")}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isProPreview
                      ? "border-tavern-border bg-tavern-surface text-ash hover:border-amber-lantern/40 hover:text-parchment"
                      : "border-amber-lantern/45 bg-amber-lantern/12 text-amber-lantern hover:bg-amber-lantern/20"
                  }`}
                >
                  {isProPreview
                    ? lang === "vi"
                      ? "Về bản Miễn phí"
                      : "Switch to Free"
                    : lang === "vi"
                      ? "Bật Pro Preview"
                      : "Unlock Pro Preview"}
                </button>
              </div>
            </div>

            <div className="scroll-divider my-4" />

            {confirmingReset ? (
              <div className="space-y-3 rounded-xl border border-crimson/35 bg-crimson/10 p-3.5">
                <p className="text-xs leading-relaxed text-crimson">
                  {dict.nav.resetConfirmPrompt}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={() => setConfirmingReset(false)}
                    className="rounded-xl px-3 py-1.5 text-xs text-ash hover:text-parchment disabled:opacity-50"
                  >
                    {dict.common.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={async () => {
                      setResetting(true);
                      try {
                        await resetCharacter({ skipStateNull: true });
                        closeAccountModal();
                        router.push("/onboarding");
                      } finally {
                        setResetting(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-crimson px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {resetting ? dict.nav.resetting : dict.nav.resetConfirmAction}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-crimson/35 bg-crimson/10 px-3.5 py-2 text-xs font-medium text-crimson transition-colors hover:bg-crimson/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {dict.nav.resetButton}
                </button>
                <button
                  type="button"
                  onClick={closeAccountModal}
                  className="rounded-xl px-3.5 py-2 text-xs text-ash hover:text-parchment"
                >
                  {dict.common.close}
                </button>
              </div>
            )}
          </>
        )}
      </TavernCard>
    </ModalPortal>
  ) : null;

  if (!hydrated) {
    return (
      <div className="relative z-10 flex h-dvh items-center justify-center bg-tavern-bg">
        <div className="flex flex-col items-center gap-3 text-ash">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt={dict.common.appName}
            className="h-12 w-12 rounded-xl border border-tavern-border"
          />
          <p className="text-xs font-medium tracking-wider uppercase text-ash">
            {dict.common.loading}
          </p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="relative z-10 flex h-dvh items-center justify-center bg-tavern-bg p-4">
        <div className="fixed top-4 right-4 z-20">
          <PreferenceControls variant="topbar" />
        </div>

        <TavernCard variant="elevated" className="w-full max-w-md p-7 text-center">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt={dict.common.appName}
            className="mx-auto mb-4 h-14 w-14 rounded-xl border border-tavern-border"
          />
          <h1 className="font-display text-xl font-semibold text-parchment">
            {dict.nav.noCharacterTitle}
          </h1>
          <p className="mt-2 text-sm text-ash">
            {dict.nav.noCharacterSubtitle}
          </p>

          {storageError && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-crimson/35 bg-crimson/10 p-3 text-left text-xs text-crimson"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{storageError}</span>
                </div>
                <button
                  type="button"
                  onClick={clearStorageError}
                  aria-label={dict.nav.dismissStorageWarningAria}
                  className="rounded-md p-0.5 text-crimson/80 hover:bg-parchment/10 hover:text-parchment"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {cloudEmail && (
                <button
                  type="button"
                  onClick={handleRetrySync}
                  disabled={retryingSync}
                  className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-crimson/40 bg-tavern-walnut px-3 py-1.5 text-xs font-semibold text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${retryingSync ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  {retryingSync ? dict.nav.retryingSync : dict.nav.retrySync}
                </button>
              )}
            </div>
          )}

          <div className="mt-5 flex justify-center">
            <Link
              href="/"
              className={`inline-flex items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-2.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
            >
              {dict.nav.noCharacterCta}
            </Link>
          </div>

          <div className="mt-5 border-t border-tavern-border pt-4 text-xs text-ash">
            {cloudEmail ? (
              <div className="flex flex-col items-center gap-2">
                <p className="max-w-full truncate">
                  {dict.nav.signedInAs}{" "}
                  <span className="font-medium text-parchment">{cloudEmail}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setShowAccountModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gold/35 bg-tavern-surface px-3 py-1.5 text-xs font-medium text-amber-lantern transition-colors hover:border-amber-lantern/60"
                >
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  {dict.nav.accountModalTitle}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAccountModal(true)}
                className="text-xs font-medium text-ash underline decoration-parchment/25 underline-offset-4 transition-colors hover:text-amber-lantern hover:decoration-amber-lantern/60"
              >
                {dict.nav.alreadyHaveAccount}
              </button>
            )}
          </div>
        </TavernCard>

        {accountModal}
      </div>
    );
  }

  const charLevel = getOverallCharacterLevel(state.skills);

  return (
    /* Fixed Viewport Shell: zero sticky bounce, isolated scrollable main viewport */
    <div className="relative z-10 flex h-dvh w-full flex-col overflow-x-clip overflow-y-visible bg-tavern-bg text-parchment lg:flex-row">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:h-full lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-tavern-border lg:bg-tavern-surface lg:px-4 lg:py-6">
        <Link href="/tavern" className="flex items-center gap-3 px-2">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt={dict.common.appName}
            className="h-9 w-9 rounded-lg border border-tavern-border"
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold tracking-tight text-parchment">
              {dict.common.appName}
            </div>
            <div className="truncate text-[11px] text-ash">{state.archetypeClass}</div>
          </div>
        </Link>

        <nav className="mt-7 flex flex-1 flex-col gap-1">
          {navItems.map(({ href, label, icon: Icon, badge }) => {
            const active =
              pathname === href || (href === "/tavern" && pathname === "/campfire");
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-parchment/10 text-parchment"
                    : "text-ash hover:bg-parchment/5 hover:text-parchment"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${active ? "text-amber-lantern" : "text-ash"}`}
                  />
                  {label}
                </span>
                {badge && (
                  <span className="rounded-full border border-amber-lantern/35 bg-amber-lantern/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-lantern">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Minimal Footer Status */}
        <div className="space-y-3 border-t border-tavern-border pt-4">
          {state.punishmentLocked && (
            <Link
              href="/tavern"
              className="flex items-center gap-2 rounded-xl border border-crimson/40 bg-crimson/12 px-3 py-2 text-xs font-medium text-crimson"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              {dict.nav.recoveryActive}
            </Link>
          )}

          <div className="flex items-center justify-between px-2 text-xs">
            <span className="truncate font-medium text-parchment">{state.displayName}</span>
            <div className="flex items-center gap-2.5">
              <span className="font-mono-num inline-flex items-center gap-1 text-amber-lantern">
                <Flame className="h-3.5 w-3.5" />
                {interpolate(dict.common.daysShort, { count: state.disciplinedStreak })}
              </span>
              <span className="font-mono-num text-ash">
                {interpolate(dict.common.levelShort, { level: charLevel })}
              </span>
            </div>
          </div>

          <PreferenceControls variant="sidebar" />

          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="flex w-full items-center justify-between rounded-xl border border-tavern-border bg-tavern-walnut/40 px-3 py-2 text-xs text-ash transition-colors hover:border-amber-lantern/40 hover:text-parchment"
          >
            <span className="inline-flex items-center gap-2">
              <Cloud className="h-3.5 w-3.5" />
              {cloudEmail ? dict.nav.cloudSynced : dict.nav.guestMode}
            </span>
            <span className="text-[11px] font-medium text-amber-lantern">
              {dict.common.settings}
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Top Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-tavern-border bg-tavern-surface px-3.5 py-2.5 lg:hidden">
        <Link href="/tavern" className="flex min-w-0 items-center gap-2">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt={dict.common.appName}
            className="h-7 w-7 shrink-0 rounded-lg border border-tavern-border"
          />
          <span className="font-display truncate text-sm font-semibold text-parchment">
            {dict.common.appName}
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          {state.punishmentLocked && (
            <Link
              href="/tavern"
              className="inline-flex items-center gap-1 rounded-full bg-crimson/15 px-2 py-1 text-[11px] font-medium text-crimson"
            >
              <ShieldAlert className="h-3 w-3" />
              <span className="hidden sm:inline">{dict.nav.recoveryShort}</span>
            </Link>
          )}
          <span className="font-mono-num inline-flex items-center gap-1 rounded-full border border-tavern-border bg-tavern-walnut/60 px-2 py-1 text-xs text-parchment">
            <Flame className="h-3.5 w-3.5 text-amber-lantern" />
            {interpolate(dict.common.daysShort, { count: state.disciplinedStreak })}
          </span>
          <PreferenceControls variant="topbar" />
          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-tavern-border bg-tavern-walnut/60 text-ash transition-colors hover:border-amber-lantern/40 hover:text-parchment"
            aria-label={dict.nav.accountSettingsAria}
          >
            <Cloud className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Isolated Scrollable Main Viewport */}
      <div
        data-app-scroll-container
        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [contain:layout_style]"
      >
        <main
          id="main-board"
          className="relative z-[1] mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-8 lg:py-9"
        >
          {storageError && (
            <div
              role="status"
              className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-crimson/35 bg-crimson/10 px-3.5 py-2.5 text-xs text-crimson"
            >
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{storageError}</span>
              </div>
              <button
                type="button"
                onClick={clearStorageError}
                aria-label={dict.nav.dismissStorageWarningAria}
                className="rounded-md p-0.5 text-crimson/80 hover:bg-parchment/10 hover:text-parchment"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom 4-Tab Bar */}
      <nav className="flex shrink-0 items-center justify-around border-t border-tavern-border bg-tavern-surface px-1.5 py-2 lg:hidden">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || (href === "/tavern" && pathname === "/campfire");
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active ? "text-amber-lantern" : "text-ash hover:text-parchment"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Settings / Cloud Sync Modal */}
      {accountModal}
    </div>
  );
}
