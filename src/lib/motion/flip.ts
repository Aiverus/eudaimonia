"use client";

const activeAnimations = new WeakMap<HTMLElement, Animation>();

const DEFAULT_DURATION_MS = 420;
const SETTLE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function isReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Captures the element's current bounding rect right before a layout transition.
 * Returns null if the element is missing, collapsed (0 width/height), or
 * prefers-reduced-motion is enabled.
 */
export function captureFlipRect(el: HTMLElement | null): DOMRect | null {
  if (!el || typeof window === "undefined" || isReducedMotion()) {
    return null;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  return rect;
}

/**
 * Plays a GPU-only FLIP morph on `targetEl` from `firstRect` to its current layout rect.
 * Cancels any in-flight Web Animation on `targetEl`, skips on reduced motion or
 * collapsed dimensions, and always clears inline transform/transformOrigin/willChange
 * in `finished.finally`.
 */
export function playFlipFromRect(
  targetEl: HTMLElement | null,
  firstRect: DOMRect | null,
  options?: { duration?: number }
): void {
  if (!targetEl || !firstRect || typeof window === "undefined") {
    return;
  }

  // Cancel any in-flight animation on this target before measuring its settled rect.
  const existing = activeAnimations.get(targetEl);
  if (existing) {
    existing.cancel();
    activeAnimations.delete(targetEl);
    targetEl.style.transform = "";
    targetEl.style.transformOrigin = "";
    targetEl.style.willChange = "";
  }

  if (isReducedMotion() || typeof targetEl.animate !== "function") {
    return;
  }

  if (firstRect.width <= 0 || firstRect.height <= 0) {
    return;
  }

  const lastRect = targetEl.getBoundingClientRect();
  if (lastRect.width <= 0 || lastRect.height <= 0) {
    return;
  }

  const dx = firstRect.left - lastRect.left;
  const dy = firstRect.top - lastRect.top;
  const sx = firstRect.width / lastRect.width;
  const sy = firstRect.height / lastRect.height;

  // Skip negligible deltas to avoid unnecessary compositor work.
  if (
    Math.abs(dx) < 0.5 &&
    Math.abs(dy) < 0.5 &&
    Math.abs(sx - 1) < 0.005 &&
    Math.abs(sy - 1) < 0.005
  ) {
    return;
  }

  targetEl.style.transformOrigin = "top left";
  targetEl.style.willChange = "transform";

  const duration = options?.duration ?? DEFAULT_DURATION_MS;
  const animation = targetEl.animate(
    [
      {
        transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
      },
      {
        transform: "translate3d(0, 0, 0) scale(1, 1)",
      },
    ],
    {
      duration,
      easing: SETTLE_EASING,
    }
  );

  activeAnimations.set(targetEl, animation);

  animation.finished
    .catch(() => {
      // Ignore AbortError when a rapid interaction cancels an in-flight animation.
    })
    .finally(() => {
      if (activeAnimations.get(targetEl) === animation) {
        activeAnimations.delete(targetEl);
        targetEl.style.transform = "";
        targetEl.style.transformOrigin = "";
        targetEl.style.willChange = "";
      }
    });
}
