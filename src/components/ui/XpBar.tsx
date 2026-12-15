import React from "react";
import type { SkillStatus } from "@/lib/engine";

interface XpBarProps {
  current: number;
  target: number;
  status?: SkillStatus;
  compact?: boolean;
}

export const XpBar = React.memo(function XpBar({
  current,
  target,
  status = "thriving",
  compact = false,
}: XpBarProps) {
  const ratio = Math.max(0, Math.min(1, current / Math.max(1, target)));

  const fillGradient =
    status === "decaying"
      ? "from-crimson/90 via-crimson to-ember"
      : status === "rusty"
      ? "from-ember/80 via-amber-lantern/80 to-amber-lantern"
      : "from-ember via-amber-lantern to-[#ffd479]";

  return (
    <div className="w-full">
      <div
        className={`xp-track w-full overflow-hidden rounded-full ${
          compact ? "h-1.5" : "h-2.5"
        }`}
      >
        <div
          className={`h-full w-full origin-left rounded-full bg-gradient-to-r ${fillGradient} transition-transform duration-300`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  );
});

export const SkillStatusBadge = React.memo(function SkillStatusBadge({
  status,
}: {
  status: SkillStatus;
}) {
  if (status === "thriving") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-verdant/35 bg-verdant/10 px-2 py-0.5 text-[11px] font-medium text-[#8ad195]">
        <span className="h-1.5 w-1.5 rounded-full bg-verdant" />
        Thriving
      </span>
    );
  }
  if (status === "steady") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[11px] font-medium text-parchment/80">
        Steady
      </span>
    );
  }
  if (status === "rusty") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-lantern/45 bg-amber-lantern/15 px-2 py-0.5 text-[11px] font-medium text-amber-lantern">
        Rusty • Decay Soon
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-crimson/55 bg-crimson/20 px-2 py-0.5 text-[11px] font-medium text-[#ff937d]">
      Decaying
    </span>
  );
});
