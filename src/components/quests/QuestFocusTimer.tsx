"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CloudRain,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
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
import {
  AMBIENT_SOUNDSCAPES,
  ambientAudioEngine,
  type AmbientAudioState,
  type AmbientSoundscape,
} from "@/lib/timer/ambientAudio";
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

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      !el.hasAttribute("disabled") &&
      el.getAttribute("aria-hidden") !== "true" &&
      (el.offsetParent !== null || el === document.activeElement)
  );
}

function SoundscapeIcon({
  id,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  id: AmbientSoundscape;
  className?: string;
}) {
  if (id === "hearth") return <Flame className={className} />;
  if (id === "rain") return <CloudRain className={className} />;
  return <Waves className={className} />;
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
  const isVi = lang === "vi";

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

  // Ambient Audio & Focus View state
  const [ambientState, setAmbientState] = useState<AmbientAudioState>(() =>
    ambientAudioEngine.getState()
  );
  const [audioPopoverOpen, setAudioPopoverOpen] = useState(false);
  const [audioPopoverCoords, setAudioPopoverCoords] = useState<PopoverCoords | null>(null);
  const [focusViewOpen, setFocusViewOpen] = useState(false);

  const firedFinishRef = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const audioBtnRef = useRef<HTMLButtonElement | null>(null);
  const audioPopoverRef = useRef<HTMLDivElement | null>(null);
  const focusViewRef = useRef<HTMLDivElement | null>(null);
  const prevRunningRef = useRef(false);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const defaultDurationMsRef = useRef(defaultDurationMs);
  defaultDurationMsRef.current = defaultDurationMs;
  const onBeforeStatusChangeRef = useRef(onBeforeStatusChange);
  onBeforeStatusChangeRef.current = onBeforeStatusChange;
  const onActiveQuestChangeRef = useRef(onActiveQuestChange);
  onActiveQuestChangeRef.current = onActiveQuestChange;

  const isRunning = entry.status === "running";
  const isPaused = entry.status === "paused";
  const isFinished = entry.status === "finished";
  const isActive = isRunning || isPaused || isFinished;
  const showWorkspaceControls = isRunning || isPaused;

  function getSourceCardEl(): HTMLElement | null {
    return rootRef.current?.closest<HTMLElement>("[data-quest-card]") ?? null;
  }

  // Sync with timer store (also handles hydration on client mount & pausing when another quest starts).
  // Emits onActiveQuestChange strictly when running state transitions — NEVER on the 1s tick.
  useEffect(() => {
    const sync = () => {
      const next = focusTimerStore.getEntry(quest.id, defaultDurationMsRef.current);
      setEntry(next);
      setNowMs(Date.now());
      if (next.status !== "finished") {
        firedFinishRef.current = false;
      }
      if (next.status === "idle") {
        setFocusViewOpen(false);
        setAudioPopoverOpen(false);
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

  // Subscribe to ambientAudioEngine only while workspace controls / overlays are active
  // so idle quest cards never re-render on volume/soundscape changes.
  useEffect(() => {
    if (!showWorkspaceControls && !focusViewOpen && !audioPopoverOpen) return;
    setAmbientState(ambientAudioEngine.getState());
    return ambientAudioEngine.subscribe(() => {
      setAmbientState(ambientAudioEngine.getState());
    });
  }, [showWorkspaceControls, focusViewOpen, audioPopoverOpen]);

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
      setAudioPopoverOpen(false);
      setFocusViewOpen(false);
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
        setFocusViewOpen(false);
        setAudioPopoverOpen(false);
        ambientAudioEngine.stop();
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

  // Close ambient audio popover on outside click, Escape, scroll, or resize
  useEffect(() => {
    if (!audioPopoverOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        audioBtnRef.current?.contains(target) ||
        audioPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setAudioPopoverOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setAudioPopoverOpen(false);
      }
    };

    const handleViewportChange = () => {
      setAudioPopoverOpen(false);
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
  }, [audioPopoverOpen]);

  // Focus View scroll-lock, focus trap, Escape key exit, and focus restoration
  useEffect(() => {
    if (!focusViewOpen || disabled) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const scrollContainer = document.querySelector<HTMLElement>("[data-app-scroll-container]");
    const prevContainerOverflow = scrollContainer?.style.overflow ?? "";
    if (scrollContainer) {
      scrollContainer.style.overflow = "hidden";
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setFocusViewOpen(false);
        return;
      }

      if (event.key === "Tab") {
        const dialog = focusViewRef.current;
        if (!dialog) return;

        const focusables = getFocusableElements(dialog);
        if (focusables.length === 0) {
          event.preventDefault();
          dialog.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialog.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (active === last || !dialog.contains(active)) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    focusViewRef.current?.focus();

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      if (scrollContainer) {
        scrollContainer.style.overflow = prevContainerOverflow;
      }
      window.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [focusViewOpen, disabled]);

  if (disabled) return null;

  const remainingMs = computeRemainingMs(entry, nowMs);
  const displayMinutes = Math.max(1, Math.round(entry.durationMs / 60_000));

  const progressRatio =
    entry.durationMs > 0
      ? Math.max(0, Math.min(1, 1 - remainingMs / entry.durationMs))
      : 0;

  function computePopoverCoordsFor(
    el: HTMLElement | null,
    estimatedHeight: number
  ): PopoverCoords | null {
    const rect = el?.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0) || typeof window === "undefined") {
      return null;
    }
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    return {
      top: openAbove ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
      openAbove,
    };
  }

  function openPicker() {
    const coords = computePopoverCoordsFor(pillRef.current, 56);
    if (coords) {
      setPopoverCoords(coords);
      setPickerOpen(true);
    }
  }

  function openAudioPopover() {
    const coords = computePopoverCoordsFor(audioBtnRef.current, 210);
    if (coords) {
      setAudioPopoverCoords(coords);
      setAudioPopoverOpen(true);
    }
  }

  function handleStartOrResume(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    setPickerOpen(false);
    setAudioPopoverOpen(false);
    firedFinishRef.current = false;
    onBeforeStatusChangeRef.current?.(quest.id, true, getSourceCardEl());
    focusTimerStore.start(quest.id, defaultDurationMs);
    setFocusViewOpen(true);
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
    setFocusViewOpen(false);
    setAudioPopoverOpen(false);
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

  function handleAmbientButtonClick(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    const wasPlaying = ambientAudioEngine.getState().playing;
    if (!wasPlaying) {
      ambientAudioEngine.play();
      openAudioPopover();
    } else if (audioPopoverOpen) {
      setAudioPopoverOpen(false);
    } else {
      ambientAudioEngine.stop();
    }
  }

  function handleAmbientContextMenu(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    if (audioPopoverOpen) {
      setAudioPopoverOpen(false);
    } else {
      openAudioPopover();
    }
  }

  function handleSelectSoundscape(e: React.MouseEvent, soundscape: AmbientSoundscape) {
    e.stopPropagation();
    e.preventDefault();
    const current = ambientAudioEngine.getState();
    if (!current.playing) {
      ambientAudioEngine.play(soundscape);
    } else {
      ambientAudioEngine.setSoundscape(soundscape);
    }
  }

  function handleToggleAmbientInline(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    ambientAudioEngine.toggle();
  }

  function handleVolumeChange(e: React.ChangeEvent<HTMLInputElement>) {
    e.stopPropagation();
    const nextVol = Number(e.target.value);
    if (Number.isFinite(nextVol)) {
      ambientAudioEngine.setVolume(nextVol);
    }
  }

  function handleOpenFocusView(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    setAudioPopoverOpen(false);
    setPickerOpen(false);
    setFocusViewOpen(true);
  }

  function handleCloseFocusView(e?: React.MouseEvent) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setFocusViewOpen(false);
  }

  const labels = {
    ambientAudio: isVi ? "Âm thanh nền" : "Ambient Audio",
    ambientToggleTitle: ambientState.playing
      ? isVi
        ? "Tắt âm thanh nền (chuột phải để đổi âm thanh)"
        : "Mute ambient audio (right-click for soundscapes)"
      : isVi
      ? "Bật âm thanh nền tập trung"
      : "Play ambient soundscape",
    ambientMute: isVi ? "Tắt tiếng" : "Mute",
    ambientPlay: isVi ? "Phát" : "Play",
    volumeAria: isVi ? "Âm lượng âm thanh nền" : "Ambient audio volume",
    openFocusView: isVi ? "Mở chế độ Tập trung" : "Open Focus View",
    exitFocusView: isVi ? "Thoát chế độ Tập trung" : "Exit Focus View",
    focusModeBadge: isVi ? "Chế độ Tập trung" : "Focus View",
    pausedBadge: isVi ? "Đang tạm dừng" : "Paused",
    completePercent: `${Math.round(progressRatio * 100)}%`,
  };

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

  const audioPopoverNode =
    audioPopoverOpen && audioPopoverCoords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={audioPopoverRef}
            role="dialog"
            aria-label={labels.ambientAudio}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: audioPopoverCoords.top,
              right: audioPopoverCoords.right,
              transform: audioPopoverCoords.openAbove ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-56 rounded-xl border border-tavern-border bg-tavern-surface p-2.5 shadow-lg"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-wide text-parchment">
                {labels.ambientAudio}
              </span>
              <button
                type="button"
                onClick={handleToggleAmbientInline}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  ambientState.playing
                    ? "border-amber-lantern/45 bg-amber-lantern/15 text-amber-lantern"
                    : "border-tavern-border bg-tavern-bg text-ash hover:text-parchment"
                }`}
              >
                {ambientState.playing ? (
                  <>
                    <Volume2 className="h-3 w-3" />
                    <span>{labels.ambientMute}</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3 w-3" />
                    <span>{labels.ambientPlay}</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-col gap-1">
              {AMBIENT_SOUNDSCAPES.map((item) => {
                const selected = ambientState.soundscape === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected && ambientState.playing}
                    onClick={(e) => handleSelectSoundscape(e, item.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                      selected
                        ? "border-amber-lantern/45 bg-amber-lantern/12 text-amber-lantern"
                        : "border-transparent text-ash hover:bg-tavern-walnut hover:text-parchment"
                    }`}
                  >
                    <SoundscapeIcon id={item.id} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-medium">{item.label[lang]}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center gap-2 border-t border-tavern-border/70 pt-2">
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-ash" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={ambientState.volume}
                onChange={handleVolumeChange}
                aria-label={labels.volumeAria}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-tavern-border accent-amber-lantern"
              />
              <span className="font-mono-num tabular-nums w-7 text-right text-[10px] text-ash">
                {Math.round(ambientState.volume * 100)}%
              </span>
            </div>
          </div>,
          document.body
        )
      : null;

  const focusViewNode =
    focusViewOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={focusViewRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${labels.focusModeBadge}: ${quest.title}`}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain bg-tavern-bg/95 backdrop-blur-md focus:outline-none"
          >
            {/* Top bar */}
            <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 pt-6 sm:px-8 sm:pt-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-tavern-border bg-tavern-surface/80 px-3 py-1 text-xs font-medium text-ash">
                {isRunning ? (
                  <span
                    aria-hidden="true"
                    className="focus-indicator-dot shrink-0"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-ash/50"
                  />
                )}
                <span className={isRunning ? "text-amber-lantern" : "text-ash"}>
                  {isRunning ? labels.focusModeBadge : labels.pausedBadge}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCloseFocusView}
                title={`${labels.exitFocusView} (Esc)`}
                aria-label={labels.exitFocusView}
                className="inline-flex items-center gap-1.5 rounded-full border border-tavern-border bg-tavern-surface/80 px-3.5 py-1.5 text-xs font-medium text-ash transition-colors hover:border-amber-lantern/45 hover:text-parchment"
              >
                <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.exitFocusView}</span>
              </button>
            </div>

            {/* Centerpiece workspace */}
            <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-8 text-center">
              <h2 className="max-w-xl text-xl font-semibold tracking-tight text-parchment sm:text-2xl">
                {quest.title}
              </h2>

              {quest.description && (
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-ash">
                  {quest.description}
                </p>
              )}

              {/* Large tabular-nums countdown */}
              <div className="mt-8 sm:mt-10">
                <div
                  className={`font-mono font-mono-num tabular-nums text-6xl font-semibold tracking-tight sm:text-7xl md:text-8xl ${
                    isRunning
                      ? "text-amber-lantern"
                      : isFinished
                      ? "text-verdant"
                      : "text-parchment"
                  }`}
                >
                  {formatMmSs(remainingMs)}
                </div>
              </div>

              {/* Subtle warm amber progress bar */}
              <div className="mt-6 w-full max-w-md">
                <div
                  role="progressbar"
                  aria-label={interpolate(dict.tavern.timer.progressAria, {
                    title: quest.title,
                  })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progressRatio * 100)}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-tavern-border/60"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                      isFinished ? "bg-verdant" : "bg-amber-lantern"
                    }`}
                    style={{ width: `${Math.round(progressRatio * 1000) / 10}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-ash">
                  <span className="font-mono-num tabular-nums">
                    {interpolate(dict.common.minutesShort, { count: displayMinutes })}
                  </span>
                  <span className="font-mono-num tabular-nums">{labels.completePercent}</span>
                </div>
              </div>

              {/* Primary playback controls */}
              <div className="mt-8 flex items-center justify-center gap-3">
                {isRunning ? (
                  <button
                    type="button"
                    onClick={handlePause}
                    aria-label={interpolate(dict.tavern.timer.pauseAria, {
                      title: quest.title,
                    })}
                    className="inline-flex items-center gap-2 rounded-full border border-amber-lantern/50 bg-amber-lantern/15 px-6 py-2.5 text-sm font-medium text-amber-lantern transition-colors hover:bg-amber-lantern/25"
                  >
                    <Pause className="h-4 w-4" />
                    <span>{dict.tavern.timer.pauseTitle}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartOrResume}
                    aria-label={interpolate(dict.tavern.timer.resumeAria, {
                      title: quest.title,
                    })}
                    className="inline-flex items-center gap-2 rounded-full border border-amber-lantern/50 bg-amber-lantern/15 px-6 py-2.5 text-sm font-medium text-amber-lantern transition-colors hover:bg-amber-lantern/25"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>
                      {isFinished
                        ? dict.tavern.timer.restartTitle
                        : dict.tavern.timer.resumeTitle}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  aria-label={interpolate(dict.tavern.timer.resetAria, {
                    title: quest.title,
                  })}
                  className="inline-flex items-center gap-2 rounded-full border border-tavern-border bg-tavern-surface px-4 py-2.5 text-sm font-medium text-ash transition-colors hover:bg-tavern-walnut hover:text-parchment"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{dict.tavern.timer.resetTitle}</span>
                </button>
              </div>

              {/* Inline Ambient Audio soundscape bar */}
              <div className="mt-10 w-full max-w-lg rounded-2xl border border-tavern-border bg-tavern-surface/85 p-4 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleAmbientInline}
                      aria-label={labels.ambientToggleTitle}
                      aria-pressed={ambientState.playing}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                        ambientState.playing
                          ? "border-amber-lantern/45 bg-amber-lantern/15 text-amber-lantern"
                          : "border-tavern-border bg-tavern-bg text-ash hover:text-parchment"
                      }`}
                    >
                      {ambientState.playing ? (
                        <Volume2 className="h-4 w-4" />
                      ) : (
                        <VolumeX className="h-4 w-4" />
                      )}
                    </button>
                    <span className="text-xs font-semibold text-parchment">
                      {labels.ambientAudio}
                    </span>
                  </div>

                  {/* Subtle volume slider */}
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={ambientState.volume}
                      onChange={handleVolumeChange}
                      aria-label={labels.volumeAria}
                      className="h-1.5 w-24 cursor-pointer appearance-none rounded-full bg-tavern-border accent-amber-lantern sm:w-28"
                    />
                    <span className="font-mono-num tabular-nums w-8 text-right text-[11px] text-ash">
                      {Math.round(ambientState.volume * 100)}%
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {AMBIENT_SOUNDSCAPES.map((item) => {
                    const selected = ambientState.soundscape === item.id;
                    const activeSelected = selected && ambientState.playing;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={activeSelected}
                        onClick={(e) => handleSelectSoundscape(e, item.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
                          activeSelected
                            ? "border-amber-lantern/50 bg-amber-lantern/15 text-amber-lantern"
                            : selected
                            ? "border-tavern-border bg-tavern-walnut/80 text-parchment"
                            : "border-tavern-border/60 bg-tavern-bg/60 text-ash hover:border-tavern-border hover:text-parchment"
                        }`}
                      >
                        <SoundscapeIcon id={item.id} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label[lang]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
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
              className={`eu-timer-readout tabular-nums px-0.5 text-center text-[11px] font-medium ${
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

            {showWorkspaceControls && (
              <>
                <span
                  aria-hidden="true"
                  className="mx-0.5 h-3 w-px shrink-0 bg-tavern-border/80"
                />
                <button
                  ref={audioBtnRef}
                  type="button"
                  onClick={handleAmbientButtonClick}
                  onContextMenu={handleAmbientContextMenu}
                  title={labels.ambientToggleTitle}
                  aria-label={labels.ambientToggleTitle}
                  aria-haspopup="dialog"
                  aria-expanded={audioPopoverOpen}
                  className={`rounded-full p-1 transition-colors ${
                    ambientState.playing
                      ? "bg-amber-lantern/15 text-amber-lantern hover:bg-amber-lantern/25"
                      : "text-ash hover:bg-tavern-walnut hover:text-parchment"
                  }`}
                >
                  {ambientState.playing ? (
                    <Volume2 className="h-3 w-3" />
                  ) : (
                    <VolumeX className="h-3 w-3" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenFocusView}
                  title={labels.openFocusView}
                  aria-label={labels.openFocusView}
                  className="rounded-full p-1 text-ash transition-colors hover:bg-tavern-walnut hover:text-parchment"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {popoverNode}
      {audioPopoverNode}
      {focusViewNode}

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
