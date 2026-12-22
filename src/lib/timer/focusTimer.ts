import { parseDurationMinutesFromTitle } from "@/lib/engine";
import { getDictionary, interpolate, type Language } from "@/lib/i18n";

export { parseDurationMinutesFromTitle };

export type TimerStatus = "idle" | "running" | "paused" | "finished";

const VALID_TIMER_STATUSES = new Set<TimerStatus>(["idle", "running", "paused", "finished"]);

export interface TimerEntry {
  questId: string;
  durationMs: number;
  remainingMs: number;
  status: TimerStatus;
  endTime?: number;
  customDuration?: boolean;
}

type TimerMap = Record<string, TimerEntry>;
type Listener = () => void;

const STORAGE_KEY = "eudaimonia_focus_timers_v1";
export const PRESET_MINUTES = [15, 25, 45, 60] as const;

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

export function notifyTimerFinished(
  questTitle: string,
  lang: Language = "en"
): void {
  playCompletionChime();
  if (
    typeof window !== "undefined" &&
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    try {
      const timerDict = getDictionary(lang).tavern.timer;
      new Notification(timerDict.notifyTitle, {
        body: interpolate(timerDict.notifyBody, { title: questTitle }),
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
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        this.map = {};
        return;
      }

      const cleaned: TimerMap = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (!value || typeof value !== "object" || Array.isArray(value)) continue;
        const candidate = value as Record<string, unknown>;
        const questId = candidate.questId;
        const status = candidate.status;
        const durationMs = candidate.durationMs;
        const remainingMs = candidate.remainingMs;
        const endTime = candidate.endTime;
        const customDuration = candidate.customDuration;

        if (typeof questId !== "string" || questId.length === 0) continue;
        if (typeof status !== "string" || !VALID_TIMER_STATUSES.has(status as TimerStatus)) {
          continue;
        }
        if (typeof durationMs !== "number" || !Number.isFinite(durationMs) || durationMs <= 0) {
          continue;
        }
        if (typeof remainingMs !== "number" || !Number.isFinite(remainingMs) || remainingMs < 0) {
          continue;
        }
        if (endTime !== undefined && (typeof endTime !== "number" || !Number.isFinite(endTime))) {
          continue;
        }
        if (customDuration !== undefined && typeof customDuration !== "boolean") {
          continue;
        }

        cleaned[key] = {
          questId,
          durationMs,
          remainingMs,
          status: status as TimerStatus,
          ...(endTime !== undefined ? { endTime } : {}),
          ...(customDuration !== undefined ? { customDuration } : {}),
        };
      }
      this.map = cleaned;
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
    const existing = this.map[questId];
    if (!existing) {
      return {
        questId,
        durationMs: defaultDurationMs,
        remainingMs: defaultDurationMs,
        status: "idle",
      };
    }
    if (existing.status === "idle" && !existing.customDuration) {
      return {
        ...existing,
        durationMs: defaultDurationMs,
        remainingMs: defaultDurationMs,
      };
    }
    return existing;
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
      customDuration: true,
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
    const durationMs =
      existing && (existing.customDuration || existing.status !== "idle")
        ? existing.durationMs
        : defaultDurationMs;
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
      ...(existing?.customDuration ? { customDuration: true } : {}),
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
    const existing = this.map[questId];
    const durationMs = existing?.customDuration ? existing.durationMs : defaultDurationMs;
    this.map[questId] = {
      questId,
      durationMs,
      remainingMs: durationMs,
      status: "idle",
      endTime: undefined,
      ...(existing?.customDuration ? { customDuration: true } : {}),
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

  clearAll(): void {
    const affected = new Set<string>([
      ...Object.keys(this.map),
      ...this.listeners.keys(),
    ]);
    this.map = {};
    this.hydrated = true;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    this.emit(affected);
  }

  clearForTests(hydrated: boolean = true): void {
    this.map = {};
    this.hydrated = hydrated;
  }
}

export const focusTimerStore = new FocusTimerStore();
