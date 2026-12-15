import React from "react";

type CardVariant = "wood" | "scroll" | "ember" | "crimson";

interface TavernCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  rivets?: boolean;
  scrollTrim?: boolean;
}

const VARIANT_CLASS: Record<CardVariant, string> = {
  wood: "tavern-wood-panel",
  scroll: "worn-scroll-panel",
  ember: "hearth-ember-panel",
  crimson: "crimson-trial-panel",
};

/**
 * Balanced realistic RPG surface with layout/paint containment,
 * static cached grain texture (zero SVG filter cost), and optional brass corner filigree.
 */
export const TavernCard = React.memo(function TavernCard({
  variant = "wood",
  rivets = false,
  scrollTrim = false,
  className = "",
  children,
  ...rest
}: TavernCardProps) {
  return (
    <div
      className={`rounded-xl overflow-hidden [contain:layout_paint] ${VARIANT_CLASS[variant]} ${className}`}
      {...rest}
    >
      {/* Pre-baked static grain tile */}
      <div
        className="tactile-grain pointer-events-none absolute inset-0 rounded-xl"
        aria-hidden="true"
      />

      {/* Optional delicate worn brass corner accents */}
      {rivets && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <span className="absolute left-2.5 top-2.5 h-2 w-2 border-l border-t border-gold/45" />
          <span className="absolute right-2.5 top-2.5 h-2 w-2 border-r border-t border-gold/45" />
          <span className="absolute bottom-2.5 left-2.5 h-2 w-2 border-b border-l border-gold/45" />
          <span className="absolute bottom-2.5 right-2.5 h-2 w-2 border-b border-r border-gold/45" />
        </div>
      )}

      {/* Optional worn scroll top aged trim edge */}
      {scrollTrim && (
        <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-gold/45 to-transparent" />
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
});
