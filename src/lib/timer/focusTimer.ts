export type TimerStatus = "idle" | "running" | "paused" | "finished";

export interface TimerEntry {
  questId: string;
  durationMs: number;
  remainingMs: number;
  status: TimerStatus;
  endTime?: number;
}

type TimerMap = Record<string, TimerEntry>;
type Listener = () => void;

const STORAGE_KEY = "eudaimonia_focus_timers_v1";
export const PRESET_MINUTES = [15, 25, 45, 60] as const;

/**
 * Parses a focus duration from a quest title (e.g., "60m", "35 min", "1h 30m", "1.5h").
 * Defaults to 25 minutes when no explicit duration is present.
 */
export function parseDurationMinutesFromTitle(title: string): {
  minutes: number;
  detected: boolean;
} {
  const clamp = (mins: number) => Math.max(1, Math.min(240, Math.round(mins)));

  // Match combined "1h 30m" / "2hr 15min"
  const combined = title.match(/\b(\d+)\s*(?:h|hr|hrs|hour|hours)\s*(\d+)\s*(?:m|min|mins|minute|minutes)\b/i);
  if (combined) {
    return {
      minutes: clamp(Number(combined[1]) * 60 + Number(combined[2])),
      detected: true,
    };
  }

  // Match minutes "60m", "35 min", "25 minutes"
  const minsMatch = title.match(/\b(\d+)\s*(?:m|min|mins|minute|minutes)\b/i);
  if (minsMatch) {
    return { minutes: clamp(Number(minsMatch[1])), detected: true };
  }

  // Match hours "1h", "1.5h", "2 hours"
  const hrsMatch = title.match(/\b(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/i);
  if (hrsMatch) {
    return { minutes: clamp(Number(hrsMatch[1]) * 60), detected: true };
  }

  return { minutes: 25, detected: false };
}

export function formatMmSs(remainingMs: number): string {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function computeRemainingMs(entry: TimerEntry, nowMs: number = Date.now()): number {
  if (entry.status === "running" && typeof entry.endTime === "number") {
    return Math.max(0, entry.endTime - nowMs);
  }
  return Math.max(0, entry.remainingMs);
}

/**
 * Plays a gentle two-note warm bell chime via Web Audio API.
 * Safe no-op if audio playback is unavailable or blocked.
 */
export function playCompletionChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 523.25, start: 0, dur: 0.45 }, // C5
      { freq: 659.25, start: 0.16, dur: 0.65 }, // E5
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.09, now + n.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.05);
    }

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore audio errors cleanly
  }
}

export function notifyTimerFinished(questTitle: string): void {
  playCompletionChime();
  if (
    typeof window !== "undefined" &&
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    try {
      new Notification("Focus session complete", {
        body: `Log your proof for: ${questTitle}`,
        icon: "/icons/icon-192.png",
      });
    } catch {
      // Ignore notification errors
    }
  }
}

/**
 * Lightweight persisted store enforcing a single active running timer at a time.
 * Subscribers register per questId so ticking/pausing only updates affected cards.
 */
class FocusTimerStore {
  private map: TimerMap = {};
  private hydrated = false;
  private listeners = new Map<string, Set<Listener>>();

  private hydrate(): void {
    if (this.hydrated || typeof window === "undefined") return;
    this.hydrated = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as TimerMap;
      if (parsed && typeof parsed === "object") {
        this.map = parsed;
      }
    } catch {
      this.map = {};
    }
  }

  private persist(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.map));
    } catch {
      // Ignore quota errors
    }
  }

  private emit(questIds: Iterable<string>): void {
    for (const id of questIds) {
      const set = this.listeners.get(id);
      if (set) {
        for (const fn of set) fn();
      }
    }
  }

  subscribe(questId: string, listener: Listener): () => void {
    this.hydrate();
    let set = this.listeners.get(questId);
    if (!set) {
      set = new Set();
      this.listeners.set(questId, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
      if (set && set.size === 0) this.listeners.delete(questId);
    };
  }

  getEntry(questId: string, defaultDurationMs: number): TimerEntry {
    this.hydrate();
    return (
      this.map[questId] ?? {
        questId,
        durationMs: defaultDurationMs,
        remainingMs: defaultDurationMs,
        status: "idle",
      }
    );
  }

  setDuration(questId: string, durationMs: number): void {
    this.hydrate();
    const cur = this.map[questId];
    if (cur && cur.status === "running") return;
    this.map[questId] = {
      questId,
      durationMs,
      remainingMs: durationMs,
      status: "idle",
    };
    this.persist();
    this.emit([questId]);
  }

  start(questId: string, defaultDurationMs: number, nowMs: number = Date.now()): void {
    this.hydrate();
    const touched = new Set<string>([questId]);

    // Pause any other currently running timer so only one task runs at a time
    for (const [id, entry] of Object.entries(this.map)) {
      if (id !== questId && entry.status === "running") {
        const rem = computeRemainingMs(entry, nowMs);
        this.map[id] = {
          ...entry,
          remainingMs: rem,
          status: rem > 0 ? "paused" : "finished",
          endTime: undefined,
        };
        touched.add(id);
      }
    }

    const existing = this.map[questId];
    const durationMs = existing?.durationMs ?? defaultDurationMs;
    const baseRemaining =
      existing && existing.status === "paused" && existing.remainingMs > 0
        ? existing.remainingMs
        : durationMs;

    this.map[questId] = {
      questId,
      durationMs,
      remainingMs: baseRemaining,
      status: "running",
      endTime: nowMs + baseRemaining,
    };

    this.persist();
    this.emit(touched);
  }

  pause(questId: string, nowMs: number = Date.now()): void {
    this.hydrate();
    const entry = this.map[questId];
    if (!entry || entry.status !== "running") return;
    const rem = computeRemainingMs(entry, nowMs);
    this.map[questId] = {
      ...entry,
      remainingMs: rem,
      status: rem > 0 ? "paused" : "finished",
      endTime: undefined,
    };
    this.persist();
    this.emit([questId]);
  }

  reset(questId: string, defaultDurationMs: number): void {
    this.hydrate();
    const durationMs = this.map[questId]?.durationMs ?? defaultDurationMs;
    this.map[questId] = {
      questId,
      durationMs,
      remainingMs: durationMs,
      status: "idle",
      endTime: undefined,
    };
    this.persist();
    this.emit([questId]);
  }

  markFinished(questId: string): void {
    this.hydrate();
    const entry = this.map[questId];
    if (!entry || entry.status === "finished") return;
    this.map[questId] = {
      ...entry,
      remainingMs: 0,
      status: "finished",
      endTime: undefined,
    };
    this.persist();
    this.emit([questId]);
  }

  clearForTests(): void {
    this.map = {};
    this.hydrated = true;
  }
}

export const focusTimerStore = new FocusTimerStore();
