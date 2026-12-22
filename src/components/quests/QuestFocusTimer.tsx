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
import { useLanguage } from "@/components/providers/PreferencesProvider";

interface QuestFocusTimerProps {
  quest: Quest;
  estimatedMinutes?: number;
  disabled?: boolean;
  controlsClassName?: string;
  onTimerComplete: (quest: Quest) => void;
  onBeforeStatusChange?: (
    questId: string,
    nextActive: boolean,
    sourceCardEl: HTMLElement | null
  ) => void;
  onActiveQuestChange?: (questId: string, isRunning: boolean) => void;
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
  controlsClassName = "",
  onTimerComplete,
  onBeforeStatusChange,
  onActiveQuestChange,
}: QuestFocusTimerProps) {
  const { lang, dict, interpolate } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;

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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const prevRunningRef = useRef(false);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const defaultDurationMsRef = useRef(defaultDurationMs);
  defaultDurationMsRef.current = defaultDurationMs;
  const onBeforeStatusChangeRef = useRef(onBeforeStatusChange);
  onBeforeStatusChangeRef.current = onBeforeStatusChange;
  const onActiveQuestChangeRef = useRef(onActiveQuestChange);
  onActiveQuestChangeRef.current = onActiveQuestChange;

  function getSourceCardEl(): HTMLElement | null {
    return rootRef.current?.closest<HTMLElement>("[data-quest-card]") ?? null;
  }

  // Sync with store (also handles hydration on client mount & pausing when another quest starts).
  // Emits onActiveQuestChange strictly when running state transitions — NEVER on the 1s tick.
  useEffect(() => {
    const sync = () => {
      const next = focusTimerStore.getEntry(quest.id, defaultDurationMsRef.current);
      setEntry(next);
      setNowMs(Date.now());
      if (next.status !== "finished") {
        firedFinishRef.current = false;
      }
      const nextRunning = !disabledRef.current && next.status === "running";
      if (nextRunning !== prevRunningRef.current) {
        prevRunningRef.current = nextRunning;
        onActiveQuestChangeRef.current?.(quest.id, nextRunning);
      }
    };
    sync();
    const unsub = focusTimerStore.subscribe(quest.id, sync);
    return () => {
      unsub();
      if (prevRunningRef.current) {
        prevRunningRef.current = false;
        onActiveQuestChangeRef.current?.(quest.id, false);
      }
    };
  }, [quest.id]);

  // Reflect capacity-mode defaultDurationMs changes immediately on idle non-custom timers
  useEffect(() => {
    setEntry(focusTimerStore.getEntry(quest.id, defaultDurationMs));
  }, [quest.id, defaultDurationMs]);

  // Reset running timer cleanly if quest is completed manually or day closes
  useEffect(() => {
    if (disabled && entry.status === "running") {
      onBeforeStatusChangeRef.current?.(quest.id, false, getSourceCardEl());
      focusTimerStore.reset(quest.id, defaultDurationMs);
    }
    if (disabled) {
      setPickerOpen(false);
      if (prevRunningRef.current) {
        prevRunningRef.current = false;
        onActiveQuestChangeRef.current?.(quest.id, false);
      }
    }
  }, [disabled, entry.status, quest.id, defaultDurationMs]);

  // Tick ONLY while this specific card's timer is running, re-rendering at most 1x/sec
  // (when the displayed second actually changes) while keeping 250ms timestamp precision.
  useEffect(() => {
    if (entry.status !== "running" || disabled) return;

    let lastDisplayedSec = -1;

    const tick = () => {
      const currentNow = Date.now();
      const rem = computeRemainingMs(entry, currentNow);
      if (rem <= 0 && !firedFinishRef.current) {
        firedFinishRef.current = true;
        setNowMs(currentNow);
        onBeforeStatusChangeRef.current?.(quest.id, false, getSourceCardEl());
        focusTimerStore.markFinished(quest.id);
        notifyTimerFinished(quest.title, langRef.current);
        onTimerComplete(quest);
        return;
      }
      const nextSec = Math.ceil(Math.max(0, rem) / 1000);
      if (nextSec !== lastDisplayedSec) {
        lastDisplayedSec = nextSec;
        setNowMs(currentNow);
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
    if (!rect || (rect.width === 0 && rect.height === 0) || typeof window === "undefined") {
      return null;
    }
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
    onBeforeStatusChangeRef.current?.(quest.id, true, getSourceCardEl());
    focusTimerStore.start(quest.id, defaultDurationMs);
  }

  function handlePause(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    onBeforeStatusChangeRef.current?.(quest.id, false, getSourceCardEl());
    focusTimerStore.pause(quest.id);
  }

  function handleReset(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    firedFinishRef.current = false;
    onBeforeStatusChangeRef.current?.(quest.id, false, getSourceCardEl());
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
            aria-label={interpolate(dict.tavern.timer.selectDurationAria, {
              title: quest.title,
            })}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: popoverCoords.top,
              right: popoverCoords.right,
              transform: popoverCoords.openAbove ? "translateY(-100%)" : undefined,
            }}
            className="z-50 inline-flex items-center gap-1 rounded-xl border border-tavern-border bg-tavern-surface p-1 shadow-lg"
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
                      : "border border-transparent text-ash hover:bg-tavern-walnut hover:text-parchment"
                  }`}
                >
                  {interpolate(dict.common.minutesShort, { count: mins })}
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
        ref={rootRef}
        className={`inline-flex shrink-0 items-center gap-1 ${controlsClassName}`.trim()}
        onClick={(e) => e.stopPropagation()}
      >
        {!isActive ? (
          <div
            ref={pillRef}
            onClick={handleStartOrResume}
            onContextMenu={handleContextMenu}
            title={interpolate(dict.tavern.timer.startTitle, {
              minutes: displayMinutes,
            })}
            className="inline-flex min-w-[74px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-tavern-border bg-tavern-bg px-2.5 py-1 text-[11px] font-medium text-ash transition-colors hover:border-amber-lantern/50 hover:text-parchment"
          >
            <button
              type="button"
              onClick={handleStartOrResume}
              title={interpolate(dict.tavern.timer.startTitle, {
                minutes: displayMinutes,
              })}
              aria-label={interpolate(dict.tavern.timer.startAria, {
                minutes: displayMinutes,
                title: quest.title,
              })}
              className="inline-flex items-center justify-center text-ash transition-colors hover:text-amber-lantern focus:outline-none"
            >
              <Play className="h-3 w-3 shrink-0 fill-current" />
            </button>
            <button
              type="button"
              onClick={handleTogglePicker}
              title={dict.tavern.timer.changeDurationTitle}
              aria-label={interpolate(dict.tavern.timer.changeDurationAria, {
                minutes: displayMinutes,
                title: quest.title,
              })}
              aria-haspopup="menu"
              aria-expanded={pickerOpen}
              className="font-mono-num tabular-nums leading-none text-ash transition-colors hover:text-parchment hover:underline hover:decoration-amber-lantern/60 hover:underline-offset-2 focus:outline-none"
            >
              {interpolate(dict.common.minutesShort, { count: displayMinutes })}
            </button>
          </div>
        ) : (
          <div
            className={`inline-flex min-w-[74px] items-center justify-center gap-1 rounded-full border px-2 py-0.5 ${
              isRunning
                ? "border-amber-lantern/45 bg-amber-lantern/10"
                : isFinished
                ? "border-verdant/45 bg-verdant/10"
                : "border-tavern-border bg-tavern-bg"
            }`}
          >
            {isRunning && (
              <span
                aria-hidden="true"
                className="focus-indicator-dot ml-0.5 shrink-0"
              />
            )}

            <span
              className={`eu-timer-readout px-0.5 text-center text-[11px] font-medium ${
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
                title={dict.tavern.timer.pauseTitle}
                aria-label={interpolate(dict.tavern.timer.pauseAria, {
                  title: quest.title,
                })}
                className="rounded-full p-1 text-amber-lantern transition-colors hover:bg-amber-lantern/15"
              >
                <Pause className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartOrResume}
                title={
                  isFinished
                    ? dict.tavern.timer.restartTitle
                    : dict.tavern.timer.resumeTitle
                }
                aria-label={interpolate(dict.tavern.timer.resumeAria, {
                  title: quest.title,
                })}
                className="rounded-full p-1 text-parchment transition-colors hover:bg-tavern-walnut hover:text-amber-lantern"
              >
                <Play className="h-3 w-3 fill-current" />
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              title={dict.tavern.timer.resetTitle}
              aria-label={interpolate(dict.tavern.timer.resetAria, {
                title: quest.title,
              })}
              className="rounded-full p-1 text-ash transition-colors hover:bg-tavern-walnut hover:text-parchment"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {popoverNode}

      {/* Masked bottom-edge progress bar (clip-path only) */}
      {isActive && (
        <div className="pointer-events-none absolute inset-x-3 bottom-0">
          <div
            role="progressbar"
            aria-label={interpolate(dict.tavern.timer.progressAria, {
              title: quest.title,
            })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressRatio * 100)}
            className="eu-progress-track h-[2px] w-full"
          >
            <div
              className={`eu-progress-fill ${
                isRunning ? "eu-progress-fill--live" : ""
              } ${isFinished ? "eu-progress-fill--verdant" : ""}`.trim()}
              style={{ "--progress-ratio": progressRatio } as React.CSSProperties}
            />
          </div>
        </div>
      )}
    </>
  );
});
