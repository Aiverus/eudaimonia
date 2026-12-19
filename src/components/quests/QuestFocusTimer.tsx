"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { Quest } from "@/lib/engine";
import {
  computeRemainingMs,
  focusTimerStore,
  formatMmSs,
  notifyTimerFinished,
  parseDurationMinutesFromTitle,
  PRESET_MINUTES,
  type TimerEntry,
} from "@/lib/timer/focusTimer";

interface QuestFocusTimerProps {
  quest: Quest;
  estimatedMinutes?: number;
  disabled?: boolean;
  onTimerComplete: (quest: Quest) => void;
}

interface PopoverCoords {
  top: number;
  right: number;
  openAbove: boolean;
}

/**
 * Isolated per-quest focus timer leaf component.
 * Subscribes only to its own questId and ticks locally when running so the parent
 * Today board never re-renders while the countdown ticks.
 */
export const QuestFocusTimer = React.memo(function QuestFocusTimer({
  quest,
  estimatedMinutes,
  disabled = false,
  onTimerComplete,
}: QuestFocusTimerProps) {
  const defaultMinutes = useMemo(() => {
    const explicit = estimatedMinutes ?? quest.estimatedMinutes;
    if (typeof explicit === "number" && Number.isFinite(explicit) && explicit > 0) {
      return Math.max(1, Math.min(240, Math.round(explicit)));
    }
    return parseDurationMinutesFromTitle(quest.title).minutes;
  }, [estimatedMinutes, quest.estimatedMinutes, quest.title]);

  const defaultDurationMs = defaultMinutes * 60_000;

  const [entry, setEntry] = useState<TimerEntry>(() =>
    focusTimerStore.getEntry(quest.id, defaultDurationMs)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<PopoverCoords | null>(null);

  const firedFinishRef = useRef(false);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Sync with store (also handles hydration on client mount & pausing when another quest starts)
  useEffect(() => {
    const sync = () => {
      const next = focusTimerStore.getEntry(quest.id, defaultDurationMs);
      setEntry(next);
      setNowMs(Date.now());
      if (next.status !== "finished") {
        firedFinishRef.current = false;
      }
    };
    sync();
    return focusTimerStore.subscribe(quest.id, sync);
  }, [quest.id, defaultDurationMs]);

  // Reset running timer cleanly if quest is completed manually
  useEffect(() => {
    if (disabled && entry.status === "running") {
      focusTimerStore.reset(quest.id, defaultDurationMs);
    }
    if (disabled) {
      setPickerOpen(false);
    }
  }, [disabled, entry.status, quest.id, defaultDurationMs]);

  // Tick ONLY while this specific card's timer is running
  useEffect(() => {
    if (entry.status !== "running" || disabled) return;

    const tick = () => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      const rem = computeRemainingMs(entry, currentNow);
      if (rem <= 0 && !firedFinishRef.current) {
        firedFinishRef.current = true;
        focusTimerStore.markFinished(quest.id);
        notifyTimerFinished(quest.title);
        onTimerComplete(quest);
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    const onVisChange = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [entry, disabled, quest, onTimerComplete]);

  // Close duration picker on outside click, Escape, scroll, or resize
  useEffect(() => {
    if (!pickerOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (pillRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setPickerOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setPickerOpen(false);
      }
    };

    const handleViewportChange = () => {
      setPickerOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [pickerOpen]);

  if (disabled) return null;

  const remainingMs = computeRemainingMs(entry, nowMs);
  const isRunning = entry.status === "running";
  const isPaused = entry.status === "paused";
  const isFinished = entry.status === "finished";
  const isActive = isRunning || isPaused || isFinished;
  const displayMinutes = Math.max(1, Math.round(entry.durationMs / 60_000));

  const progressRatio =
    entry.durationMs > 0
      ? Math.max(0, Math.min(1, 1 - remainingMs / entry.durationMs))
      : 0;

  function computePopoverCoords(): PopoverCoords | null {
    const rect = pillRef.current?.getBoundingClientRect();
    if (!rect || typeof window === "undefined") return null;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < 56 && rect.top > 56;
    return {
      top: openAbove ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
      openAbove,
    };
  }

  function openPicker() {
    const coords = computePopoverCoords();
    if (coords) {
      setPopoverCoords(coords);
      setPickerOpen(true);
    }
  }

  function handleStartOrResume(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    setPickerOpen(false);
    firedFinishRef.current = false;
    focusTimerStore.start(quest.id, entry.durationMs);
  }

  function handlePause(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    focusTimerStore.pause(quest.id);
  }

  function handleReset(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    firedFinishRef.current = false;
    focusTimerStore.reset(quest.id, defaultDurationMs);
  }

  function handleTogglePicker(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    if (pickerOpen) {
      setPickerOpen(false);
    } else {
      openPicker();
    }
  }

  function handleContextMenu(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    openPicker();
  }

  function handleSelectPreset(e: React.MouseEvent, minutes: number) {
    e.stopPropagation();
    e.preventDefault();
    focusTimerStore.setDuration(quest.id, minutes * 60_000);
    setPickerOpen(false);
  }

  const popoverNode =
    pickerOpen && popoverCoords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={popoverRef}
            role="menu"
            aria-label={`Select focus duration for ${quest.title}`}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: popoverCoords.top,
              right: popoverCoords.right,
              transform: popoverCoords.openAbove ? "translateY(-100%)" : undefined,
            }}
            className="z-50 inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#1b1713] p-1 shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
          >
            {PRESET_MINUTES.map((mins) => {
              const selected = displayMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={(e) => handleSelectPreset(e, mins)}
                  className={`font-mono-num tabular-nums rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                    selected
                      ? "border border-amber-lantern/45 bg-amber-lantern/15 text-amber-lantern"
                      : "border border-transparent text-ash hover:bg-white/[0.08] hover:text-parchment"
                  }`}
                >
                  {mins}m
                </button>
              );
            })}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div
        className="inline-flex shrink-0 items-center gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        {!isActive ? (
          <div
            ref={pillRef}
            onClick={handleStartOrResume}
            onContextMenu={handleContextMenu}
            title={`Start ${displayMinutes}m timer (click duration or right-click to adjust)`}
            className="inline-flex min-w-[74px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161310] px-2.5 py-1 text-[11px] font-medium text-ash transition-colors hover:border-white/20 hover:text-parchment"
          >
            <button
              type="button"
              onClick={handleStartOrResume}
              title={`Start ${displayMinutes}m focus timer`}
              aria-label={`Start ${displayMinutes}m focus timer for ${quest.title}`}
              className="inline-flex items-center justify-center text-ash transition-colors hover:text-amber-lantern focus:outline-none"
            >
              <Play className="h-3 w-3 shrink-0 fill-current" />
            </button>
            <button
              type="button"
              onClick={handleTogglePicker}
              title="Click or right-click to change duration"
              aria-label={`Change focus duration (${displayMinutes}m) for ${quest.title}`}
              aria-haspopup="menu"
              aria-expanded={pickerOpen}
              className="font-mono-num tabular-nums leading-none text-ash transition-colors hover:text-parchment hover:underline hover:decoration-amber-lantern/60 hover:underline-offset-2 focus:outline-none"
            >
              {displayMinutes}m
            </button>
          </div>
        ) : (
          <div
            className={`inline-flex min-w-[74px] items-center justify-center gap-1 rounded-full border px-2 py-0.5 ${
              isRunning
                ? "border-amber-lantern/45 bg-amber-lantern/10"
                : isFinished
                ? "border-verdant/45 bg-verdant/10"
                : "border-white/15 bg-[#161310]"
            }`}
          >
            <span
              className={`font-mono-num tabular-nums px-1 text-[11px] font-medium ${
                isRunning
                  ? "text-amber-lantern"
                  : isFinished
                  ? "text-verdant"
                  : "text-parchment"
              }`}
            >
              {formatMmSs(remainingMs)}
            </span>

            {isRunning ? (
              <button
                type="button"
                onClick={handlePause}
                title="Pause timer"
                aria-label={`Pause timer for ${quest.title}`}
                className="rounded-full p-1 text-amber-lantern transition-colors hover:bg-amber-lantern/15"
              >
                <Pause className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartOrResume}
                title={isFinished ? "Restart timer" : "Resume timer"}
                aria-label={`Resume timer for ${quest.title}`}
                className="rounded-full p-1 text-parchment transition-colors hover:bg-white/10 hover:text-amber-lantern"
              >
                <Play className="h-3 w-3 fill-current" />
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              title="Reset timer"
              aria-label={`Reset timer for ${quest.title}`}
              className="rounded-full p-1 text-ash transition-colors hover:bg-white/10 hover:text-parchment"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {popoverNode}

      {/* Subtle bottom-edge amber progress bar (pure GPU scaleX) */}
      {isActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.05]"
        >
          <div
            className={`h-full w-full origin-left transition-transform duration-200 ${
              isFinished ? "bg-verdant" : "bg-amber-lantern"
            }`}
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      )}
    </>
  );
});
