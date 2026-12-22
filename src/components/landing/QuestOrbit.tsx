"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";

interface FrontCardData {
  kind: "front";
  numeral: string;
  pillar: string;
  title: string;
  xp: string;
  tag: string;
}

interface BackCardData {
  kind: "back";
  variant: "laurel" | "compass" | "arch";
  numeral: string;
}

type OrbitCardData = FrontCardData | BackCardData;

const CARD_COUNT = 10;

export interface QuestOrbitProps {
  /** Ref holding normalized Chapter 01 scroll progress (0..1) for zero-rerender GPU updates */
  scrollProgressRef: React.MutableRefObject<number>;
  className?: string;
}

function CardBackArtwork({
  variant,
  isLight,
}: {
  variant: BackCardData["variant"];
  isLight: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 170"
      fill="none"
      aria-hidden="true"
      className={`h-full w-full ${isLight ? "text-[#8C6730]" : "text-[#D6B26E]"}`}
    >
      {/* Outer hairline frame */}
      <rect
        x="8"
        y="8"
        width="104"
        height="154"
        rx="10"
        stroke="currentColor"
        strokeOpacity={isLight ? "0.42" : "0.34"}
        strokeWidth="0.9"
      />
      <rect
        x="14"
        y="14"
        width="92"
        height="142"
        rx="6"
        stroke="currentColor"
        strokeOpacity={isLight ? "0.24" : "0.18"}
        strokeWidth="0.7"
      />

      {variant === "laurel" && (
        <g stroke="currentColor" strokeOpacity={isLight ? "0.7" : "0.62"} strokeWidth="1">
          <circle cx="60" cy="85" r="28" strokeOpacity="0.28" />
          <circle cx="60" cy="85" r="18" strokeDasharray="2 3" strokeOpacity="0.5" />
          <path d="M60 44 L66 85 L60 126 L54 85 Z" fill="currentColor" fillOpacity="0.12" />
          <path d="M36 85 L60 79 L84 85 L60 91 Z" fill="currentColor" fillOpacity="0.12" />
          <circle cx="60" cy="85" r="4" fill="currentColor" fillOpacity="0.75" />
        </g>
      )}

      {variant === "compass" && (
        <g stroke="currentColor" strokeOpacity={isLight ? "0.7" : "0.62"} strokeWidth="1">
          <path d="M60 36 L88 85 L60 134 L32 85 Z" strokeOpacity="0.45" />
          <path d="M60 52 L76 85 L60 118 L44 85 Z" fill="currentColor" fillOpacity="0.09" />
          <line x1="60" y1="26" x2="60" y2="144" strokeOpacity="0.26" />
          <line x1="24" y1="85" x2="96" y2="85" strokeOpacity="0.26" />
          <circle cx="60" cy="85" r="5" strokeOpacity="0.75" />
        </g>
      )}

      {variant === "arch" && (
        <g stroke="currentColor" strokeOpacity={isLight ? "0.7" : "0.62"} strokeWidth="1">
          <path d="M34 134 V74 A26 26 0 0 1 86 74 V134 Z" strokeOpacity="0.4" />
          <path d="M44 134 V78 A16 16 0 0 1 76 78 V134" strokeOpacity="0.26" />
          <circle cx="60" cy="64" r="7" fill="currentColor" fillOpacity="0.18" />
          <line x1="34" y1="112" x2="86" y2="112" strokeOpacity="0.25" />
          <line x1="60" y1="42" x2="60" y2="52" strokeOpacity="0.6" />
        </g>
      )}

      {/* Corner pips */}
      <circle cx="22" cy="22" r="1.5" fill="currentColor" fillOpacity="0.5" />
      <circle cx="98" cy="22" r="1.5" fill="currentColor" fillOpacity="0.5" />
      <circle cx="22" cy="148" r="1.5" fill="currentColor" fillOpacity="0.5" />
      <circle cx="98" cy="148" r="1.5" fill="currentColor" fillOpacity="0.5" />
    </svg>
  );
}

/** Deterministic initial 3D position for SSR / first paint before rAF takes over */
function computeCardStyle(
  index: number,
  total: number,
  orbitAngle: number,
  scrollProgress: number,
  radiusX: number,
  radiusZ: number
) {
  const theta = (index / total) * Math.PI * 2 + orbitAngle;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Depth factor: 0 at farthest back, 1 at closest front
  const depth = (cosT + 1) * 0.5;
  const spread = 1 + scrollProgress * 0.14;

  const x = sinT * radiusX * spread;
  const z = cosT * radiusZ;
  // Subtle curved arc so front cards sit slightly lower, back cards rise into depth
  const y = -cosT * 24 + Math.sin(theta * 2) * 8 - scrollProgress * 22;

  // Keep front quest cards legible while still angled in 3D space
  const rotateY = sinT * 34;
  const rotateZ = sinT * -4.5;
  const scale = 0.72 + depth * 0.3;
  const opacity = 0.34 + depth * 0.66;
  const zIndex = Math.round(depth * 100);

  return {
    transform: `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), ${z.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) rotateZ(${rotateZ.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
    opacity: opacity.toFixed(3),
    zIndex,
  };
}

export function QuestOrbit({ scrollProgressRef, className = "" }: QuestOrbitProps) {
  const { resolvedTheme } = useTheme();
  const { lang, dict, interpolate } = useLanguage();
  const isLight = resolvedTheme === "light";

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const orbitCards = useMemo<OrbitCardData[]>(() => {
    const c = dict.landing.orbitCards;
    return [
      {
        kind: "front",
        numeral: "I",
        pillar: c[0].pillar,
        title: c[0].title,
        xp: interpolate(dict.common.xpAmount, { xp: 40 }),
        tag: c[0].tag,
      },
      { kind: "back", variant: "laurel", numeral: "II" },
      {
        kind: "front",
        numeral: "III",
        pillar: c[1].pillar,
        title: c[1].title,
        xp: interpolate(dict.common.xpAmount, { xp: 55 }),
        tag: c[1].tag,
      },
      { kind: "back", variant: "compass", numeral: "IV" },
      { kind: "back", variant: "arch", numeral: "V" },
      {
        kind: "front",
        numeral: "VI",
        pillar: c[2].pillar,
        title: c[2].title,
        xp: interpolate(dict.common.xpAmount, { xp: 35 }),
        tag: c[2].tag,
      },
      { kind: "back", variant: "laurel", numeral: "VII" },
      { kind: "back", variant: "compass", numeral: "VIII" },
      {
        kind: "front",
        numeral: "IX",
        pillar: c[3].pillar,
        title: c[3].title,
        xp: interpolate(dict.common.xpAmount, { xp: 30 }),
        tag: c[3].tag,
      },
      { kind: "back", variant: "arch", numeral: "X" },
    ];
  }, [dict, interpolate]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reducedMotionMql =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    let prefersReducedMotion = reducedMotionMql?.matches ?? false;
    let isIntersecting = true;
    let isDocumentVisible = typeof document === "undefined" ? true : !document.hidden;
    let rafId = 0;
    let lastTime = performance.now();
    let ambientAngle = 0.12;
    let radiusX = 360;
    let radiusZ = 180;

    const paintFrame = () => {
      const scrollP = prefersReducedMotion ? 0 : scrollProgressRef.current;
      const totalAngle = ambientAngle + scrollP * Math.PI * 0.68;

      for (let i = 0; i < CARD_COUNT; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const next = computeCardStyle(
          i,
          CARD_COUNT,
          totalAngle,
          scrollP,
          radiusX,
          radiusZ
        );
        el.style.transform = next.transform;
        el.style.opacity = next.opacity;
        el.style.zIndex = String(next.zIndex);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      if (!prefersReducedMotion) {
        ambientAngle += dt * 0.00018;
      }

      paintFrame();

      if (isIntersecting && isDocumentVisible && !prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const syncPlayback = () => {
      if (prefersReducedMotion) {
        stopLoop();
        paintFrame();
        return;
      }
      if (isIntersecting && isDocumentVisible) {
        if (!rafId) {
          lastTime = performance.now();
          rafId = window.requestAnimationFrame(renderFrame);
        }
      } else {
        stopLoop();
      }
    };

    const updateDimensions = () => {
      const w = stage.clientWidth || window.innerWidth;
      if (w < 520) {
        radiusX = Math.max(135, w * 0.39);
        radiusZ = 95;
      } else if (w < 960) {
        radiusX = Math.min(310, w * 0.36);
        radiusZ = 145;
      } else {
        radiusX = Math.min(460, w * 0.34);
        radiusZ = 195;
      }
      if (prefersReducedMotion) {
        paintFrame();
      }
    };

    updateDimensions();

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateDimensions) : null;
    resizeObserver?.observe(stage);

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isIntersecting = entry.isIntersecting;
              syncPlayback();
            },
            { rootMargin: "120px 0px" }
          )
        : null;

    observer?.observe(stage);

    const handleVisibilityChange = () => {
      isDocumentVisible = !document.hidden;
      syncPlayback();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      prefersReducedMotion = event.matches;
      syncPlayback();
    };
    reducedMotionMql?.addEventListener?.("change", handleReducedMotionChange);

    syncPlayback();

    return () => {
      stopLoop();
      observer?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      reducedMotionMql?.removeEventListener?.("change", handleReducedMotionChange);
    };
  }, [scrollProgressRef]);

  return (
    <div
      ref={stageRef}
      aria-label={
        lang === "vi"
          ? "Các thẻ nhiệm vụ hằng ngày xoay vòng"
          : "Orbiting daily quest cards"
      }
      className={`orbit-stage relative mx-auto h-[320px] w-full max-w-[1160px] select-none sm:h-[380px] md:h-[430px] ${className}`}
    >
      {/* Subtle warm elliptical floor glow (pure CSS gradient, zero filter blur) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 bottom-4 h-28 rounded-full"
        style={{
          background: isLight
            ? "radial-gradient(ellipse 65% 55% at 50% 50%, rgba(184, 107, 0, 0.14), rgba(212, 130, 10, 0.04) 50%, transparent 78%)"
            : "radial-gradient(ellipse 65% 55% at 50% 50%, rgba(214, 178, 110, 0.14), rgba(245, 166, 35, 0.04) 50%, transparent 78%)",
        }}
      />

      <div className="orbit-ring h-full w-full">
        {orbitCards.map((card, index) => {
          const initial = computeCardStyle(index, orbitCards.length, 0.12, 0, 340, 170);

          if (card.kind === "front") {
            return (
              <div
                key={`front-${card.numeral}`}
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                style={{
                  transform: initial.transform,
                  opacity: Number(initial.opacity),
                  zIndex: initial.zIndex,
                }}
                className={`orbit-card h-[204px] w-[144px] rounded-2xl border p-3.5 sm:h-[242px] sm:w-[172px] sm:p-4 md:h-[264px] md:w-[188px] ${
                  isLight
                    ? "border-[#B88B4A]/45 bg-[#FFFDF9] text-[#1E1A16] shadow-[0_14px_28px_rgba(30,26,22,0.14)]"
                    : "border-[#D6B26E]/55 bg-[#F6EFE2] text-[#171411] shadow-[0_12px_24px_rgba(0,0,0,0.42)]"
                }`}
              >
                <div className="flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between border-b border-[#171411]/12 pb-2">
                    <span className="font-mono-num text-[9px] font-semibold tracking-[0.18em] text-[#8C6730] sm:text-[10px]">
                      {card.pillar}
                    </span>
                    <span className="font-editorial text-xs italic text-[#171411]/55">
                      {card.numeral}
                    </span>
                  </div>

                  <p className="font-editorial my-auto text-[16px] leading-[1.18] font-semibold text-[#171411] sm:text-[19px] md:text-[21px]">
                    {card.title}
                  </p>

                  <div className="flex items-center justify-between border-t border-[#171411]/12 pt-2">
                    <span className="truncate text-[9px] font-medium tracking-[0.12em] uppercase text-[#5C5349] sm:text-[10px]">
                      {card.tag}
                    </span>
                    <span className="font-mono-num shrink-0 rounded-full bg-[#171411] px-2 py-0.5 text-[9px] font-medium text-[#F5EFE6] sm:text-[10px]">
                      {card.xp}
                    </span>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={`back-${card.numeral}`}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              style={{
                transform: initial.transform,
                opacity: Number(initial.opacity),
                zIndex: initial.zIndex,
              }}
              className={`orbit-card h-[204px] w-[144px] rounded-2xl border p-1.5 sm:h-[242px] sm:w-[172px] md:h-[264px] md:w-[188px] ${
                isLight
                  ? "border-[#B88B4A]/40 bg-gradient-to-b from-[#EDE2CE] to-[#E2D3B8] shadow-[0_12px_24px_rgba(30,26,22,0.12)]"
                  : "border-[#D6B26E]/30 bg-gradient-to-b from-[#231C16] to-[#16120E] shadow-[0_10px_22px_rgba(0,0,0,0.45)]"
              }`}
            >
              <CardBackArtwork variant={card.variant} isLight={isLight} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
