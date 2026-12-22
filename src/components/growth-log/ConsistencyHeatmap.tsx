"use client";

import React, { useState } from "react";
import type { HeatmapCell } from "@/lib/engine";
import { useLanguage } from "@/components/providers/PreferencesProvider";

const CELL_STYLES: Record<HeatmapCell["status"], string> = {
  disciplined: "bg-verdant/85 border-verdant",
  partial: "bg-amber-lantern/75 border-amber-lantern/85",
  missed: "bg-crimson/80 border-crimson",
  inn_rest: "bg-[#5a79a6]/85 border-[#48658f]/90",
  today: "bg-amber-lantern/20 border-amber-lantern ring-1 ring-amber-lantern/70",
  empty: "bg-tavern-walnut/65 border-tavern-border",
};

export const ConsistencyHeatmap = React.memo(function ConsistencyHeatmap({
  cells,
}: {
  cells: HeatmapCell[];
}) {
  const { dict, interpolate } = useLanguage();
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(
    () => (cells.find((c) => c.status !== "empty") ?? cells[cells.length - 1])?.dayKey ?? null
  );

  const selected =
    (selectedDayKey ? cells.find((c) => c.dayKey === selectedDayKey) : null) ??
    cells.find((c) => c.status !== "empty") ??
    cells[cells.length - 1] ??
    null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-14 gap-1.5 sm:gap-2">
        {cells.map((cell) => {
          const isSelected = selected?.dayKey === cell.dayKey;
          const statusLabel = dict.heatmap.status[cell.status];
          const cellLabel = `${cell.dayKey}: ${statusLabel}`;
          return (
            <button
              key={cell.dayKey}
              type="button"
              onClick={() => setSelectedDayKey(cell.dayKey)}
              aria-label={cellLabel}
              aria-pressed={isSelected}
              title={cellLabel}
              className={`aspect-square w-full rounded-[4px] border transition-transform duration-150 hover:scale-110 ${
                CELL_STYLES[cell.status]
              } ${isSelected ? "ring-2 ring-parchment/80" : ""}`}
            />
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ash">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-verdant/85" /> {dict.heatmap.legend.completed}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-amber-lantern/75" /> {dict.heatmap.legend.partial}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-crimson/80" /> {dict.heatmap.legend.missed}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#5a79a6]/85 border border-[#48658f]/70" /> {dict.heatmap.legend.plannedRest}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-amber-lantern bg-amber-lantern/20" />{" "}
          {dict.heatmap.legend.today}
        </span>
      </div>

      {/* Selected Day Inspector */}
      {selected && (
        <div className="rounded-lg border border-tavern-border bg-tavern-walnut/50 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num font-semibold text-parchment">{selected.dayKey}</span>
            <span className="text-gold">{dict.heatmap.status[selected.status]}</span>
          </div>
          {selected.status !== "empty" && selected.status !== "today" && (
            <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
              <span className="font-mono-num text-verdant">
                {interpolate(dict.heatmap.xpEarned, { xp: selected.xpEarned })}
              </span>
              {selected.xpDecayed > 0 && (
                <span className="font-mono-num text-crimson">
                  {interpolate(dict.heatmap.xpDecayed, { xp: selected.xpDecayed })}
                </span>
              )}
            </div>
          )}
          {selected.winNote && (
            <p className="mt-1.5 italic text-parchment/85">&ldquo;{selected.winNote}&rdquo;</p>
          )}
        </div>
      )}
    </div>
  );
});
