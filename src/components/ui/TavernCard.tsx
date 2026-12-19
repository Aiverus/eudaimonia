import React from "react";

type CardVariant = "wood" | "scroll" | "ember" | "crimson" | "surface" | "elevated" | "amber";

interface TavernCardProps extends React.ComponentPropsWithRef<"div"> {
  variant?: CardVariant;
  rivets?: boolean;
  scrollTrim?: boolean;
}

const VARIANT_CLASS: Record<CardVariant, string> = {
  wood: "calm-surface-panel",
  surface: "calm-surface-panel",
  scroll: "calm-elevated-panel",
  elevated: "calm-elevated-panel",
  ember: "calm-amber-panel",
  amber: "calm-amber-panel",
  crimson: "calm-crimson-panel",
};

/**
 * Calm Modern Dark card surface — clean hairlines, GPU ::after opacity elevation,
 * sticky-safe layout/style containment (no overflow: hidden or will-change).
 */
export const TavernCard = React.memo(function TavernCard({
  variant = "surface",
  className = "",
  children,
  ref,
  // Intentionally ignored in Calm Modern Dark redesign for backwards compatibility
  rivets: _rivets,
  scrollTrim: _scrollTrim,
  ...rest
}: TavernCardProps) {
  return (
    <div
      ref={ref}
      className={`rounded-2xl [contain:layout_style] eu-card-elevate ${VARIANT_CLASS[variant]} ${className}`}
      {...rest}
    >
      <div className="relative z-10">{children}</div>
    </div>
  );
});
