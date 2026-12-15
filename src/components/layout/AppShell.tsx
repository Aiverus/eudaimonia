"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Cloud,
  Flame,
  GitBranch,
  Lock,
  Moon,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Swords,
  TrendingUp,
  X,
} from "lucide-react";
import { useGame } from "@/components/providers/GameProvider";
import { getOverallCharacterLevel } from "@/lib/engine";
import { TavernCard } from "@/components/ui/TavernCard";

const NAV_ITEMS = [
  { href: "/tavern", label: "Tavern", icon: Swords },
  { href: "/tree", label: "Skill Tree", icon: GitBranch },
  { href: "/campfire", label: "Campfire", icon: Flame },
  { href: "/log", label: "Growth Log", icon: TrendingUp },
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

  if (!hydrated) {
    return (
      <div className="relative z-10 flex h-dvh items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-ash">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia"
            className="h-14 w-14 rounded-xl border border-gold/40"
          />
          <p className="font-display text-sm tracking-widest uppercase text-gold/80">
            Kindling the Hearth...
          </p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="relative z-10 flex h-dvh items-center justify-center p-4">
        <TavernCard variant="scroll" rivets className="max-w-md p-6 text-center">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia"
            className="mx-auto mb-4 h-16 w-16 rounded-xl border border-gold/40"
          />
          <h1 className="font-display text-xl text-parchment">No Character Forged Yet</h1>
          <p className="mt-2 text-sm text-ash">
            Step into the Forge to turn your 5-year vision into a tailored Character Build and Day 1 Oath.
          </p>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/onboarding"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-amber-lantern to-ember px-4 py-2.5 text-sm font-semibold text-[#17110b] transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-4 w-4" />
              Forge My Build
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-lg border border-gold/30 bg-[#1a1511] px-4 py-2.5 text-sm text-parchment/90 hover:border-gold/50"
            >
              Back to Gate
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
    /* True Fixed Viewport Shell: sidebar, header, and mobile bottom bar stay strictly fixed; only <main> scrolls */
    <div className="relative z-10 flex h-dvh w-full flex-col overflow-hidden lg:flex-row">
      {/* Desktop Fixed Left Tavern Rail (zero backdrop-blur, zero sticky jitter) */}
      <aside className="hidden lg:flex lg:h-full lg:w-68 lg:shrink-0 lg:flex-col lg:border-r lg:border-gold/18 lg:bg-[#16120f] lg:px-4 lg:py-5">
        <Link href="/tavern" className="flex items-center gap-3 px-2">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia Crest"
            className="h-10 w-10 rounded-lg border border-gold/40"
          />
          <div>
            <div className="font-display text-base font-semibold tracking-wide text-parchment">
              EUDAIMONIA
            </div>
            <div className="text-[11px] text-ash">{state.archetypeClass}</div>
          </div>
        </Link>

        {/* Character Mini Banner */}
        <div className="mt-5 rounded-xl border border-gold/20 bg-[#1f1914] p-3">
          <div className="flex items-center justify-between">
            <span className="truncate text-sm font-semibold text-parchment">
              {state.displayName}
            </span>
            <span className="font-mono-num rounded bg-amber-lantern/15 px-1.5 py-0.5 text-xs font-semibold text-amber-lantern">
              Lv.{charLevel}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-ash">
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-ember" />
              <span className="font-mono-num text-parchment">{state.disciplinedStreak}d</span> streak
            </span>
            <span className="inline-flex items-center gap-1">
              <Moon className="h-3.5 w-3.5 text-gold" />
              <span className="font-mono-num text-parchment">{state.innRestTokens}</span> rest
            </span>
          </div>
          {state.punishmentLocked && (
            <div className="mt-2.5 flex items-center gap-1.5 rounded-md border border-crimson/45 bg-crimson/15 px-2 py-1 text-[11px] font-medium text-[#ff9b87]">
              <Lock className="h-3 w-3 shrink-0" />
              Punishment Lock Active
            </div>
          )}
        </div>

        <nav className="mt-5 flex flex-1 flex-col gap-1 overflow-y-auto">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "border border-gold/30 bg-gradient-to-r from-amber-lantern/15 to-transparent text-amber-lantern"
                    : "border border-transparent text-ash hover:bg-white/[0.03] hover:text-parchment"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="scroll-divider my-3" />

        <div className="space-y-2">
          <div className="flex items-center justify-between px-2 text-[11px] text-ash">
            <span>Active Day</span>
            <span className="font-mono-num text-parchment/90">{state.currentDayKey}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="flex w-full items-center justify-between rounded-lg border border-gold/20 bg-[#1e1813] px-3 py-2 text-xs text-parchment/90 transition-colors hover:border-gold/45"
          >
            <span className="inline-flex items-center gap-2">
              <Cloud className="h-3.5 w-3.5 text-gold" />
              {cloudEmail ? "Cloud Synced" : "Guest Mode"}
            </span>
            <span className="text-[11px] text-amber-lantern">Manage</span>
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Top Header (solid dark walnut, zero backdrop-blur) */}
      <header className="flex shrink-0 items-center justify-between border-b border-gold/18 bg-[#15110e] px-4 py-3 lg:hidden">
        <Link href="/tavern" className="flex items-center gap-2.5">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia"
            className="h-8 w-8 rounded-lg border border-gold/40"
          />
          <div>
            <div className="font-display text-sm font-semibold tracking-wide text-parchment">
              EUDAIMONIA
            </div>
            <div className="font-mono-num text-[11px] text-ash">
              Lv.{charLevel} • {state.currentDayKey}
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {state.punishmentLocked && (
            <Link
              href="/tavern"
              className="inline-flex items-center gap-1 rounded-full border border-crimson/50 bg-crimson/20 px-2 py-1 text-[11px] font-semibold text-[#ff9b87]"
            >
              <ShieldAlert className="h-3 w-3" />
              Locked
            </Link>
          )}
          <span className="font-mono-num inline-flex items-center gap-1 rounded-full border border-gold/25 bg-[#221c17] px-2.5 py-1 text-xs text-parchment">
            <Flame className="h-3.5 w-3.5 text-ember" />
            {state.disciplinedStreak}d
          </span>
          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="rounded-lg border border-gold/25 bg-[#221c17] p-1.5 text-gold"
            aria-label="Account & Cloud Sync"
          >
            <Cloud className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Dedicated Scrollable Main Content Viewport (isolated containment, zero overscroll bleed) */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [contain:layout_style]">
        <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (zero backdrop-blur, part of flex shell so it never overlaps or bounces) */}
      <nav className="flex shrink-0 items-center justify-around border-t border-gold/20 bg-[#15110e] px-2 py-2 lg:hidden">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-medium transition-colors ${
                active ? "text-amber-lantern" : "text-ash hover:text-parchment"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Account / Cloud Sync / Reset Modal */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <TavernCard variant="scroll" rivets className="w-full max-w-md p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-lg text-parchment">
                  Tavern Ledger &amp; Cloud Sync
                </h2>
                <p className="mt-1 text-xs text-ash">
                  {cloudEmail
                    ? `Synced to cloud as ${cloudEmail}`
                    : "Running in Instant Guest Mode (saved locally in this browser)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="rounded-md p-1 text-ash hover:bg-white/5 hover:text-parchment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scroll-divider my-4" />

            {cloudEmail ? (
              <div className="space-y-3">
                <p className="text-xs text-verdant">
                  Your character build, oaths, and Growth Log automatically sync to Supabase.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await signOutCloud();
                    setShowAccountModal(false);
                  }}
                  className="w-full rounded-lg border border-gold/30 bg-[#1a1511] px-4 py-2 text-sm text-parchment hover:border-gold/50"
                >
                  Sign Out of Cloud
                </button>
              </div>
            ) : (
              <form onSubmit={handleMagicLink} className="space-y-3">
                <label className="block text-xs font-medium text-parchment/90">
                  Upgrade Guest Profile to Cloud Account (Supabase Magic Link)
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full rounded-lg border border-gold/25 bg-[#15110e] px-3 py-2 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-lg bg-gradient-to-b from-amber-lantern to-ember px-4 py-2 text-sm font-semibold text-[#17110b] transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {authBusy ? "Sending..." : "Send Magic Sign-In Link"}
                </button>
                {!cloudAvailable && (
                  <p className="text-[11px] text-ash">
                    Tip: Add <code className="text-gold">NEXT_PUBLIC_SUPABASE_URL</code> &amp;{" "}
                    <code className="text-gold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                    <code className="text-gold">.env.local</code> (schema ready in{" "}
                    <code className="text-gold">supabase/schema.sql</code>).
                  </p>
                )}
                {authStatus && (
                  <p className="rounded-lg border border-gold/25 bg-[#16120f] p-2.5 text-xs text-parchment/90">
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-crimson/40 bg-crimson/10 px-3 py-2 text-xs font-medium text-[#ff9b87] hover:bg-crimson/20"
              >
                <ScrollText className="h-3.5 w-3.5" />
                Start Fresh / Re-Forge Build
              </button>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="rounded-lg border border-gold/25 px-3 py-2 text-xs text-ash hover:text-parchment"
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
