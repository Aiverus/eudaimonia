"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowRight, Check, Cloud, Flame, Shield, Sparkles, X } from "lucide-react";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";
import { TavernCard } from "@/components/ui/TavernCard";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { PreferenceControls } from "@/components/ui/PreferenceControls";
import { AuthSyncPanel } from "@/components/auth/AuthSyncPanel";
import { QuestOrbit } from "./QuestOrbit";

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function formatTimeUntilMidnight(now: Date): string {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ScrollOpening({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const { lang, dict, interpolate } = useLanguage();
  const {
    state,
    hydrated,
    cloudEmail,
    justAuthenticatedFromCallback,
    clearAuthCallbackFlag,
    loadSampleVeteran,
  } = useGame();

  const isLightTheme = resolvedTheme === "light";

  // Refs for scroll-linked sections & GPU-animated targets (zero 60fps React re-renders)
  const chapter1Ref = useRef<HTMLElement | null>(null);
  const chapter2Ref = useRef<HTMLElement | null>(null);
  const chapter3Ref = useRef<HTMLElement | null>(null);
  const visionBuilderRef = useRef<HTMLElement | null>(null);

  const ch1ProgressRef = useRef<number>(0);
  const radialMaskRef = useRef<HTMLDivElement | null>(null);
  const crestRef = useRef<HTMLDivElement | null>(null);
  const crestRingRef = useRef<SVGSVGElement | null>(null);
  const phoneMockupRef = useRef<HTMLDivElement | null>(null);

  // Discrete UI states (flip at most a few times across the entire page scroll)
  const [navTheme, setNavTheme] = useState<"dark" | "light">("dark");
  const [navScrolled, setNavScrolled] = useState(false);
  const [showFloatingCta, setShowFloatingCta] = useState(false);
  const [countdown, setCountdown] = useState<string>("00:00:00");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingPostAuthRedirect, setPendingPostAuthRedirect] = useState(false);

  // Redirect to /tavern when returning from an OAuth or Magic Link callback with an active character
  useEffect(() => {
    if (hydrated && justAuthenticatedFromCallback && state) {
      clearAuthCallbackFlag();
      router.replace("/tavern");
    }
  }, [hydrated, justAuthenticatedFromCallback, state, clearAuthCallbackFlag, router]);

  // Redirect to /tavern once cloud state hydrates after signing in via the landing modal
  useEffect(() => {
    if (!pendingPostAuthRedirect) return;
    if (hydrated && state) {
      setPendingPostAuthRedirect(false);
      router.push("/tavern");
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingPostAuthRedirect(false);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [pendingPostAuthRedirect, hydrated, state, router]);

  // Live local Midnight Countdown (HH:MM:SS)
  useEffect(() => {
    const tick = () => setCountdown(formatTimeUntilMidnight(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Single passive scroll listener throttled via requestAnimationFrame
  useEffect(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafPending = false;
    let rafId = 0;

    const updateScroll = () => {
      rafPending = false;
      const vh = window.innerHeight || 800;
      const scrollY = window.scrollY;

      setNavScrolled(scrollY > 24);

      // Chapter 01 progress (0..1)
      const ch1El = chapter1Ref.current;
      if (ch1El) {
        const rect = ch1El.getBoundingClientRect();
        const total = Math.max(1, rect.height - vh * 0.35);
        const p1 = clamp01(-rect.top / total);
        ch1ProgressRef.current = p1;
      }

      // Chapter 02 radial mask reveal + crest scroll scale/rotation
      const ch2El = chapter2Ref.current;
      let inParchment = false;
      if (ch2El) {
        const rect2 = ch2El.getBoundingClientRect();
        // Progress from when top of Chapter 02 enters bottom of viewport to reaching top
        const revealP = clamp01((vh - rect2.top) / (vh * 0.92));
        // Overall traverse through Chapter 02
        const ch2Traverse = clamp01((vh * 0.7 - rect2.top) / (rect2.height + vh * 0.3));

        if (radialMaskRef.current) {
          const scale = prefersReducedMotion ? 1.85 : 0.42 + revealP * 1.48;
          const opacity = prefersReducedMotion ? 1 : 0.25 + revealP * 0.75;
          radialMaskRef.current.style.transform = `translate3d(-50%, 0, 0) scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1)`;
          radialMaskRef.current.style.opacity = opacity.toFixed(3);
        }

        if (crestRef.current) {
          if (prefersReducedMotion) {
            crestRef.current.style.transform = "translate3d(0, 0, 0) scale(1) rotate(0deg)";
          } else {
            const crestScale = 0.88 + Math.sin(ch2Traverse * Math.PI) * 0.16;
            const crestRot = (ch2Traverse - 0.5) * 18;
            const crestY = (0.5 - ch2Traverse) * 26;
            crestRef.current.style.transform = `translate3d(0, ${crestY.toFixed(1)}px, 0) scale(${crestScale.toFixed(3)}) rotate(${crestRot.toFixed(2)}deg)`;
          }
        }

        if (crestRingRef.current && !prefersReducedMotion) {
          const ringRot = ch2Traverse * -42;
          crestRingRef.current.style.transform = `translate3d(0, 0, 0) rotate(${ringRot.toFixed(2)}deg)`;
        }

        if (rect2.top <= 72) {
          inParchment = true;
        }
      }

      // Chapter 03 subtle phone parallax
      const ch3El = chapter3Ref.current;
      if (ch3El && phoneMockupRef.current) {
        const rect3 = ch3El.getBoundingClientRect();
        const ch3P = clamp01((vh - rect3.top) / (rect3.height + vh * 0.4));
        if (prefersReducedMotion) {
          phoneMockupRef.current.style.transform = "translate3d(0, 0, 0)";
        } else {
          const liftY = (0.5 - ch3P) * 32;
          phoneMockupRef.current.style.transform = `translate3d(0, ${liftY.toFixed(1)}px, 0)`;
        }
      }

      // Vision builder boundary check (switch nav back to dark + hide floating CTA)
      const vbEl = visionBuilderRef.current;
      let visionInView = false;
      if (vbEl) {
        const vbRect = vbEl.getBoundingClientRect();
        if (vbRect.top <= 72) {
          inParchment = false;
        }
        if (vbRect.top <= vh * 0.78) {
          visionInView = true;
        }
      }

      setNavTheme(inParchment ? "light" : "dark");
      setShowFloatingCta(scrollY > vh * 0.65 && !visionInView);
    };

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true;
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToVisionBuilder = useCallback(() => {
    const el = document.getElementById("vision-builder");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleLoadDemo = useCallback(() => {
    loadSampleVeteran();
    router.push("/tavern");
  }, [loadSampleVeteran, router]);

  const handleAuthenticated = useCallback(() => {
    setShowAuthModal(false);
    if (state) {
      router.push("/tavern");
    } else {
      setPendingPostAuthRedirect(true);
    }
  }, [state, router]);

  const isLightNav = isLightTheme || navTheme === "light";

  return (
    <div
      className={`relative z-40 w-full ${
        isLightTheme ? "bg-[#F6F1E8] text-[#1E1A16]" : "bg-[#0B0A09] text-[#F5EFE6]"
      }`}
    >
      {/* 1. Top Fixed Minimal Nav — zero backdrop-blur, pure color/opacity transition */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
          isLightNav
            ? navScrolled || navTheme === "light"
              ? "border-b border-[#171411]/10 bg-[#EFE4D2]/95 text-[#171411]"
              : "border-b border-transparent bg-transparent text-[#171411]"
            : navScrolled
              ? "border-b border-[#F5EFE6]/10 bg-[#0B0A09]/95 text-[#F5EFE6]"
              : "border-b border-transparent bg-transparent text-[#F5EFE6]"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
          {/* Left: Crest + Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex shrink-0 items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-[#D6B26E]/55 bg-[#171411] sm:h-8 sm:w-8">
              <img
                src="/brand/logo-hearth-laurel.jpg"
                alt={dict.common.appName}
                className="h-full w-full object-cover"
              />
            </span>
            <span className="font-editorial text-lg font-semibold tracking-tight sm:text-2xl">
              {dict.common.appName}
            </span>
          </button>

          {/* Center: 1-line premise */}
          <p
            className={`hidden max-w-sm truncate text-center text-xs tracking-wide xl:block ${
              isLightNav ? "text-[#171411]/70" : "text-[#F5EFE6]/65"
            }`}
          >
            {dict.landing.navPremise}
          </p>

          {/* Right: 14-day demo + PreferenceControls + Sign In/Synced + optional Open Today + Build Your Path pill */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleLoadDemo}
              className={`hidden rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors md:inline-flex ${
                isLightNav
                  ? "text-[#171411]/70 hover:bg-[#171411]/8 hover:text-[#171411]"
                  : "text-[#F5EFE6]/65 hover:bg-[#F5EFE6]/8 hover:text-[#F5EFE6]"
              }`}
            >
              {dict.nav.demoShort}
            </button>

            <PreferenceControls variant="topbar" surface={isLightNav ? "light" : "dark"} />

            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              aria-label={
                cloudEmail
                  ? interpolate(dict.nav.syncedAs, { email: cloudEmail })
                  : dict.auth.signInTitle
              }
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:px-3 ${
                isLightNav
                  ? cloudEmail
                    ? "border-[#8C6730]/45 bg-[#8C6730]/12 text-[#5B411C] hover:bg-[#8C6730]/20"
                    : "border-[#171411]/20 bg-[#171411]/5 text-[#171411]/85 hover:bg-[#171411]/10"
                  : cloudEmail
                    ? "border-[#C9A24B]/45 bg-[#F5A623]/12 text-[#F5A623] hover:bg-[#F5A623]/20"
                    : "border-[#F5EFE6]/20 bg-[#F5EFE6]/5 text-[#F5EFE6]/90 hover:border-[#C9A24B]/50 hover:text-[#F5EFE6]"
              }`}
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">
                {cloudEmail ? dict.auth.synced : dict.auth.signIn}
              </span>
            </button>

            {hydrated && state ? (
              <Link
                href="/tavern"
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3.5 ${
                  isLightNav
                    ? "border-[#B86B00]/45 bg-[#D4820A]/15 text-[#8A4F00] hover:bg-[#D4820A]/25"
                    : "border-[#D6B26E]/55 bg-[#F5A623]/15 text-[#F5A623] hover:bg-[#F5A623]/25"
                }`}
              >
                <span className="hidden sm:inline">{dict.nav.openToday}</span>
                <span className="sm:hidden">{dict.nav.today}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}

            <button
              type="button"
              onClick={scrollToVisionBuilder}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-4 ${
                isLightNav
                  ? "bg-[#171411] text-[#F5EFE6] hover:bg-[#2A241E]"
                  : "bg-[#F5EFE6] text-[#171411] hover:bg-[#E7DAC6]"
              }`}
            >
              <span className="hidden sm:inline">{dict.nav.buildYourPath}</span>
              <span className="sm:hidden">{dict.nav.start}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. CHAPTER 01 — Full-Viewport Hero Stage (Deep Obsidian in Dark / Morning Parchment in Light) */}
      <section
        ref={chapter1Ref}
        className={`relative flex min-h-screen flex-col justify-between overflow-hidden px-4 pt-24 pb-10 sm:px-6 sm:pt-28 sm:pb-12 ${
          isLightTheme ? "bg-[#F6F1E8] text-[#1E1A16]" : "bg-[#0B0A09] text-[#F5EFE6]"
        }`}
      >
        {/* Subtle warm hearth radial overhead glow (pure CSS gradient, zero blur filter) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: isLightTheme
              ? "radial-gradient(ellipse 72% 46% at 50% 0%, rgba(212, 130, 10, 0.14), rgba(184, 107, 0, 0.04) 45%, transparent 72%)"
              : "radial-gradient(ellipse 72% 46% at 50% 0%, rgba(214, 178, 110, 0.11), rgba(245, 166, 35, 0.03) 45%, transparent 72%)",
          }}
        />

        <div className="relative z-10 mx-auto flex w-full max-w-[1380px] flex-1 flex-col items-center justify-center">
          {/* Chapter eyebrow */}
          <div
            className={`mb-3 flex items-center gap-3 text-[11px] font-medium tracking-[0.26em] uppercase sm:mb-4 ${
              isLightTheme ? "text-[#8C6730]" : "text-[#D6B26E]/80"
            }`}
          >
            <span
              className={`h-px w-7 ${isLightTheme ? "bg-[#8C6730]/40" : "bg-[#D6B26E]/40"}`}
              aria-hidden="true"
            />
            <span>{dict.landing.heroEyebrow}</span>
            <span
              className={`h-px w-7 ${isLightTheme ? "bg-[#8C6730]/40" : "bg-[#D6B26E]/40"}`}
              aria-hidden="true"
            />
          </div>

          {/* Giant edge-to-edge editorial serif headline */}
          <h1
            className={`font-editorial w-full text-center font-normal tracking-[-0.03em] uppercase ${
              isLightTheme ? "text-[#1E1A16]" : "text-[#F5EFE6]"
            }`}
            style={{
              fontSize:
                lang === "vi"
                  ? "clamp(2.35rem, 7.6vw, 6.8rem)"
                  : "clamp(3.15rem, 11.2vw, 10.25rem)",
              lineHeight: lang === "vi" ? 0.96 : 0.88,
            }}
          >
            {dict.landing.heroTitle}
          </h1>

          {/* Hero subtitle */}
          <p
            className={`mt-3 max-w-xl text-center text-sm sm:mt-4 sm:text-base ${
              isLightTheme ? "text-[#5F564C]" : "text-[#F5EFE6]/70"
            }`}
          >
            {dict.landing.heroSubtitle}
          </p>

          {/* 3D Perspective Orbiting Quest Ring */}
          <div className="mt-2 w-full sm:-mt-1">
            <QuestOrbit scrollProgressRef={ch1ProgressRef} />
          </div>
        </div>

        {/* Bottom mobile demo shortcut + scroll cue */}
        <div className="relative z-10 mx-auto mt-2 flex w-full max-w-7xl flex-col items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleLoadDemo}
            className={`text-xs font-medium underline underline-offset-4 transition-colors md:hidden ${
              isLightTheme
                ? "text-[#5F564C] hover:text-[#1E1A16]"
                : "text-[#F5EFE6]/60 hover:text-[#F5EFE6]"
            }`}
          >
            {dict.nav.demoFull}
          </button>

          <button
            type="button"
            onClick={() => chapter2Ref.current?.scrollIntoView({ behavior: "smooth" })}
            className={`group flex flex-col items-center gap-1.5 text-[10px] font-medium tracking-[0.24em] uppercase transition-colors ${
              isLightTheme
                ? "text-[#5F564C] hover:text-[#8C6730]"
                : "text-[#F5EFE6]/55 hover:text-[#D6B26E]"
            }`}
          >
            <span>{dict.landing.scrollCue}</span>
            <ArrowDown className="scroll-cue-anim h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 3. CHAPTER 02 — Organic Radial Transition into Warm Sunlit Parchment */}
      <section
        ref={chapter2Ref}
        className={`relative overflow-hidden text-[#171411] ${
          isLightTheme ? "bg-[#F6F1E8]" : "bg-[#0B0A09]"
        }`}
      >
        {/* GPU-composited radial sunlight dome expanding smoothly with scroll */}
        <div
          ref={radialMaskRef}
          aria-hidden="true"
          className={`pointer-events-none absolute top-[-18vw] left-1/2 h-[170vw] w-[170vw] min-h-[1250px] min-w-[1250px] rounded-full will-change-transform ${
            isLightTheme ? "bg-[#EDE2CE]" : "bg-[#EFE4D2]"
          }`}
          style={{
            transform: "translate3d(-50%, 0, 0) scale3d(0.45, 0.45, 1)",
            opacity: 0.3,
          }}
        />

        {/* Solid parchment backing below the seam so lower chapter stays seamlessly sunlit */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-36 bottom-0 ${
            isLightTheme ? "bg-[#EDE2CE]" : "bg-[#EFE4D2]"
          }`}
        />

        <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col justify-between px-4 pt-28 pb-20 sm:px-6 sm:pt-36 sm:pb-24 lg:px-8">
          {/* Chapter eyebrow */}
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-3 text-[11px] font-medium tracking-[0.26em] uppercase text-[#7A5E35]">
              <span className="h-px w-7 bg-[#7A5E35]/40" aria-hidden="true" />
              <span>{dict.landing.ch2Eyebrow}</span>
              <span className="h-px w-7 bg-[#7A5E35]/40" aria-hidden="true" />
            </div>
            <p className="mt-3 max-w-md text-sm text-[#171411]/75">
              {dict.landing.ch2Subtitle}
            </p>
          </div>

          {/* Centerpiece: Enormous live Midnight Countdown behind floating rotating crest */}
          <div className="relative my-14 flex min-h-[260px] items-center justify-center sm:my-20 sm:min-h-[360px]">
            {/* Enormous subtle background editorial serif live clock */}
            <div
              aria-label={interpolate(dict.landing.countdownAria, { countdown })}
              className="font-editorial pointer-events-none select-none text-center font-normal leading-none tracking-[-0.04em] text-[#171411]/[0.11]"
              style={{
                fontSize: "clamp(4.4rem, 18.5vw, 16.5rem)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {countdown}
            </div>

            {/* Centered floating Eudaimonia crest emblem with gentle scroll scale + rotation */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="relative flex h-44 w-44 items-center justify-center sm:h-56 sm:w-56 md:h-64 md:w-64">
                {/* Orbital fine hairline compass ring */}
                <svg
                  ref={crestRingRef}
                  viewBox="0 0 240 240"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full text-[#8C6730] will-change-transform"
                >
                  <circle
                    cx="120"
                    cy="120"
                    r="112"
                    stroke="currentColor"
                    strokeOpacity="0.34"
                    strokeWidth="1"
                    strokeDasharray="3 5"
                  />
                  <circle
                    cx="120"
                    cy="120"
                    r="98"
                    stroke="currentColor"
                    strokeOpacity="0.22"
                    strokeWidth="0.8"
                  />
                  <circle cx="120" cy="8" r="2.5" fill="currentColor" fillOpacity="0.65" />
                  <circle cx="120" cy="232" r="2.5" fill="currentColor" fillOpacity="0.65" />
                  <circle cx="8" cy="120" r="2.5" fill="currentColor" fillOpacity="0.45" />
                  <circle cx="232" cy="120" r="2.5" fill="currentColor" fillOpacity="0.45" />
                </svg>

                {/* Crest medallion */}
                <div
                  ref={crestRef}
                  className="relative h-32 w-32 overflow-hidden rounded-full border-2 border-[#B98E4B]/70 bg-[#171411] p-1 shadow-[0_14px_24px_rgba(23,20,17,0.22)] will-change-transform sm:h-40 sm:w-40 md:h-44 md:w-44"
                >
                  <img
                    src="/brand/logo-hearth-laurel.jpg"
                    alt={dict.common.appName}
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Live label beneath the clock */}
            <div className="pointer-events-none absolute bottom-0 flex items-center gap-2 text-[11px] font-medium tracking-[0.22em] uppercase text-[#171411]/60">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B55B34]" aria-hidden="true" />
              <span className="font-mono-num">
                {interpolate(dict.landing.countdownLabel, { countdown })}
              </span>
            </div>
          </div>

          {/* Split editorial bottom columns */}
          <div className="grid gap-8 border-t border-[#171411]/15 pt-8 md:grid-cols-2 md:gap-14">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#8C6730]">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.landing.ch2Col1Label}</span>
              </div>
              <h2 className="font-editorial text-2xl font-semibold leading-tight text-[#171411] sm:text-3xl">
                {dict.landing.ch2Col1Title}
              </h2>
              <p className="text-sm leading-relaxed text-[#171411]/75">
                {dict.landing.ch2Col1Body}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#8C6730]">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.landing.ch2Col2Label}</span>
              </div>
              <h2 className="font-editorial text-2xl font-semibold leading-tight text-[#171411] sm:text-3xl">
                {dict.landing.ch2Col2Title}
              </h2>
              <p className="text-sm leading-relaxed text-[#171411]/75">
                {dict.landing.ch2Col2Body}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. CHAPTER 03 — Warm Parchment Editorial Split Showcase */}
      <section
        ref={chapter3Ref}
        className={`relative overflow-hidden border-t border-[#171411]/12 px-4 py-20 text-[#171411] sm:px-6 sm:py-28 lg:px-8 ${
          isLightTheme ? "bg-[#EDE2CE]" : "bg-[#EFE4D2]"
        }`}
      >
        <div className="mx-auto max-w-7xl">
          {/* Chapter eyebrow */}
          <div className="mb-12 flex flex-col items-center text-center sm:mb-16">
            <div className="flex items-center gap-3 text-[11px] font-medium tracking-[0.26em] uppercase text-[#7A5E35]">
              <span className="h-px w-7 bg-[#7A5E35]/40" aria-hidden="true" />
              <span>{dict.landing.ch3Eyebrow}</span>
              <span className="h-px w-7 bg-[#7A5E35]/40" aria-hidden="true" />
            </div>
          </div>

          {/* Symmetrical split editorial headlines flanking crisp centered dark phone mockup */}
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_auto_1fr] lg:gap-8">
            {/* Left giant editorial headline */}
            <div className="text-center lg:text-right">
              <h2
                className="font-editorial font-normal tracking-[-0.03em] text-[#171411] uppercase"
                style={{
                  fontSize: lang === "vi" ? "clamp(2.2rem, 4.8vw, 4.4rem)" : "clamp(2.5rem, 5.6vw, 5.2rem)",
                  lineHeight: 0.92,
                }}
              >
                {dict.landing.ch3LeftTitle1}
                <br />
                {dict.landing.ch3LeftTitle2}
                <br />
                {dict.landing.ch3LeftTitle3}
              </h2>
              <p className="mt-4 hidden text-xs tracking-[0.14em] uppercase text-[#171411]/60 lg:block">
                {dict.landing.ch3LeftCaption}
              </p>
            </div>

            {/* Center crisp dark mobile phone mockup (explicit dark palette so it stays legible in both themes) */}
            <div className="flex justify-center">
              <div
                ref={phoneMockupRef}
                className="relative w-[296px] rounded-[36px] border-[6px] border-[#241E19] bg-[#110F0D] p-4 text-[#F5EFE6] shadow-[0_18px_28px_rgba(23,20,17,0.24)] will-change-transform sm:w-[322px] sm:p-5"
              >
                {/* Phone notch / speaker */}
                <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-[#2B241E]" aria-hidden="true" />

                {/* App status header */}
                <div className="flex items-center justify-between border-b border-[#F5EFE6]/10 pb-3">
                  <div>
                    <p className="font-mono-num text-[10px] tracking-[0.16em] uppercase text-[#D6B26E]">
                      {dict.landing.phoneEyebrow}
                    </p>
                    <p className="font-editorial mt-0.5 text-xl font-semibold text-[#F5EFE6]">
                      {dict.landing.phoneTitle}
                    </p>
                  </div>
                  <span className="font-mono-num inline-flex items-center gap-1 rounded-full border border-[#5BB374]/35 bg-[#5BB374]/12 px-2.5 py-1 text-[10px] font-semibold text-[#5BB374]">
                    <Flame className="h-3 w-3" aria-hidden="true" />
                    {interpolate(dict.common.daysShort, { count: 14 })}
                  </span>
                </div>

                {/* Logged quests preview */}
                <div className="mt-3.5 space-y-2">
                  {[
                    {
                      title: dict.landing.phoneQuest1,
                      xp: interpolate(dict.common.xpAmount, { xp: 40 }),
                    },
                    {
                      title: dict.landing.phoneQuest2,
                      xp: interpolate(dict.common.xpAmount, { xp: 55 }),
                    },
                    {
                      title: dict.landing.phoneQuest3,
                      xp: interpolate(dict.common.xpAmount, { xp: 35 }),
                    },
                  ].map((q) => (
                    <div
                      key={q.title}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#F5EFE6]/10 bg-[#1A1613] px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#5BB374]/20 text-[#5BB374]">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        </span>
                        <span className="truncate text-xs text-[#F5EFE6]/90">{q.title}</span>
                      </div>
                      <span className="font-mono-num shrink-0 text-[10px] text-[#D6B26E]">
                        {q.xp}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Discipline rating bar */}
                <div className="mt-3.5 rounded-xl border border-[#F5EFE6]/10 bg-[#171411] p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#F5EFE6]/65">{dict.landing.phoneDisciplineLabel}</span>
                    <span className="font-mono-num font-semibold text-[#F5A623]">9 / 10</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F5EFE6]/10">
                    <div className="h-full w-[90%] rounded-full bg-[#F5A623]" />
                  </div>
                </div>

                {/* Habit Pattern Insight Card */}
                <div className="mt-3.5 rounded-2xl border border-[#D6B26E]/35 bg-[#1D1813] p-3.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#F5A623]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>{dict.landing.phoneInsightLabel}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#F5EFE6]/85">
                    {dict.landing.phoneInsightBody}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#F5EFE6]/10 pt-2 text-[10px] text-[#F5EFE6]/60">
                    <span>{dict.landing.phoneReclaimedLabel}</span>
                    <span className="font-mono-num font-semibold text-[#5BB374]">
                      {dict.landing.phoneReclaimedValue}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right giant editorial headline */}
            <div className="text-center lg:text-left">
              <h2
                className="font-editorial font-normal tracking-[-0.03em] text-[#171411] uppercase"
                style={{
                  fontSize: lang === "vi" ? "clamp(2.2rem, 4.8vw, 4.4rem)" : "clamp(2.5rem, 5.6vw, 5.2rem)",
                  lineHeight: 0.92,
                }}
              >
                {dict.landing.ch3RightTitle1}
                <br />
                {dict.landing.ch3RightTitle2}
                <br />
                {dict.landing.ch3RightTitle3}
              </h2>
              <p className="mt-4 hidden text-xs tracking-[0.14em] uppercase text-[#171411]/60 lg:block">
                {dict.landing.ch3RightCaption}
              </p>
            </div>
          </div>

          {/* Concise bottom editorial columns */}
          <div className="mt-16 grid gap-8 border-t border-[#171411]/15 pt-8 md:grid-cols-2 md:gap-14">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#8C6730]">
                {dict.landing.ch3Col1Label}
              </p>
              <p className="text-sm leading-relaxed text-[#171411]/75">
                {dict.landing.ch3Col1Body}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#8C6730]">
                {dict.landing.ch3Col2Label}
              </p>
              <p className="text-sm leading-relaxed text-[#171411]/75">
                {dict.landing.ch3Col2Body}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Persistent Floating Pill CTA across Chapters 02 & 03 (pure GPU transform/opacity) */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 transition-all duration-300 ${
          showFloatingCta ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={scrollToVisionBuilder}
          tabIndex={showFloatingCta ? 0 : -1}
          className={`inline-flex items-center gap-2 rounded-full border border-[#D6B26E]/45 bg-[#171411] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#F5EFE6] shadow-[0_10px_22px_rgba(0,0,0,0.28)] transition-colors hover:bg-[#26201A] ${
            showFloatingCta ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          <span>{dict.nav.buildYourPath}</span>
          <ArrowDown className="h-3.5 w-3.5 text-[#D6B26E]" aria-hidden="true" />
        </button>
      </div>

      {/* 5. FINALE CONTAINER — Seamless handoff to Guided Vision Picker */}
      <section
        id="vision-builder"
        ref={visionBuilderRef}
        className="relative scroll-mt-16 bg-tavern-bg text-parchment"
      >
        {/* Subtle top hairline glow marking transition into Vision Builder */}
        <div
          aria-hidden="true"
          className="pointer-events-none h-px w-full"
          style={{
            background: isLightTheme
              ? "linear-gradient(90deg, transparent 0%, rgba(154, 116, 38, 0.35) 50%, transparent 100%)"
              : "linear-gradient(90deg, transparent 0%, rgba(214, 178, 110, 0.38) 50%, transparent 100%)",
          }}
        />
        {children}
      </section>

      {/* Sign In / Cloud Sync Modal */}
      {showAuthModal && (
        <ModalPortal
          onClose={() => setShowAuthModal(false)}
          ariaLabel={dict.auth.signInTitle}
        >
          <TavernCard variant="elevated" className="my-auto w-full max-w-md p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-parchment">
                  {cloudEmail ? dict.nav.accountModalTitle : dict.auth.signInTitle}
                </h2>
                <p className="mt-1 text-xs text-ash">
                  {cloudEmail ? dict.auth.manageSyncSubtitle : dict.auth.signInSubtitle}
                </p>
              </div>
              <button
                type="button"
                aria-label={dict.auth.closeDialogAria}
                onClick={() => setShowAuthModal(false)}
                className="rounded-lg p-1 text-ash transition-colors hover:bg-parchment/5 hover:text-parchment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AuthSyncPanel onAuthenticated={handleAuthenticated} />
          </TavernCard>
        </ModalPortal>
      )}
    </div>
  );
}
