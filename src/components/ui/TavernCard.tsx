import React from "react";

type CardVariant = "wood" | "scroll" | "ember" | "crimson" | "surface" | "elevated" | "amber";

interface TavernCardProps extends React.HTMLAttributes<HTMLDivElement> {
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
 * Calm Modern Dark card surface — clean hairlines, layout/paint containment,
 * zero noisy chrome so the user's vision, quests, and patterns stay front and center.
 */
export const TavernCard = React.memo(function TavernCard({
  variant = "surface",
  className = "",
  children,
  // Intentionally ignored in Calm Modern Dark redesign for backwards compatibility
  rivets: _rivets,
  scrollTrim: _scrollTrim,
  ...rest
}: TavernCardProps) {
  return (
    <div
      className={`rounded-2xl overflow-hidden [contain:layout_paint] ${VARIANT_CLASS[variant]} ${className}`}
      {...rest}
    >
      <div className="relative z-10">{children}</div>
    </div>
  );
});
