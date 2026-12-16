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
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { useGame } from "@/components/providers/GameProvider";
import { getOverallCharacterLevel } from "@/lib/engine";
import { TavernCard } from "@/components/ui/TavernCard";

const NAV_ITEMS = [
  { href: "/tavern", label: "Today", icon: CheckSquare },
  { href: "/tree", label: "5-Year Path", icon: Compass },
  { href: "/log", label: "Insights", icon: Sparkles },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    hydrated,
    cloudAvailable,
    cloudEmail,
    sendMagicLink,
    signOutCloud,
    resetCharacter,
  } = useGame();

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    if (!showAccountModal) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShowAccountModal(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showAccountModal]);

  if (!hydrated) {
    return (
      <div className="relative z-10 flex h-dvh items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-ash">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia"
            className="h-12 w-12 rounded-xl border border-white/15"
          />
          <p className="text-xs font-medium tracking-wider uppercase text-ash">
            Loading your path...
          </p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="relative z-10 flex h-dvh items-center justify-center p-4">
        <TavernCard variant="elevated" className="max-w-md p-7 text-center">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia"
            className="mx-auto mb-4 h-14 w-14 rounded-xl border border-white/15"
          />
          <h1 className="font-display text-xl font-semibold text-parchment">
            Start with your 5-year vision
          </h1>
          <p className="mt-2 text-sm text-ash">
            Answer 2 quick questions to build your daily focus system.
          </p>
          <div className="mt-5 flex justify-center">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-2.5 text-sm font-semibold text-[#14100b] transition-opacity hover:opacity-90"
            >
              Build My 5-Year Path
            </Link>
          </div>
        </TavernCard>
      </div>
    );
  }

  const charLevel = getOverallCharacterLevel(state.skills);

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setAuthBusy(true);
    setAuthStatus(null);
    const res = await sendMagicLink(emailInput.trim());
    setAuthStatus(res.message);
    setAuthBusy(false);
  }

  return (
    /* Fixed Viewport Shell: zero sticky bounce, isolated scrollable main viewport */
    <div className="relative z-10 flex h-dvh w-full flex-col overflow-hidden lg:flex-row">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:h-full lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-white/[0.07] lg:bg-[#12100e] lg:px-4 lg:py-6">
        <Link href="/tavern" className="flex items-center gap-3 px-2">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia"
            className="h-9 w-9 rounded-lg border border-white/15"
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold tracking-tight text-parchment">
              Eudaimonia
            </div>
            <div className="truncate text-[11px] text-ash">{state.archetypeClass}</div>
          </div>
        </Link>

        <nav className="mt-7 flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || (href === "/tavern" && pathname === "/campfire");
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-white/[0.08] text-parchment"
                    : "text-ash hover:bg-white/[0.03] hover:text-parchment"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-amber-lantern" : "text-ash"}`}
                />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Minimal Footer Status */}
        <div className="space-y-3 border-t border-white/[0.07] pt-4">
          {state.punishmentLocked && (
            <Link
              href="/tavern"
              className="flex items-center gap-2 rounded-xl border border-crimson/40 bg-crimson/12 px-3 py-2 text-xs font-medium text-[#ff9b87]"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              Accountability trial active
            </Link>
          )}

          <div className="flex items-center justify-between px-2 text-xs">
            <span className="truncate font-medium text-parchment">{state.displayName}</span>
            <div className="flex items-center gap-2.5">
              <span className="font-mono-num inline-flex items-center gap-1 text-amber-lantern">
                <Flame className="h-3.5 w-3.5" />
                {state.disciplinedStreak}d
              </span>
              <span className="font-mono-num text-ash">Lv.{charLevel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs text-ash transition-colors hover:border-white/15 hover:text-parchment"
          >
            <span className="inline-flex items-center gap-2">
              <Cloud className="h-3.5 w-3.5" />
              {cloudEmail ? "Cloud Synced" : "Guest Mode"}
            </span>
            <span className="text-[11px] text-amber-lantern">Settings</span>
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Top Header */}
      <header className="flex shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#12100e] px-4 py-3 lg:hidden">
        <Link href="/tavern" className="flex items-center gap-2.5">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia"
            className="h-7 w-7 rounded-lg border border-white/15"
          />
          <span className="font-display text-sm font-semibold text-parchment">
            Eudaimonia
          </span>
        </Link>

        <div className="flex items-center gap-2">
          {state.punishmentLocked && (
            <Link
              href="/tavern"
              className="inline-flex items-center gap-1 rounded-full bg-crimson/20 px-2.5 py-1 text-[11px] font-medium text-[#ff9b87]"
            >
              <ShieldAlert className="h-3 w-3" />
              Trial
            </Link>
          )}
          <span className="font-mono-num inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2.5 py-1 text-xs text-parchment">
            <Flame className="h-3.5 w-3.5 text-amber-lantern" />
            {state.disciplinedStreak}d
          </span>
          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="rounded-lg bg-white/[0.05] p-1.5 text-ash hover:text-parchment"
            aria-label="Account Settings"
          >
            <Cloud className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Isolated Scrollable Main Viewport */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [contain:layout_style]">
        <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-8 lg:py-9">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom 3-Tab Bar */}
      <nav className="flex shrink-0 items-center justify-around border-t border-white/[0.07] bg-[#12100e] px-2 py-2 lg:hidden">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || (href === "/tavern" && pathname === "/campfire");
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 rounded-lg px-4 py-1 text-[11px] font-medium transition-colors ${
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
      {showAccountModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Account and Sync Settings"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAccountModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <TavernCard variant="elevated" className="w-full max-w-md p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-parchment">
                  Account &amp; Sync
                </h2>
                <p className="mt-1 text-xs text-ash">
                  {cloudEmail
                    ? `Synced as ${cloudEmail}`
                    : "Saved locally in Guest Mode. Sync anytime."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="rounded-lg p-1 text-ash hover:bg-white/5 hover:text-parchment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scroll-divider my-4" />

            {cloudEmail ? (
              <button
                type="button"
                onClick={async () => {
                  await signOutCloud();
                  setShowAccountModal(false);
                }}
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm text-parchment hover:border-white/25"
              >
                Sign Out
              </button>
            ) : (
              <form onSubmit={handleMagicLink} className="space-y-3">
                <label className="block text-xs font-medium text-parchment/90">
                  Sync across devices with Magic Link
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold text-[#14100b] transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {authBusy ? "Sending..." : "Send Magic Link"}
                </button>
                {!cloudAvailable && (
                  <p className="text-[11px] text-ash">
                    Optional: add Supabase keys in <code className="text-parchment">.env.local</code>{" "}
                    to enable cloud sync.
                  </p>
                )}
                {authStatus && (
                  <p className="rounded-xl bg-white/[0.04] p-3 text-xs text-parchment/90">
                    {authStatus}
                  </p>
                )}
              </form>
            )}

            <div className="scroll-divider my-4" />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  await resetCharacter();
                  setShowAccountModal(false);
                  router.push("/onboarding");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-crimson/35 bg-crimson/10 px-3.5 py-2 text-xs font-medium text-[#ff9b87] hover:bg-crimson/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset &amp; Rebuild Vision
              </button>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="rounded-xl px-3.5 py-2 text-xs text-ash hover:text-parchment"
              >
                Close
              </button>
            </div>
          </TavernCard>
        </div>
      )}
    </div>
  );
}
