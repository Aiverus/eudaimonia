"use client";

import React, { useEffect, useRef } from "react";

const MAX_DISPLACEMENT_PX = 10;
const LERP_FACTOR = 0.08;
const SETTLE_EPSILON = 0.2;

/**
 * Single persistent ambient hearth glow layer (z-index: 0).
 * Uses one pointer-damped requestAnimationFrame loop on fine-pointer devices,
 * pausing automatically when settled, when the tab is hidden, or under
 * prefers-reduced-motion: reduce.
 */
export function HearthBackdrop() {
  const layerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const finePointerMql = window.matchMedia("(pointer: fine)");
    if (!finePointerMql.matches) {
      return;
    }

    const reducedMotionMql = window.matchMedia("(prefers-reduced-motion: reduce)");

    let vw = window.innerWidth || 1;
    let vh = window.innerHeight || 1;
    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;
    let rafId = 0;

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = () => {
      rafId = 0;
      if (document.hidden || reducedMotionMql.matches) {
        return;
      }

      const el = layerRef.current;
      if (!el) return;

      currentX += (targetX - currentX) * LERP_FACTOR;
      currentY += (targetY - currentY) * LERP_FACTOR;

      const settled =
        Math.abs(targetX - currentX) < SETTLE_EPSILON &&
        Math.abs(targetY - currentY) < SETTLE_EPSILON;

      if (settled) {
        currentX = targetX;
        currentY = targetY;
      }

      el.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;

      if (!settled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (rafId !== 0 || document.hidden || reducedMotionMql.matches) {
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (document.hidden || reducedMotionMql.matches) return;
      const nx = Math.max(-1, Math.min(1, (e.clientX / vw - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, (e.clientY / vh - 0.5) * 2));
      targetX = nx * MAX_DISPLACEMENT_PX;
      targetY = ny * MAX_DISPLACEMENT_PX;
      startLoop();
    };

    const onResize = () => {
      vw = window.innerWidth || 1;
      vh = window.innerHeight || 1;
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (
        !reducedMotionMql.matches &&
        (Math.abs(targetX - currentX) >= SETTLE_EPSILON ||
          Math.abs(targetY - currentY) >= SETTLE_EPSILON)
      ) {
        startLoop();
      }
    };

    const onReducedMotionChange = () => {
      if (reducedMotionMql.matches) {
        stopLoop();
        currentX = 0;
        currentY = 0;
        targetX = 0;
        targetY = 0;
        if (layerRef.current) {
          layerRef.current.style.transform = "";
        }
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (typeof reducedMotionMql.addEventListener === "function") {
      reducedMotionMql.addEventListener("change", onReducedMotionChange);
    }

    return () => {
      stopLoop();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (typeof reducedMotionMql.removeEventListener === "function") {
        reducedMotionMql.removeEventListener("change", onReducedMotionChange);
      }
    };
  }, []);

  return <div ref={layerRef} className="hearth-backdrop" aria-hidden="true" />;
}
