"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  disabled?: boolean;
  onTimerComplete: (quest: Quest) => void;
}

/**
 * Isolated per-quest focus timer leaf component.
 * Subscribes only to its own questId and ticks locally when running so the parent
 * Today board never re-renders while the countdown ticks.
 */
export const QuestFocusTimer = React.memo(function QuestFocusTimer({
  quest,
  disabled = false,
  onTimerComplete,
}: QuestFocusTimerProps) {
  const parsed = useMemo(() => parseDurationMinutesFromTitle(quest.title), [quest.title]);
  const defaultDurationMs = parsed.minutes * 60_000;

  const [entry, setEntry] = useState<TimerEntry>(() =>
    focusTimerStore.getEntry(quest.id, defaultDurationMs)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const firedFinishRef = useRef(false);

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

  if (disabled) return null;

  const remainingMs = computeRemainingMs(entry, nowMs);
  const isRunning = entry.status === "running";
  const isPaused = entry.status === "paused";
  const isFinished = entry.status === "finished";
  const isActive = isRunning || isPaused || isFinished;

  const progressRatio =
    entry.durationMs > 0
      ? Math.max(0, Math.min(1, 1 - remainingMs / entry.durationMs))
      : 0;

  function handleStartOrResume(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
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

  function handleCycleDuration(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    const curMins = Math.round(entry.durationMs / 60_000);
    const idx = PRESET_MINUTES.indexOf(curMins as (typeof PRESET_MINUTES)[number]);
    const nextMins = PRESET_MINUTES[(idx + 1) % PRESET_MINUTES.length];
    focusTimerStore.setDuration(quest.id, nextMins * 60_000);
  }

  return (
    <>
      <div
        className="inline-flex shrink-0 items-center gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        {!isActive ? (
          <div className="inline-flex items-center rounded-full border border-white/[0.08] bg-[#161310]">
            {!parsed.detected && (
              <button
                type="button"
                onClick={handleCycleDuration}
                title="Change focus duration"
                className="font-mono-num rounded-l-full px-2 py-1 text-[11px] text-ash transition-colors hover:text-parchment"
              >
                {Math.round(entry.durationMs / 60_000)}m
              </button>
            )}
            <button
              type="button"
              onClick={handleStartOrResume}
              title={`Start ${Math.round(entry.durationMs / 60_000)}m focus timer`}
              aria-label={`Start focus timer for ${quest.title}`}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-ash transition-colors hover:text-amber-lantern ${
                parsed.detected
                  ? "rounded-full"
                  : "rounded-r-full border-l border-white/[0.08]"
              }`}
            >
              <Play className="h-3 w-3 fill-current" />
              {parsed.detected && (
                <span className="font-mono-num">{Math.round(entry.durationMs / 60_000)}m</span>
              )}
            </button>
          </div>
        ) : (
          <div
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
              isRunning
                ? "border-amber-lantern/45 bg-amber-lantern/10"
                : isFinished
                ? "border-verdant/45 bg-verdant/10"
                : "border-white/15 bg-[#161310]"
            }`}
          >
            <span
              className={`font-mono-num px-1 text-[11px] font-medium ${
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
