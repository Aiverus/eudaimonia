"use client";

import React, { useState } from "react";
import type { HeatmapCell } from "@/lib/engine";

const CELL_STYLES: Record<HeatmapCell["status"], string> = {
  disciplined: "bg-verdant/85 border-verdant",
  partial: "bg-amber-lantern/70 border-amber-lantern/80",
  missed: "bg-crimson/80 border-crimson",
  inn_rest: "bg-[#637fa8]/75 border-[#87a8d6]/70",
  today: "bg-amber-lantern/20 border-amber-lantern ring-1 ring-amber-lantern/70",
  empty: "bg-[#17120e] border-gold/12",
};

const STATUS_LABEL: Record<HeatmapCell["status"], string> = {
  disciplined: "Disciplined Oath",
  partial: "Partial (Punishment Risk)",
  missed: "Missed Midnight",
  inn_rest: "Inn Rest Sanctuary",
  today: "Active Today",
  empty: "Before Journey / No Log",
};

export const ConsistencyHeatmap = React.memo(function ConsistencyHeatmap({
  cells,
}: {
  cells: HeatmapCell[];
}) {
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
          const cellLabel = `${cell.dayKey}: ${STATUS_LABEL[cell.status]}`;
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
          <span className="h-2.5 w-2.5 rounded-xs bg-verdant/85" /> Disciplined
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-amber-lantern/70" /> Partial
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-crimson/80" /> Missed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#637fa8]/75" /> Inn Rest
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-amber-lantern bg-amber-lantern/20" />{" "}
          Today
        </span>
      </div>

      {/* Selected Day Inspector */}
      {selected && (
        <div className="rounded-lg border border-gold/20 bg-[#15110e] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num font-semibold text-parchment">{selected.dayKey}</span>
            <span className="text-gold">{STATUS_LABEL[selected.status]}</span>
          </div>
          {selected.status !== "empty" && selected.status !== "today" && (
            <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
              <span className="font-mono-num text-verdant">+{selected.xpEarned} XP earned</span>
              {selected.xpDecayed > 0 && (
                <span className="font-mono-num text-[#ff937d]">
                  -{selected.xpDecayed} XP decayed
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
