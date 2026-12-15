"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  Flame,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useGame } from "@/components/providers/GameProvider";
import { TavernCard } from "@/components/ui/TavernCard";

export default function LandingPage() {
  const router = useRouter();
  const { state, hydrated, loadSampleVeteran } = useGame();

  function handleExploreDemo() {
    loadSampleVeteran();
    router.push("/tavern");
  }

  return (
    <div className="relative z-10 h-dvh w-full overflow-y-auto overscroll-y-contain">
    <div className="mx-auto flex min-h-full max-w-5xl flex-col justify-between px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/brand/logo-hearth-laurel.jpg"
            alt="Eudaimonia Crest"
            className="h-10 w-10 rounded-xl border border-gold/45 shadow-md"
          />
          <div>
            <span className="font-display text-lg font-semibold tracking-wider text-parchment">
              EUDAIMONIA
            </span>
            <p className="text-[11px] text-ash">Personal Growth RPG</p>
          </div>
        </div>

        {hydrated && state ? (
          <Link
            href="/tavern"
            className="inline-flex items-center gap-2 rounded-lg border border-gold/40 bg-[#231c16] px-4 py-2 text-xs font-semibold text-amber-lantern transition hover:border-amber-lantern"
          >
            Return to Tavern ({state.displayName})
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gold/30 bg-[#211b16] px-3.5 py-2 text-xs font-medium text-parchment hover:border-gold/55"
          >
            Guest Entry
          </Link>
        )}
      </header>

      {/* Hero Centerpiece */}
      <main className="my-12">
        <TavernCard
          variant="scroll"
          rivets
          scrollTrim
          className="px-6 py-10 text-center sm:px-12 sm:py-14"
        >
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-gold/45 bg-[#16120f] p-1 shadow-[0_0_40px_rgba(245,166,35,0.16)]">
            <img
              src="/brand/logo-hearth-laurel.jpg"
              alt="Eudaimonia Logo"
              className="h-full w-full rounded-xl object-cover"
            />
          </div>

          <p className="font-mono-num text-xs uppercase tracking-[0.22em] text-gold/85">
            5-Year Vision • Hardcore Discipline • Honest Growth Log
          </p>

          <h1 className="font-display mx-auto mt-3 max-w-2xl text-3xl font-semibold leading-tight text-parchment sm:text-5xl">
            Turn Who You Want to Become Into a Living Character Build
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ash sm:text-base">
            Enter your 5-year vision. Eudaimonia forges your RPG class, phased 90-day chapters,
            and daily quests automatically — then holds you to strict Midnight Judgment, skill
            decay, and real proof of progress.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {hydrated && state ? (
              <Link
                href="/tavern"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-6 py-3.5 text-sm font-semibold text-[#17110b] shadow-[0_8px_24px_rgba(224,109,50,0.35)] transition hover:brightness-110 sm:w-auto"
              >
                <Flame className="h-4 w-4" />
                Enter the Tavern
              </Link>
            ) : (
              <Link
                href="/onboarding"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-6 py-3.5 text-sm font-semibold text-[#17110b] shadow-[0_8px_24px_rgba(224,109,50,0.35)] transition hover:brightness-110 sm:w-auto"
              >
                <Sparkles className="h-4 w-4" />
                Forge My 5-Year Build (Free Guest Mode)
              </Link>
            )}

            <button
              type="button"
              onClick={handleExploreDemo}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gold/30 bg-[#181310] px-5 py-3.5 text-sm font-medium text-parchment/90 transition hover:border-gold/60 hover:bg-[#221b15] sm:w-auto"
            >
              <Compass className="h-4 w-4 text-gold" />
              Try 14-Day Veteran Demo
            </button>
          </div>
        </TavernCard>

        {/* Three Pillars */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <TavernCard variant="wood" className="p-5">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gold/30 bg-[#171310] text-amber-lantern">
              <Sparkles className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base text-parchment">Zero-Friction Build Forge</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ash">
              Describe your 5-year vision once. The system assigns a tailored RPG archetype, 5 Core
              Attributes, skills, and phased 90-day chapters automatically.
            </p>
          </TavernCard>

          <TavernCard variant="wood" className="p-5">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-crimson/40 bg-[#1c1311] text-[#ff937d]">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base text-parchment">Real Stakes at Midnight</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ash">
              Quests require proof notes. Neglect skills and they decay. Miss your midnight oath and
              Main Quest XP locks until you clear a calibrated Punishment Trial.
            </p>
          </TavernCard>

          <TavernCard variant="wood" className="p-5">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-verdant/35 bg-[#141a15] text-[#8ad195]">
              <TrendingUp className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base text-parchment">Then vs. Now Growth Log</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ash">
              Progress never vanishes into void checkboxes. Compare Day 1 stats against today with
              overlaid radar charts, XP curves, and your consistency heatmap.
            </p>
          </TavernCard>
        </div>
      </main>

      <footer className="flex flex-col items-center justify-between gap-2 border-t border-gold/15 pt-5 text-xs text-ash sm:flex-row">
        <span>Eudaimonia • Crafted for disciplined flourishing</span>
        <span>Works offline in Guest Mode • Cloud sync &amp; AI ready</span>
      </footer>
    </div>
    </div>
  );
}
