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
import { focusTimerStore } from "@/lib/timer/focusTimer";

export interface GameContextValue {
  state: CharacterState | null;
  hydrated: boolean;
  cloudAvailable: boolean;
  cloudEmail: string | null;
  storageError: string | null;
  clearStorageError: () => void;
  saveCharacter: (next: CharacterState) => void;
  loadSampleVeteran: () => void;
  resetCharacter: (options?: { skipStateNull?: boolean }) => Promise<void>;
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
  const [storageError, setStorageError] = useState<string | null>(null);

  const guestAdapter = useMemo(() => new LocalGuestAdapter(), []);
  const cloudAdapter = useMemo(() => new SupabaseCloudAdapter(), []);
  const cloudAvailable = isSupabaseConfigured();

  // Mirrors latest state for rollover listeners and action callbacks without stale closures
  const stateRef = useRef<CharacterState | null>(null);
  stateRef.current = state;

  // Authoritative refs for active cloud identity so queued writes never leak across sign-out
  const activeEmailRef = useRef<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);

  // Serializes cloud/local persistence & auth syncs in strict FIFO order
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  // Prevents stale overlapping auth syncs from overwriting fresher results
  const syncSeqRef = useRef(0);
  // Dirty counter incremented on local mutations so in-flight syncUser never clobbers newer edits
  const mutationVersionRef = useRef(0);

  const clearStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  const persist = useCallback(
    (next: CharacterState) => {
      const targetEmail = activeEmailRef.current;
      const targetUserId = activeUserIdRef.current;
      persistQueueRef.current = persistQueueRef.current
        .then(async () => {
          const localRes = await guestAdapter.saveState(next, targetUserId);
          if (!localRes.ok) {
            setStorageError(
              localRes.error ?? "Failed to save character locally."
            );
          }
          // Re-verify activeEmailRef at execution time so sign-out never writes stale data to cloud
          if (
            cloudAvailable &&
            targetEmail &&
            activeEmailRef.current === targetEmail
          ) {
            const cloudRes = await cloudAdapter.saveState(next);
            if (!cloudRes.ok) {
              setStorageError(
                cloudRes.error ?? "Failed to sync character to cloud."
              );
            } else if (localRes.ok) {
              setStorageError(null);
            }
          } else if (localRes.ok) {
            setStorageError(null);
          }
        })
        .catch((err) => {
          setStorageError(
            err instanceof Error
              ? err.message
              : "Unexpected error while saving progress."
          );
        });
      return persistQueueRef.current;
    },
    [guestAdapter, cloudAdapter, cloudAvailable]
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

    function syncUser(userId: string | null, email: string | null) {
      const seq = ++syncSeqRef.current;
      persistQueueRef.current = persistQueueRef.current
        .then(async () => {
          if (!active || seq !== syncSeqRef.current) return;
          const versionAtStart = mutationVersionRef.current;

          if (userId && email) {
            const cloudResult = await cloudAdapter.loadState();
            if (!active || seq !== syncSeqRef.current) return;

            if (cloudResult.status === "error") {
              // NEVER migrate local guest state on cloud error
              setStorageError(cloudResult.error);
              if (!stateRef.current) {
                const localRes = await guestAdapter.loadState();
                if (!active || seq !== syncSeqRef.current) return;
                if (
                  localRes.status === "ok" &&
                  (!localRes.ownerUserId || localRes.ownerUserId === userId) &&
                  mutationVersionRef.current === versionAtStart
                ) {
                  const { state: reconciled, changed } = applyReconcile(
                    localRes.state
                  );
                  stateRef.current = reconciled;
                  setState(reconciled);
                  if (changed) {
                    const localSave = await guestAdapter.saveState(
                      reconciled,
                      localRes.ownerUserId ?? null
                    );
                    if (!localSave.ok) {
                      setStorageError(
                        localSave.error ??
                          "Failed to save character locally."
                      );
                    }
                  }
                }
              }
              setHydrated(true);
              return;
            }

            if (cloudResult.status === "ok") {
              // Do not overwrite newer local mutations made while cloud fetch was in-flight
              if (
                mutationVersionRef.current !== versionAtStart &&
                stateRef.current
              ) {
                activeUserIdRef.current = userId;
                activeEmailRef.current = email;
                setCloudEmail(email);
                setHydrated(true);
                return;
              }

              const { state: reconciled, changed } = applyReconcile(
                cloudResult.state
              );
              activeUserIdRef.current = userId;
              activeEmailRef.current = email;
              stateRef.current = reconciled;
              setState(reconciled);
              setCloudEmail(email);
              setStorageError(null);

              const localSave = await guestAdapter.saveState(
                reconciled,
                userId
              );
              if (!localSave.ok) {
                setStorageError(
                  localSave.error ?? "Failed to cache cloud state locally."
                );
              }
              if (changed) {
                const cloudSave = await cloudAdapter.saveState(reconciled);
                if (!cloudSave.ok) {
                  setStorageError(
                    cloudSave.error ??
                      "Failed to sync rolled-over state to cloud."
                  );
                }
              }
              setHydrated(true);
              return;
            }

            // cloudResult.status === "empty":
            // Only migrate local guest state when cloud is confirmed empty AND local cache
            // is not owned by a different user account
            const localRes = await guestAdapter.loadState();
            if (!active || seq !== syncSeqRef.current) return;

            if (localRes.status === "error") {
              setStorageError(localRes.error);
            }

            activeUserIdRef.current = userId;
            activeEmailRef.current = email;
            setCloudEmail(email);

            if (
              mutationVersionRef.current !== versionAtStart &&
              stateRef.current
            ) {
              const upgraded: CharacterState = {
                ...stateRef.current,
                mode: "cloud",
              };
              stateRef.current = upgraded;
              setState(upgraded);
              const localSave = await guestAdapter.saveState(upgraded, userId);
              if (!localSave.ok) {
                setStorageError(
                  localSave.error ?? "Failed to save character locally."
                );
              }
              const cloudSave = await cloudAdapter.saveState(upgraded);
              if (!cloudSave.ok) {
                setStorageError(
                  cloudSave.error ?? "Failed to upload character to cloud."
                );
              }
            } else if (
              localRes.status === "ok" &&
              (!localRes.ownerUserId || localRes.ownerUserId === userId)
            ) {
              const { state: reconciled } = applyReconcile(localRes.state);
              const upgraded: CharacterState = { ...reconciled, mode: "cloud" };
              stateRef.current = upgraded;
              setState(upgraded);
              const localSave = await guestAdapter.saveState(upgraded, userId);
              if (!localSave.ok) {
                setStorageError(
                  localSave.error ?? "Failed to save character locally."
                );
              }
              const cloudSave = await cloudAdapter.saveState(upgraded);
              if (!cloudSave.ok) {
                setStorageError(
                  cloudSave.error ?? "Failed to migrate character to cloud."
                );
              }
            } else {
              stateRef.current = null;
              setState(null);
            }
            setHydrated(true);
            return;
          }

          // Guest mode / signed out
          activeUserIdRef.current = null;
          activeEmailRef.current = null;
          setCloudEmail(null);

          if (
            mutationVersionRef.current !== versionAtStart &&
            stateRef.current
          ) {
            setHydrated(true);
            return;
          }

          const localRes = await guestAdapter.loadState();
          if (!active || seq !== syncSeqRef.current) return;

          if (localRes.status === "ok" && !localRes.ownerUserId) {
            const { state: reconciled, changed } = applyReconcile(
              localRes.state
            );
            stateRef.current = reconciled;
            setState(reconciled);
            if (changed) {
              const localSave = await guestAdapter.saveState(reconciled, null);
              if (!localSave.ok) {
                setStorageError(
                  localSave.error ?? "Failed to save rolled-over state locally."
                );
              }
            }
          } else {
            if (localRes.status === "error") {
              setStorageError(localRes.error);
            }
            stateRef.current = null;
            setState(null);
          }
          setHydrated(true);
        })
        .catch((err) => {
          if (!active) return;
          setStorageError(
            err instanceof Error
              ? err.message
              : "Failed to synchronize character state."
          );
          setHydrated(true);
        });
      return persistQueueRef.current;
    }

    async function init() {
      if (client) {
        try {
          const {
            data: { user },
          } = await client.auth.getUser();
          await syncUser(user?.id ?? null, user?.email ?? null);
        } catch {
          await syncUser(null, null);
        }
      } else {
        await syncUser(null, null);
      }
    }

    void init();

    const sub = client?.auth.onAuthStateChange((event, session) => {
      if (
        event === "INITIAL_SESSION" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        return;
      }
      if (event === "SIGNED_OUT") {
        syncSeqRef.current += 1;
        mutationVersionRef.current += 1;
        activeUserIdRef.current = null;
        activeEmailRef.current = null;
        setCloudEmail(null);
        stateRef.current = null;
        setState(null);
        persistQueueRef.current = persistQueueRef.current
          .then(async () => {
            await guestAdapter.clearState();
          })
          .catch(() => {});
        return;
      }
      if (event === "SIGNED_IN") {
        const nextUserId = session?.user?.id ?? null;
        const nextEmail = session?.user?.email ?? null;
        if (nextUserId && nextUserId !== activeUserIdRef.current) {
          void syncUser(nextUserId, nextEmail);
        }
      }
    });

    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, [cloudAdapter, guestAdapter]);

  // Synchronously reconciles stateRef.current to today before running any mutation
  const getReconciledCurrent = useCallback((): CharacterState | null => {
    const current = stateRef.current;
    if (!current) return null;
    const todayKey = getLocalDateKey();
    if (todayKey === current.currentDayKey) return current;

    const { state: reconciled, changed } = reconcileToToday(current, todayKey);
    if (changed) {
      mutationVersionRef.current += 1;
      stateRef.current = reconciled;
      setState(reconciled);
      void persist(reconciled);
    }
    return reconciled;
  }, [persist]);

  // Automatic real-time midnight rollover checks (strict no-op when local date hasn't changed)
  useEffect(() => {
    const checkRollover = () => {
      getReconciledCurrent();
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
  }, [getReconciledCurrent]);

  const saveCharacter = useCallback(
    (next: CharacterState) => {
      mutationVersionRef.current += 1;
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

  const resetCharacter = useCallback(
    async (options?: { skipStateNull?: boolean }) => {
      syncSeqRef.current += 1;
      mutationVersionRef.current += 1;
      focusTimerStore.clearAll();

      if (!options?.skipStateNull) {
        stateRef.current = null;
        setState(null);
      } else {
        stateRef.current = null;
      }

      const targetEmail = activeEmailRef.current;
      persistQueueRef.current = persistQueueRef.current
        .then(async () => {
          const localRes = await guestAdapter.clearState();
          if (!localRes.ok) {
            setStorageError(
              localRes.error ?? "Failed to clear local character state."
            );
          }
          if (
            cloudAvailable &&
            targetEmail &&
            activeEmailRef.current === targetEmail
          ) {
            const cloudRes = await cloudAdapter.clearState();
            if (!cloudRes.ok) {
              setStorageError(
                cloudRes.error ?? "Failed to clear cloud character state."
              );
            }
          }
        })
        .catch(() => {});
      await persistQueueRef.current;
    },
    [guestAdapter, cloudAdapter, cloudAvailable]
  );

  const swearOath = useCallback(() => {
    const current = getReconciledCurrent();
    if (!current) return;
    const next = swearMorningOath(current);
    saveCharacter(next);
  }, [getReconciledCurrent, saveCharacter]);

  const submitQuestProof = useCallback(
    (questId: string, proof: QuestProofInput) => {
      const current = getReconciledCurrent();
      if (!current) return { ok: false, error: "No active character." };
      const res = completeQuest(
        current,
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
    [getReconciledCurrent, saveCharacter]
  );

  const rerollQuest = useCallback(
    (questId: string): { ok: boolean; error?: string } => {
      const current = getReconciledCurrent();
      if (!current) return { ok: false, error: "No active character." };
      const res = rerollDailyQuest(current, questId, getLocalDateKey());
      if (res.error) {
        return { ok: false, error: res.error };
      }
      saveCharacter(res.state);
      return { ok: true };
    },
    [getReconciledCurrent, saveCharacter]
  );

  const updateCalibration = useCallback(
    (patch: Partial<RealityCalibration>) => {
      const current = getReconciledCurrent();
      if (!current) return;
      const next = updateRealityCalibration(current, patch);
      saveCharacter(next);
    },
    [getReconciledCurrent, saveCharacter]
  );

  const changeCapacityMode = useCallback(
    (mode: CapacityMode) => {
      const current = getReconciledCurrent();
      if (!current) return;
      const next = applyCapacityMode(current, mode);
      saveCharacter(next);
    },
    [getReconciledCurrent, saveCharacter]
  );

  const createSideQuest = useCallback(
    (input: {
      title: string;
      description: string;
      skillId: string;
      difficulty: "easy" | "medium" | "hard";
    }) => {
      const current = getReconciledCurrent();
      if (!current) return;
      const next = addSideQuest(current, input);
      saveCharacter(next);
    },
    [getReconciledCurrent, saveCharacter]
  );

  const activateInnRest = useCallback(
    (targetDayKey: string) => {
      const current = getReconciledCurrent();
      if (!current) return { ok: false, error: "No active character." };
      const res = scheduleInnRest(current, targetDayKey);
      if (res.error) return { ok: false, error: res.error };
      saveCharacter(res.state);
      return { ok: true };
    },
    [getReconciledCurrent, saveCharacter]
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
      const current = getReconciledCurrent();
      if (!current) return { error: "No active character." };
      const res = runMidnightJudgment(
        current,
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
    [getReconciledCurrent, saveCharacter]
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
    syncSeqRef.current += 1;
    mutationVersionRef.current += 1;
    activeEmailRef.current = null;
    activeUserIdRef.current = null;
    setCloudEmail(null);
    setStorageError(null);

    const client = getSupabaseClient();
    if (client) {
      try {
        await client.auth.signOut();
      } catch {
        // Proceed with local sign-out even if network fails
      }
    }

    stateRef.current = null;
    setState(null);

    persistQueueRef.current = persistQueueRef.current
      .then(async () => {
        await guestAdapter.clearState();
      })
      .catch(() => {});
    await persistQueueRef.current;
  }, [guestAdapter]);

  const contextValue = useMemo<GameContextValue>(
    () => ({
      state,
      hydrated,
      cloudAvailable,
      cloudEmail,
      storageError,
      clearStorageError,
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
      storageError,
      clearStorageError,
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
