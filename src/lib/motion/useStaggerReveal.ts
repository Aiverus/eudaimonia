"use client";

import { useEffect, type RefObject } from "react";

const REVEAL_SELECTOR = "[data-eu-reveal], .eu-reveal-card";

function markVisible(el: HTMLElement): void {
  el.setAttribute("data-eu-visible", "true");
  el.classList.add("is-visible");
}

/**
 * Uses a single shared IntersectionObserver (threshold: 0.12) across all
 * `[data-eu-reveal]` / `.eu-reveal-card` descendants inside `containerRef`.
 * Sets both `data-eu-visible="true"` (survives React dynamic `className` updates)
 * and `.is-visible` once, then immediately unobserves each element.
 * Immediately reveals everything when `prefers-reduced-motion: reduce` is active
 * or IntersectionObserver is unavailable.
 */
export function useStaggerReveal(
  containerRef: RefObject<HTMLElement | null>,
  depsKey?: string | number
): void {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const nodes = Array.from(container.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
    if (nodes.length === 0) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      for (const el of nodes) {
        markVisible(el);
      }
      return;
    }

    const pending = nodes.filter(
      (el) =>
        el.getAttribute("data-eu-visible") !== "true" &&
        !el.classList.contains("is-visible")
    );
    if (pending.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            markVisible(target);
            observer.unobserve(target);
          }
        }
      },
      { threshold: 0.12 }
    );

    for (const el of pending) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [containerRef, depsKey]);
}
