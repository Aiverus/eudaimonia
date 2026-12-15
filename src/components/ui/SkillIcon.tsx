import React from "react";
import {
  BookOpen,
  Code2,
  Compass,
  Flame,
  Hammer,
  HeartPulse,
  Megaphone,
  ScrollText,
  Shield,
  Sparkles,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  code: Code2,
  book: BookOpen,
  heart: HeartPulse,
  megaphone: Megaphone,
  flame: Flame,
  compass: Compass,
  shield: Shield,
  scroll: ScrollText,
  sparkles: Sparkles,
  hammer: Hammer,
};

export function SkillIcon({
  icon,
  className = "h-4 w-4",
  framed = false,
}: {
  icon: string;
  className?: string;
  framed?: boolean;
}) {
  const Icon = ICON_MAP[icon] ?? Sparkles;
  if (!framed) {
    return <Icon className={className} />;
  }
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gold/30 bg-[#171310] text-amber-lantern shadow-[inset_0_1px_0_rgba(255,232,185,0.12),inset_0_0_10px_rgba(0,0,0,0.6)]">
      <Icon className={className} />
    </span>
  );
}
