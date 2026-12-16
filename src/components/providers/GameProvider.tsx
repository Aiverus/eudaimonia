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
  completeQuest,
  getLocalTodayDayKey,
  runMidnightJudgment,
  scheduleInnRest,
  settleOverdueDays,
  swearMorningOath,
  type CharacterState,
  type JudgmentSummary,
  type LedgerEvent,
} from "@/lib/engine";
import { LocalGuestAdapter } from "@/lib/storage/local-guest";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  SupabaseCloudAdapter,
} from "@/lib/storage/supabase";
import { buildSampleVeteranCharacter } from "@/lib/storage/bootstrap";

interface GameContextValue {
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
    proof: { proofText: string; proofUrl?: string; proofImageDataUrl?: string }
  ) => { ok: boolean; error?: string; events?: LedgerEvent[] };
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
  ) => JudgmentSummary | null;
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

  useEffect(() => {
    let active = true;
    const client = getSupabaseClient();

    function applyOverdueSettlement(loaded: CharacterState): {
      state: CharacterState;
      changed: boolean;
    } {
      const todayKey = getLocalTodayDayKey();
      if (loaded.currentDayKey >= todayKey) {
        return { state: loaded, changed: false };
      }
      const { state: settled, summaries } = settleOverdueDays(loaded, todayKey);
      return { state: settled, changed: summaries.length > 0 };
    }

    async function syncUser(email: string | null) {
      const seq = ++syncSeqRef.current;
      if (!active) return;
      setCloudEmail(email);

      if (email) {
        const cloudState = await cloudAdapter.loadState();
        if (!active || seq !== syncSeqRef.current) return;

        if (cloudState) {
          const { state: settled, changed } = applyOverdueSettlement(cloudState);
          setState(settled);
          await guestAdapter.saveState(settled);
          if (changed) {
            await cloudAdapter.saveState(settled);
          }
          setHydrated(true);
          return;
        }

        // First cloud sign-in: upload existing local guest character if present
        const local = await guestAdapter.loadState();
        if (!active || seq !== syncSeqRef.current) return;
        if (local) {
          const { state: settled } = applyOverdueSettlement(local);
          const upgraded: CharacterState = { ...settled, mode: "cloud" };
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
        const { state: settled, changed } = applyOverdueSettlement(local);
        setState(settled);
        if (changed) {
          await guestAdapter.saveState(settled);
        }
      } else {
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

  const saveCharacter = useCallback(
    (next: CharacterState) => {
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
    (
      questId: string,
      proof: { proofText: string; proofUrl?: string; proofImageDataUrl?: string }
    ) => {
      if (!state) return { ok: false, error: "No active character." };
      const res = completeQuest(state, questId, proof);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      saveCharacter(res.state);
      return { ok: true, events: res.events };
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
    ) => {
      if (!state) return null;
      const res = runMidnightJudgment(state, reflection, punishmentOverride);
      saveCharacter(res.state);
      return res.summary;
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
    setState((prev) => (prev ? { ...prev, mode: "guest" } : prev));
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
