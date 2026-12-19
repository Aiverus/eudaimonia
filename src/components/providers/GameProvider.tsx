"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  addSideQuest,
  applyCapacityMode,
  completeQuest,
  getLocalDateKey,
  reconcileToToday,
  rerollDailyQuest,
  runMidnightJudgment,
  scheduleInnRest,
  swearMorningOath,
  updateRealityCalibration,
  type CapacityMode,
  type CharacterState,
  type JudgmentSummary,
  type LedgerEvent,
  type QuestProofInput,
  type RealityCalibration,
} from "@/lib/engine";
import { LocalGuestAdapter } from "@/lib/storage/local-guest";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  SupabaseCloudAdapter,
} from "@/lib/storage/supabase";
import { buildSampleVeteranCharacter } from "@/lib/storage/bootstrap";

export interface GameContextValue {
  state: CharacterState | null;
  hydrated: boolean;
  cloudAvailable: boolean;
  cloudEmail: string | null;
  saveCharacter: (next: CharacterState) => void;
  loadSampleVeteran: () => void;
  resetCharacter: () => Promise<void>;
  swearOath: () => void;
  submitQuestProof: (
    questId: string,
    proof: QuestProofInput
  ) => { ok: boolean; error?: string; events?: LedgerEvent[] };
  rerollQuest: (questId: string) => { ok: boolean; error?: string };
  updateCalibration: (patch: Partial<RealityCalibration>) => void;
  changeCapacityMode: (mode: CapacityMode) => void;
  createSideQuest: (input: {
    title: string;
    description: string;
    skillId: string;
    difficulty: "easy" | "medium" | "hard";
  }) => void;
  activateInnRest: (targetDayKey: string) => { ok: boolean; error?: string };
  settleEveningCampfire: (
    reflection: {
      winNote: string;
      obstacleNote: string;
      disciplineRating: number;
      verdictNote?: string;
    },
    punishmentOverride?: { title: string; description: string; skillId?: string }
  ) => { summary?: JudgmentSummary; error?: string };
  sendMagicLink: (email: string) => Promise<{ ok: boolean; message: string }>;
  signOutCloud: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CharacterState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [cloudEmail, setCloudEmail] = useState<string | null>(null);

  const guestAdapter = useMemo(() => new LocalGuestAdapter(), []);
  const cloudAdapter = useMemo(() => new SupabaseCloudAdapter(), []);
  const cloudAvailable = isSupabaseConfigured();

  // Mirrors latest state for rollover listeners without re-subscribing or causing extra renders
  const stateRef = useRef<CharacterState | null>(null);
  stateRef.current = state;

  // Serializes cloud upserts so rapid quest completions never overwrite newer state out of order
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  // Prevents stale overlapping auth syncs from overwriting fresher results
  const syncSeqRef = useRef(0);

  const persist = useCallback(
    (next: CharacterState, emailOverride?: string | null) => {
      const targetEmail = emailOverride !== undefined ? emailOverride : cloudEmail;
      persistQueueRef.current = persistQueueRef.current
        .then(async () => {
          await guestAdapter.saveState(next);
          if (cloudAvailable && targetEmail) {
            await cloudAdapter.saveState(next);
          }
        })
        .catch(() => {
          // Never break the queue chain on transient storage errors
        });
      return persistQueueRef.current;
    },
    [guestAdapter, cloudAdapter, cloudAvailable, cloudEmail]
  );

  // Hydrate character state and reconcile cleanly to real-time local todayKey
  useEffect(() => {
    let active = true;
    const client = getSupabaseClient();

    function applyReconcile(loaded: CharacterState): {
      state: CharacterState;
      changed: boolean;
    } {
      const todayKey = getLocalDateKey();
      const { state: reconciled, changed } = reconcileToToday(loaded, todayKey);
      return { state: reconciled, changed };
    }

    async function syncUser(email: string | null) {
      const seq = ++syncSeqRef.current;
      if (!active) return;
      setCloudEmail(email);

      if (email) {
        const cloudState = await cloudAdapter.loadState();
        if (!active || seq !== syncSeqRef.current) return;

        if (cloudState) {
          const { state: reconciled, changed } = applyReconcile(cloudState);
          stateRef.current = reconciled;
          setState(reconciled);
          await guestAdapter.saveState(reconciled);
          if (changed) {
            await cloudAdapter.saveState(reconciled);
          }
          setHydrated(true);
          return;
        }

        // First cloud sign-in: upload existing local guest character if present
        const local = await guestAdapter.loadState();
        if (!active || seq !== syncSeqRef.current) return;
        if (local) {
          const { state: reconciled } = applyReconcile(local);
          const upgraded: CharacterState = { ...reconciled, mode: "cloud" };
          stateRef.current = upgraded;
          setState(upgraded);
          await guestAdapter.saveState(upgraded);
          await cloudAdapter.saveState(upgraded);
        }
        setHydrated(true);
        return;
      }

      const local = await guestAdapter.loadState();
      if (!active || seq !== syncSeqRef.current) return;
      if (local) {
        const { state: reconciled, changed } = applyReconcile(local);
        stateRef.current = reconciled;
        setState(reconciled);
        if (changed) {
          await guestAdapter.saveState(reconciled);
        }
      } else {
        stateRef.current = null;
        setState(null);
      }
      setHydrated(true);
    }

    async function init() {
      if (client) {
        try {
          const {
            data: { user },
          } = await client.auth.getUser();
          await syncUser(user?.email ?? null);
        } catch {
          await syncUser(null);
        }
      } else {
        await syncUser(null);
      }
    }

    void init();

    const sub = client?.auth.onAuthStateChange((event, session) => {
      // Skip duplicate initial event handled by init()
      if (event === "INITIAL_SESSION") return;
      void syncUser(session?.user?.email ?? null);
    });

    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, [cloudAdapter, guestAdapter]);

  // Automatic real-time midnight rollover checks (strict no-op when local date hasn't changed)
  useEffect(() => {
    const checkRollover = () => {
      const current = stateRef.current;
      if (!current) return;
      const todayKey = getLocalDateKey();
      if (todayKey === current.currentDayKey) return;

      const { state: reconciled, changed } = reconcileToToday(current, todayKey);
      if (changed) {
        stateRef.current = reconciled;
        setState(reconciled);
        void persist(reconciled);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkRollover();
      }
    };

    window.addEventListener("focus", checkRollover);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const intervalId = window.setInterval(checkRollover, 30_000);

    return () => {
      window.removeEventListener("focus", checkRollover);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [persist]);

  const saveCharacter = useCallback(
    (next: CharacterState) => {
      stateRef.current = next;
      setState(next);
      void persist(next);
    },
    [persist]
  );

  const loadSampleVeteran = useCallback(() => {
    const veteran = buildSampleVeteranCharacter();
    saveCharacter(veteran);
  }, [saveCharacter]);

  const resetCharacter = useCallback(async () => {
    stateRef.current = null;
    setState(null);
    persistQueueRef.current = persistQueueRef.current
      .then(async () => {
        await guestAdapter.clearState();
        if (cloudAvailable && cloudEmail) {
          await cloudAdapter.clearState();
        }
      })
      .catch(() => {});
    await persistQueueRef.current;
  }, [guestAdapter, cloudAdapter, cloudAvailable, cloudEmail]);

  const swearOath = useCallback(() => {
    if (!state) return;
    const next = swearMorningOath(state);
    saveCharacter(next);
  }, [state, saveCharacter]);

  const submitQuestProof = useCallback(
    (questId: string, proof: QuestProofInput) => {
      if (!state) return { ok: false, error: "No active character." };
      const res = completeQuest(
        state,
        questId,
        proof,
        new Date().toISOString(),
        getLocalDateKey()
      );
      if (res.error) {
        return { ok: false, error: res.error };
      }
      saveCharacter(res.state);
      return { ok: true, events: res.events };
    },
    [state, saveCharacter]
  );

  const rerollQuest = useCallback(
    (questId: string): { ok: boolean; error?: string } => {
      if (!state) return { ok: false, error: "No active character." };
      const res = rerollDailyQuest(state, questId, getLocalDateKey());
      if (res.error) {
        return { ok: false, error: res.error };
      }
      saveCharacter(res.state);
      return { ok: true };
    },
    [state, saveCharacter]
  );

  const updateCalibration = useCallback(
    (patch: Partial<RealityCalibration>) => {
      if (!state) return;
      const next = updateRealityCalibration(state, patch);
      saveCharacter(next);
    },
    [state, saveCharacter]
  );

  const changeCapacityMode = useCallback(
    (mode: CapacityMode) => {
      if (!state) return;
      const next = applyCapacityMode(state, mode);
      saveCharacter(next);
    },
    [state, saveCharacter]
  );

  const createSideQuest = useCallback(
    (input: {
      title: string;
      description: string;
      skillId: string;
      difficulty: "easy" | "medium" | "hard";
    }) => {
      if (!state) return;
      const next = addSideQuest(state, input);
      saveCharacter(next);
    },
    [state, saveCharacter]
  );

  const activateInnRest = useCallback(
    (targetDayKey: string) => {
      if (!state) return { ok: false, error: "No active character." };
      const res = scheduleInnRest(state, targetDayKey);
      if (res.error) return { ok: false, error: res.error };
      saveCharacter(res.state);
      return { ok: true };
    },
    [state, saveCharacter]
  );

  const settleEveningCampfire = useCallback(
    (
      reflection: {
        winNote: string;
        obstacleNote: string;
        disciplineRating: number;
        verdictNote?: string;
      },
      punishmentOverride?: { title: string; description: string; skillId?: string }
    ): { summary?: JudgmentSummary; error?: string } => {
      if (!state) return { error: "No active character." };
      const res = runMidnightJudgment(
        state,
        reflection,
        punishmentOverride,
        new Date().toISOString(),
        { realTimeLock: true, todayKey: getLocalDateKey() }
      );
      if (res.error) {
        return { error: res.error };
      }
      saveCharacter(res.state);
      return { summary: res.summary };
    },
    [state, saveCharacter]
  );

  const sendMagicLink = useCallback(async (email: string) => {
    const client = getSupabaseClient();
    if (!client) {
      return {
        ok: false,
        message:
          "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync.",
      };
    }
    const { error } = await client.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo:
          typeof window !== "undefined" ? `${window.location.origin}/tavern` : undefined,
      },
    });
    if (error) return { ok: false, message: error.message };
    return {
      ok: true,
      message: "Magic link sent! Open your inbox to sync your Guest progress to the cloud.",
    };
  }, []);

  const signOutCloud = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.auth.signOut();
      } catch {
        // Proceed with local sign-out even if network fails
      }
    }
    setCloudEmail(null);
    setState((prev) => {
      const next = prev ? { ...prev, mode: "guest" as const } : prev;
      stateRef.current = next;
      return next;
    });
  }, []);

  const contextValue = useMemo<GameContextValue>(
    () => ({
      state,
      hydrated,
      cloudAvailable,
      cloudEmail,
      saveCharacter,
      loadSampleVeteran,
      resetCharacter,
      swearOath,
      submitQuestProof,
      rerollQuest,
      updateCalibration,
      changeCapacityMode,
      createSideQuest,
      activateInnRest,
      settleEveningCampfire,
      sendMagicLink,
      signOutCloud,
    }),
    [
      state,
      hydrated,
      cloudAvailable,
      cloudEmail,
      saveCharacter,
      loadSampleVeteran,
      resetCharacter,
      swearOath,
      submitQuestProof,
      rerollQuest,
      updateCalibration,
      changeCapacityMode,
      createSideQuest,
      activateInnRest,
      settleEveningCampfire,
      sendMagicLink,
      signOutCloud,
    ]
  );

  return <GameContext.Provider value={contextValue}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error("useGame must be used inside GameProvider");
  }
  return ctx;
}
