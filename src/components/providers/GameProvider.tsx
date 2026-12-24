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
  addDaysToDayKey,
  addSideQuest,
  applyCapacityMode,
  applySkillXp,
  buildServesGoalLabel,
  completeQuest,
  getLocalDateKey,
  parseMinutesFromTitle,
  reconcileToToday,
  rerollDailyQuest,
  runMidnightJudgment,
  scheduleInnRest,
  swearMorningOath,
  updateRealityCalibration,
  type CapacityMode,
  type CharacterState,
  type DailyQuestTemplate,
  type JudgmentSummary,
  type LedgerEvent,
  type PlanTier,
  type PsychProfile,
  type Quest,
  type QuestProofInput,
  type RealityCalibration,
  type WorkingStyleProfile,
} from "@/lib/engine";
import { SHARED_QUEST_BONUS_XP } from "@/lib/shared-quests";
import { LocalGuestAdapter } from "@/lib/storage/local-guest";
import {
  deleteCloudProofImage,
  fetchSupabaseAuthSettings,
  formatSupabaseAuthError,
  getSupabaseClient,
  isSupabaseConfigured,
  isValidEmailAddress,
  normalizeEmailInput,
  parseAuthCallbackFromLocation,
  parseOtpOrMagicLinkInput,
  SupabaseCloudAdapter,
} from "@/lib/storage/supabase";
import {
  deleteLocalProofBlob,
  isCloudProofPath,
  isIdbProofRef,
} from "@/lib/storage/proofMedia";
import { buildSampleVeteranCharacter } from "@/lib/storage/bootstrap";
import { focusTimerStore } from "@/lib/timer/focusTimer";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import {
  applyStateTranslationOverlay,
  detectStateLanguage,
  getStateTranslationFingerprint,
  type Language,
  type TranslatedStateOverlay,
} from "@/lib/i18n";

const STATE_TRANSLATION_CACHE_KEY = "eudaimonia_state_translations_v1";
const MAX_TRANSLATION_CACHE_ENTRIES = 12;

function readCachedTranslationOverlay(
  cacheKey: string
): TranslatedStateOverlay | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STATE_TRANSLATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<
      string,
      { overlay?: TranslatedStateOverlay; updatedAt?: number }
    >;
    const entry = parsed?.[cacheKey];
    return entry?.overlay ?? null;
  } catch {
    return null;
  }
}

function writeCachedTranslationOverlay(
  cacheKey: string,
  overlay: TranslatedStateOverlay
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STATE_TRANSLATION_CACHE_KEY);
    const parsed: Record<
      string,
      { overlay: TranslatedStateOverlay; updatedAt: number }
    > = raw ? JSON.parse(raw) : {};
    parsed[cacheKey] = { overlay, updatedAt: Date.now() };
    const entries = Object.entries(parsed);
    if (entries.length > MAX_TRANSLATION_CACHE_ENTRIES) {
      entries.sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0));
      const trimmed = Object.fromEntries(
        entries.slice(0, MAX_TRANSLATION_CACHE_ENTRIES)
      );
      window.localStorage.setItem(
        STATE_TRANSLATION_CACHE_KEY,
        JSON.stringify(trimmed)
      );
    } else {
      window.localStorage.setItem(
        STATE_TRANSLATION_CACHE_KEY,
        JSON.stringify(parsed)
      );
    }
  } catch {
    // ignore storage quota/privacy errors
  }
}

export interface AuthActionResult {
  ok: boolean;
  message: string;
  needsConfirmation?: boolean;
}

export interface RecalibratedPathPayload {
  bossTitle: string;
  bossDescription: string;
  weeklyChallenge: {
    title: string;
    description: string;
    skillId: string;
    xpReward: number;
  };
  dailyTemplates: Array<{
    id: string;
    title: string;
    description: string;
    skillId: string;
    xpReward: number;
    difficulty: "easy" | "medium" | "hard";
    chapterIndex: number;
    questRole?: "strength_core" | "growth_edge";
  }>;
}

export interface GameContextValue {
  state: CharacterState | null;
  isTranslatingState: boolean;
  hydrated: boolean;
  cloudAvailable: boolean;
  cloudEmail: string | null;
  googleOAuthEnabled: boolean | null;
  justAuthenticatedFromCallback: boolean;
  clearAuthCallbackFlag: () => void;
  retryCloudSync: () => Promise<void>;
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
  removeQuestProofImage: (
    questId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  rerollQuest: (questId: string) => { ok: boolean; error?: string };
  updateCalibration: (patch: Partial<RealityCalibration>) => void;
  changeCapacityMode: (mode: CapacityMode) => void;
  setPlanTier: (tier: PlanTier) => void;
  saveWorkingStyleProfile: (profile: WorkingStyleProfile) => void;
  savePsychProfile: (profile: PsychProfile) => void;
  applyRecalibratedPath: (payload: RecalibratedPathPayload) => void;
  createSideQuest: (input: {
    title: string;
    description: string;
    skillId: string;
    difficulty: "easy" | "medium" | "hard";
  }) => void;
  activateInnRest: (targetDayKey: string) => { ok: boolean; error?: string };
  claimSharedQuestAchievement: (
    sharedQuestId: string,
    partnerName: string,
    bonusXp?: number
  ) => {
    ok: boolean;
    alreadyClaimed?: boolean;
    xpAwarded?: number;
    events?: LedgerEvent[];
    error?: string;
  };
  settleEveningCampfire: (
    reflection: {
      winNote: string;
      obstacleNote: string;
      disciplineRating: number;
      verdictNote?: string;
    },
    punishmentOverride?: { title: string; description: string; skillId?: string }
  ) => { summary?: JudgmentSummary; error?: string };
  sendMagicLink: (email: string) => Promise<AuthActionResult>;
  verifyEmailOtp: (email: string, codeOrLink: string) => Promise<AuthActionResult>;
  signInWithPassword: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithPassword: (email: string, password: string) => Promise<AuthActionResult>;
  updateAccountPassword: (newPassword: string) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signOutCloud: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CharacterState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [cloudEmail, setCloudEmail] = useState<string | null>(null);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState<boolean | null>(
    null
  );
  const [justAuthenticatedFromCallback, setJustAuthenticatedFromCallback] =
    useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [translationOverlay, setTranslationOverlay] = useState<{
    cacheKey: string;
    overlay: TranslatedStateOverlay;
  } | null>(null);
  const [isTranslatingState, setIsTranslatingState] = useState(false);

  const guestAdapter = useMemo(() => new LocalGuestAdapter(), []);
  const cloudAdapter = useMemo(() => new SupabaseCloudAdapter(), []);
  const cloudAvailable = isSupabaseConfigured();

  const { lang } = useLanguage();
  const langRef = useRef<Language>(lang);
  langRef.current = lang;

  // Mirrors latest state for rollover listeners and action callbacks without stale closures
  const stateRef = useRef<CharacterState | null>(null);
  stateRef.current = state;

  // Authoritative refs for active cloud identity so queued writes never leak across sign-out
  const activeEmailRef = useRef<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const syncUserRef = useRef<
    ((userId: string | null, email: string | null) => Promise<void>) | null
  >(null);

  // Serializes cloud/local persistence & auth syncs in strict FIFO order
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  // Prevents stale overlapping auth syncs from overwriting fresher results
  const syncSeqRef = useRef(0);
  // Dirty counter incremented on local mutations so in-flight syncUser never clobbers newer edits
  const mutationVersionRef = useRef(0);

  const clearStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  const clearAuthCallbackFlag = useCallback(() => {
    setJustAuthenticatedFromCallback(false);
  }, []);

  // Probe GoTrue auth settings once when Supabase is configured
  useEffect(() => {
    if (!cloudAvailable) {
      setGoogleOAuthEnabled(false);
      return;
    }
    let active = true;
    void fetchSupabaseAuthSettings().then((settings) => {
      if (!active || !settings) return;
      setGoogleOAuthEnabled(settings.googleEnabled);
    });
    return () => {
      active = false;
    };
  }, [cloudAvailable]);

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
    let cameFromCallback = false;

    // Capture auth callback URL params BEFORE getSupabaseClient() consumes/clears them
    if (typeof window !== "undefined") {
      const callback = parseAuthCallbackFromLocation({
        hash: window.location.hash,
        search: window.location.search,
        pathname: window.location.pathname,
      });
      if (callback.errorDescription) {
        setStorageError(
          formatSupabaseAuthError(callback.errorDescription, "verify_otp")
        );
        window.history.replaceState(null, "", window.location.pathname);
      } else if (callback.hasAuthSessionCallback) {
        cameFromCallback = true;
      }
    }

    const client = getSupabaseClient();

    function finalizeCallbackIfAuthenticated(authenticatedUserId: string) {
      if (!cameFromCallback || !authenticatedUserId) return;
      cameFromCallback = false;
      setJustAuthenticatedFromCallback(true);
      if (typeof window !== "undefined" && window.location.hash) {
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search
        );
      }
    }

    function applyReconcile(loaded: CharacterState): {
      state: CharacterState;
      changed: boolean;
    } {
      const todayKey = getLocalDateKey();
      const { state: reconciled, changed } = reconcileToToday(
        loaded,
        todayKey,
        new Date().toISOString(),
        langRef.current
      );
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
              // NEVER migrate local guest state on cloud error,
              // but DO reflect the authenticated identity so the user isn't trapped in Guest Mode
              activeUserIdRef.current = userId;
              activeEmailRef.current = email;
              setCloudEmail(email);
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
              finalizeCallbackIfAuthenticated(userId);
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
                finalizeCallbackIfAuthenticated(userId);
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
              finalizeCallbackIfAuthenticated(userId);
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
            } else {
              setStorageError(null);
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
            finalizeCallbackIfAuthenticated(userId);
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

    syncUserRef.current = syncUser;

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
        setJustAuthenticatedFromCallback(false);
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
      syncUserRef.current = null;
      sub?.data.subscription.unsubscribe();
    };
  }, [cloudAdapter, guestAdapter]);

  // Synchronously reconciles stateRef.current to today before running any mutation
  const getReconciledCurrent = useCallback((): CharacterState | null => {
    const current = stateRef.current;
    if (!current) return null;
    const todayKey = getLocalDateKey();
    if (todayKey === current.currentDayKey) return current;

    const { state: reconciled, changed } = reconcileToToday(
      current,
      todayKey,
      new Date().toISOString(),
      langRef.current
    );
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
    const veteran = buildSampleVeteranCharacter(langRef.current);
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
    const next = swearMorningOath(current, new Date().toISOString(), langRef.current);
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
        getLocalDateKey(),
        langRef.current
      );
      if (res.error) {
        return { ok: false, error: res.error };
      }
      saveCharacter(res.state);
      return { ok: true, events: res.events };
    },
    [getReconciledCurrent, saveCharacter]
  );

  const removeQuestProofImage = useCallback(
    async (questId: string): Promise<{ ok: boolean; error?: string }> => {
      const current = stateRef.current;
      if (!current) {
        return { ok: false, error: "No active character." };
      }
      const quest = current.quests.find((q) => q.id === questId);
      if (!quest) {
        return { ok: false, error: "Quest not found." };
      }

      const imageRef = quest.proofImageDataUrl;
      let nextStorageUsedBytes = current.storageUsedBytes;

      if (imageRef) {
        if (isIdbProofRef(imageRef)) {
          await deleteLocalProofBlob(imageRef);
        } else if (isCloudProofPath(imageRef)) {
          const cloudRes = await deleteCloudProofImage(
            imageRef,
            quest.proofImageBytes
          );
          if (!cloudRes.ok) {
            return {
              ok: false,
              error: cloudRes.error ?? "Failed to delete cloud proof image.",
            };
          }
          if (typeof cloudRes.usedBytes === "number") {
            nextStorageUsedBytes = cloudRes.usedBytes;
          }
        }
      }

      const latest = stateRef.current;
      if (!latest) {
        return { ok: true };
      }

      const next: CharacterState = {
        ...latest,
        ...(typeof nextStorageUsedBytes === "number"
          ? { storageUsedBytes: nextStorageUsedBytes }
          : {}),
        quests: latest.quests.map((q) =>
          q.id === questId
            ? {
                ...q,
                proofImageDataUrl: undefined,
                proofImageBytes: undefined,
              }
            : q
        ),
      };
      saveCharacter(next);
      return { ok: true };
    },
    [saveCharacter]
  );

  const rerollQuest = useCallback(
    (questId: string): { ok: boolean; error?: string } => {
      const current = getReconciledCurrent();
      if (!current) return { ok: false, error: "No active character." };
      const res = rerollDailyQuest(
        current,
        questId,
        getLocalDateKey(),
        new Date().toISOString(),
        langRef.current
      );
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

  const setPlanTier = useCallback(
    (tier: PlanTier) => {
      const current = getReconciledCurrent();
      if (!current) return;
      saveCharacter({
        ...current,
        planTier: tier,
      });
    },
    [getReconciledCurrent, saveCharacter]
  );

  const saveWorkingStyleProfile = useCallback(
    (profile: WorkingStyleProfile) => {
      const current = getReconciledCurrent();
      if (!current) return;
      saveCharacter({
        ...current,
        workingStyleProfile: profile,
      });
    },
    [getReconciledCurrent, saveCharacter]
  );

  const savePsychProfile = useCallback(
    (profile: PsychProfile) => {
      const current = getReconciledCurrent();
      if (!current) return;
      saveCharacter({
        ...current,
        psychProfile: profile,
      });
    },
    [getReconciledCurrent, saveCharacter]
  );

  const applyRecalibratedPath = useCallback(
    (payload: RecalibratedPathPayload) => {
      const current = getReconciledCurrent();
      if (!current) return;

      const nowIso = new Date().toISOString();
      const todayKey = current.currentDayKey;
      const activeChapterIdx = current.activeChapterIndex;
      const validSkillIds = new Set(current.skills.map((s) => s.id));
      const fallbackSkillId =
        current.skills.find((s) => s.chapterIndex <= activeChapterIdx)?.id ??
        current.skills[0]?.id ??
        "";

      const nextBossTitle = payload.bossTitle.trim();
      const nextBossDescription = payload.bossDescription.trim();

      const updatedChapters = current.chapters.map((ch) =>
        ch.index === activeChapterIdx && nextBossTitle
          ? { ...ch, bossTitle: nextBossTitle }
          : ch
      );

      const servesGoal = buildServesGoalLabel(
        { ...current, chapters: updatedChapters },
        langRef.current
      );

      // Sanitize incoming daily templates and preserve future-chapter templates
      const sanitizedNewTemplates: DailyQuestTemplate[] =
        payload.dailyTemplates.map((tpl, idx) => ({
          id: tpl.id.trim() || `tpl_recal_${idx + 1}`,
          title: tpl.title.trim(),
          description: tpl.description.trim(),
          skillId: validSkillIds.has(tpl.skillId)
            ? tpl.skillId
            : fallbackSkillId,
          xpReward: tpl.xpReward,
          difficulty: tpl.difficulty,
          chapterIndex: tpl.chapterIndex ?? activeChapterIdx,
          ...(tpl.questRole ? { questRole: tpl.questRole } : {}),
        }));

      const preservedOtherTemplates = current.dailyTemplates.filter(
        (t) => t.chapterIndex > activeChapterIdx
      );
      const nextDailyTemplates = [
        ...sanitizedNewTemplates,
        ...preservedOtherTemplates,
      ];

      // Update active boss quest & active weekly challenge (preserving completed quests & XP)
      const weeklySkillId = validSkillIds.has(payload.weeklyChallenge.skillId)
        ? payload.weeklyChallenge.skillId
        : fallbackSkillId;

      let updatedActiveWeekly = false;
      const preservedQuests: Quest[] = [];
      const completedTodaySkillIds = new Set<string>();

      for (const q of current.quests) {
        if (
          q.type === "daily" &&
          q.dueDate === todayKey &&
          q.status === "completed"
        ) {
          completedTodaySkillIds.add(q.skillId);
          preservedQuests.push(q);
          continue;
        }

        // Drop only pending/locked_in uncompleted daily quests for today so we can refresh them
        if (
          q.type === "daily" &&
          q.dueDate === todayKey &&
          (q.status === "pending" || q.status === "locked_in")
        ) {
          continue;
        }

        if (
          q.type === "boss" &&
          q.chapterIndex === activeChapterIdx &&
          q.status !== "completed"
        ) {
          preservedQuests.push({
            ...q,
            title: nextBossTitle || q.title,
            description: nextBossDescription || q.description,
            servesGoal,
          });
          continue;
        }

        if (
          q.type === "weekly" &&
          !updatedActiveWeekly &&
          q.status !== "completed" &&
          q.status !== "missed"
        ) {
          updatedActiveWeekly = true;
          preservedQuests.push({
            ...q,
            title: payload.weeklyChallenge.title.trim() || q.title,
            description:
              payload.weeklyChallenge.description.trim() || q.description,
            skillId: weeklySkillId || q.skillId,
            xpReward: payload.weeklyChallenge.xpReward || q.xpReward,
            servesGoal,
          });
          continue;
        }

        preservedQuests.push(q);
      }

      if (!updatedActiveWeekly && payload.weeklyChallenge.title.trim()) {
        preservedQuests.push({
          id: `q_week_${todayKey}_recal`,
          type: "weekly",
          title: payload.weeklyChallenge.title.trim(),
          description: payload.weeklyChallenge.description.trim(),
          skillId: weeklySkillId,
          xpReward: payload.weeklyChallenge.xpReward,
          difficulty: "hard",
          status: "pending",
          dueDate: addDaysToDayKey(todayKey, 6),
          chapterIndex: activeChapterIdx,
          tier: 2,
          estimatedMinutes: 60,
          servesGoal,
          createdAt: nowIso,
        });
      }

      // Refresh pending uncompleted daily quests for today (if today isn't closed)
      const refreshedTodayDailies: Quest[] = [];
      if (current.closedDayKey !== todayKey) {
        const usedSkillIds = new Set<string>(completedTodaySkillIds);
        const dailyStatus: Quest["status"] =
          current.oathSwornDayKey === todayKey ? "locked_in" : "pending";

        for (const tpl of sanitizedNewTemplates) {
          if (tpl.chapterIndex > activeChapterIdx) continue;
          if (usedSkillIds.has(tpl.skillId)) continue;
          usedSkillIds.add(tpl.skillId);

          const minutes = parseMinutesFromTitle(tpl.title) ?? 25;
          refreshedTodayDailies.push({
            id: `q_day_${todayKey}_recal_${tpl.id}`,
            templateId: tpl.id,
            type: "daily",
            title: tpl.title,
            description: tpl.description,
            skillId: tpl.skillId,
            xpReward: tpl.xpReward,
            difficulty: tpl.difficulty,
            status: dailyStatus,
            dueDate: todayKey,
            chapterIndex: tpl.chapterIndex,
            estimatedMinutes: minutes,
            baseEstimatedMinutes: minutes,
            servesGoal,
            ...(tpl.questRole ? { questRole: tpl.questRole } : {}),
            createdAt: nowIso,
          });
        }
      }

      saveCharacter({
        ...current,
        chapters: updatedChapters,
        dailyTemplates: nextDailyTemplates,
        quests: [...refreshedTodayDailies, ...preservedQuests],
      });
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
      const next = addSideQuest(current, input, new Date().toISOString(), langRef.current);
      saveCharacter(next);
    },
    [getReconciledCurrent, saveCharacter]
  );

  const activateInnRest = useCallback(
    (targetDayKey: string) => {
      const current = getReconciledCurrent();
      if (!current) return { ok: false, error: "No active character." };
      const res = scheduleInnRest(
        current,
        targetDayKey,
        new Date().toISOString(),
        langRef.current
      );
      if (res.error) return { ok: false, error: res.error };
      saveCharacter(res.state);
      return { ok: true };
    },
    [getReconciledCurrent, saveCharacter]
  );

  const claimSharedQuestAchievement = useCallback(
    (
      sharedQuestId: string,
      partnerName: string,
      bonusXp: number = SHARED_QUEST_BONUS_XP
    ): {
      ok: boolean;
      alreadyClaimed?: boolean;
      xpAwarded?: number;
      events?: LedgerEvent[];
      error?: string;
    } => {
      const current = getReconciledCurrent();
      if (!current) return { ok: false, error: "No active character." };

      const cleanId = sharedQuestId.trim();
      if (!cleanId) {
        return { ok: false, error: "Invalid shared quest ID." };
      }

      const claimed = current.claimedSharedQuestIds ?? [];
      if (claimed.includes(cleanId)) {
        return { ok: true, alreadyClaimed: true, xpAwarded: 0, events: [] };
      }

      const xp = Math.max(0, Math.round(bonusXp));
      const nowIso = new Date().toISOString();
      const dayKey = current.currentDayKey;
      const cleanPartner = partnerName.trim() || "your partner";

      const targetSkill =
        current.skills.find((s) => s.chapterIndex <= current.activeChapterIndex) ??
        current.skills[0];

      let updatedSkills = current.skills;
      const levelUpEvents: LedgerEvent[] = [];

      if (targetSkill && xp > 0) {
        const applied = applySkillXp(targetSkill, xp, dayKey, nowIso);
        updatedSkills = current.skills.map((s) =>
          s.id === targetSkill.id ? applied.skill : s
        );
        for (const evt of applied.events) {
          if (evt.type === "level_up") {
            levelUpEvents.push(evt);
          }
        }
      }

      const achievementEvent: LedgerEvent = {
        id: `evt_shared_${cleanId}_${Date.now()}`,
        type: "shared_quest_completed",
        dayKey,
        timestamp: nowIso,
        title: `Shared Quest Complete with ${cleanPartner}`,
        detail: targetSkill
          ? `Completed a shared accountability quest with ${cleanPartner} (+${xp} XP to ${targetSkill.name}).`
          : `Completed a shared accountability quest with ${cleanPartner} (+${xp} XP).`,
        ...(targetSkill ? { skillId: targetSkill.id } : {}),
        xpDelta: xp,
      };

      const newEvents = [achievementEvent, ...levelUpEvents];
      const next: CharacterState = {
        ...current,
        skills: updatedSkills,
        claimedSharedQuestIds: [...claimed, cleanId],
        events: [...current.events, ...newEvents],
      };

      saveCharacter(next);
      return {
        ok: true,
        alreadyClaimed: false,
        xpAwarded: xp,
        events: newEvents,
      };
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
        { realTimeLock: true, todayKey: getLocalDateKey(), lang: langRef.current }
      );
      if (res.error) {
        return { error: res.error };
      }
      saveCharacter(res.state);
      return { summary: res.summary };
    },
    [getReconciledCurrent, saveCharacter]
  );

  const retryCloudSync = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setStorageError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync."
      );
      return;
    }
    try {
      const {
        data: { user },
        error,
      } = await client.auth.getUser();
      if (error) {
        setStorageError(formatSupabaseAuthError(error));
        return;
      }
      await syncUserRef.current?.(user?.id ?? null, user?.email ?? null);
    } catch (err) {
      setStorageError(formatSupabaseAuthError(err));
    }
  }, []);

  const sendMagicLink = useCallback(
    async (rawEmail: string): Promise<AuthActionResult> => {
      const email = normalizeEmailInput(rawEmail);
      if (!isValidEmailAddress(email)) {
        return {
          ok: false,
          message: "Please enter a valid email address (for example, you@gmail.com).",
        };
      }
      const client = getSupabaseClient();
      if (!client) {
        return {
          ok: false,
          message:
            "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync.",
        };
      }
      try {
        const { error } = await client.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo:
              typeof window !== "undefined" ? window.location.origin : undefined,
          },
        });
        if (error) {
          return { ok: false, message: formatSupabaseAuthError(error, "otp") };
        }
        return {
          ok: true,
          message:
            "Magic link sent! Open your Gmail inbox (and Spam/Promotions), or paste the 6-digit code or confirmation link below.",
        };
      } catch (err) {
        return { ok: false, message: formatSupabaseAuthError(err, "otp") };
      }
    },
    []
  );

  const verifyEmailOtp = useCallback(
    async (rawEmail: string, rawCodeOrLink: string): Promise<AuthActionResult> => {
      const parsed = parseOtpOrMagicLinkInput(rawCodeOrLink);
      if (!parsed) {
        return {
          ok: false,
          message:
            "Enter a 6–10 character verification code or paste the full confirmation link from your email.",
        };
      }
      const client = getSupabaseClient();
      if (!client) {
        return {
          ok: false,
          message:
            "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync.",
        };
      }
      try {
        if (parsed.kind === "session_tokens") {
          const { data, error } = await client.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          });
          if (error) {
            return {
              ok: false,
              message: formatSupabaseAuthError(error, "verify_otp"),
            };
          }
          if (data.user) {
            await syncUserRef.current?.(data.user.id, data.user.email ?? null);
          }
          return { ok: true, message: "Signed in and synced!" };
        }

        if (parsed.kind === "token_hash") {
          const { data, error } = await client.auth.verifyOtp({
            token_hash: parsed.tokenHash,
            type: parsed.otpType,
          });
          if (error) {
            return {
              ok: false,
              message: formatSupabaseAuthError(error, "verify_otp"),
            };
          }
          if (data.user) {
            await syncUserRef.current?.(data.user.id, data.user.email ?? null);
          }
          return { ok: true, message: "Email verified and synced!" };
        }

        const email = normalizeEmailInput(rawEmail);
        if (!isValidEmailAddress(email)) {
          return {
            ok: false,
            message: "Enter the email address that received this code.",
          };
        }

        let result = await client.auth.verifyOtp({
          email,
          token: parsed.token,
          type: "email",
        });

        if (
          result.error &&
          /expired|invalid.*token|one-time token not found|token/i.test(
            result.error.message
          )
        ) {
          result = await client.auth.verifyOtp({
            email,
            token: parsed.token,
            type: "signup",
          });
        }

        if (result.error) {
          return {
            ok: false,
            message: formatSupabaseAuthError(result.error, "verify_otp"),
          };
        }
        if (result.data.user) {
          await syncUserRef.current?.(
            result.data.user.id,
            result.data.user.email ?? email
          );
        }
        return { ok: true, message: "Code verified and synced!" };
      } catch (err) {
        return {
          ok: false,
          message: formatSupabaseAuthError(err, "verify_otp"),
        };
      }
    },
    []
  );

  const signInWithPassword = useCallback(
    async (rawEmail: string, password: string): Promise<AuthActionResult> => {
      const email = normalizeEmailInput(rawEmail);
      if (!isValidEmailAddress(email)) {
        return {
          ok: false,
          message: "Please enter a valid email address (for example, you@gmail.com).",
        };
      }
      if (!password) {
        return { ok: false, message: "Please enter your password." };
      }
      const client = getSupabaseClient();
      if (!client) {
        return {
          ok: false,
          message:
            "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync.",
        };
      }
      try {
        const { data, error } = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          return {
            ok: false,
            message: formatSupabaseAuthError(error, "password_signin"),
          };
        }
        if (data.user) {
          await syncUserRef.current?.(data.user.id, data.user.email ?? email);
        }
        return { ok: true, message: "Signed in and synced!" };
      } catch (err) {
        return {
          ok: false,
          message: formatSupabaseAuthError(err, "password_signin"),
        };
      }
    },
    []
  );

  const signUpWithPassword = useCallback(
    async (rawEmail: string, password: string): Promise<AuthActionResult> => {
      const email = normalizeEmailInput(rawEmail);
      if (!isValidEmailAddress(email)) {
        return {
          ok: false,
          message: "Please enter a valid email address (for example, you@gmail.com).",
        };
      }
      if (password.length < 6) {
        return {
          ok: false,
          message: "Password must be at least 6 characters.",
        };
      }
      const client = getSupabaseClient();
      if (!client) {
        return {
          ok: false,
          message:
            "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync.",
        };
      }
      try {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo:
              typeof window !== "undefined" ? window.location.origin : undefined,
          },
        });
        if (error) {
          return {
            ok: false,
            message: formatSupabaseAuthError(error, "password_signup"),
          };
        }
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          return {
            ok: false,
            message:
              "An account with this email already exists. Switch to Sign In, or use Magic Link / Code if you signed up without a password.",
          };
        }
        if (data.session && data.user) {
          await syncUserRef.current?.(data.user.id, data.user.email ?? email);
          return { ok: true, message: "Account created and synced!" };
        }
        return {
          ok: true,
          needsConfirmation: true,
          message:
            "Account created! Check your Gmail inbox (and Spam/Promotions) for the confirmation link or 6-digit code.",
        };
      } catch (err) {
        return {
          ok: false,
          message: formatSupabaseAuthError(err, "password_signup"),
        };
      }
    },
    []
  );

  const updateAccountPassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (newPassword.length < 6) {
        return {
          ok: false,
          message: "Password must be at least 6 characters.",
        };
      }
      const client = getSupabaseClient();
      if (!client) {
        return {
          ok: false,
          message:
            "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync.",
        };
      }
      try {
        const { error } = await client.auth.updateUser({
          password: newPassword,
        });
        if (error) {
          return {
            ok: false,
            message: formatSupabaseAuthError(error, "update_password"),
          };
        }
        return {
          ok: true,
          message:
            "Password updated! You can now sign in with Email + Password on any device.",
        };
      } catch (err) {
        return {
          ok: false,
          message: formatSupabaseAuthError(err, "update_password"),
        };
      }
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    const client = getSupabaseClient();
    if (!client) {
      return {
        ok: false,
        message:
          "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Cloud Sync.",
      };
    }
    try {
      const settings = await fetchSupabaseAuthSettings();
      if (settings) {
        setGoogleOAuthEnabled(settings.googleEnabled);
        if (!settings.googleEnabled) {
          return {
            ok: false,
            message: formatSupabaseAuthError("provider is not enabled", "google"),
          };
        }
      }
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo:
            typeof window !== "undefined" ? window.location.origin : undefined,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) {
        return { ok: false, message: formatSupabaseAuthError(error, "google") };
      }
      return { ok: true, message: "Redirecting to Google sign-in..." };
    } catch (err) {
      return { ok: false, message: formatSupabaseAuthError(err, "google") };
    }
  }, []);

  const signOutCloud = useCallback(async () => {
    syncSeqRef.current += 1;
    mutationVersionRef.current += 1;
    activeEmailRef.current = null;
    activeUserIdRef.current = null;
    setCloudEmail(null);
    setJustAuthenticatedFromCallback(false);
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

  const translationMeta = useMemo(() => {
    if (!state) {
      return { needsTranslation: false, cacheKey: null as string | null };
    }
    const rawLang = detectStateLanguage(state);
    if (rawLang === lang) {
      return { needsTranslation: false, cacheKey: null as string | null };
    }
    const fingerprint = getStateTranslationFingerprint(state);
    return {
      needsTranslation: true,
      cacheKey: `${state.id}:${lang}:${fingerprint}`,
    };
  }, [state, lang]);

  useEffect(() => {
    if (!state || !translationMeta.needsTranslation || !translationMeta.cacheKey) {
      setIsTranslatingState(false);
      return;
    }

    const cacheKey = translationMeta.cacheKey;
    const cached = readCachedTranslationOverlay(cacheKey);
    if (cached) {
      setTranslationOverlay((prev) =>
        prev?.cacheKey === cacheKey ? prev : { cacheKey, overlay: cached }
      );
      setIsTranslatingState(false);
      return;
    }

    const controller = new AbortController();
    setIsTranslatingState(true);

    const todayKey = state.currentDayKey;
    const activeQuests = state.quests
      .filter(
        (q) =>
          (q.type === "daily" && q.dueDate === todayKey) ||
          (q.type === "side" && q.dueDate === todayKey) ||
          (q.type === "weekly" && q.status !== "missed" && q.dueDate >= todayKey) ||
          q.type === "boss" ||
          (q.type === "punishment" && q.status !== "completed")
      )
      .slice(0, 30)
      .map((q) => ({
        id: q.id,
        title: q.title,
        description: q.description,
        ...(q.servesGoal ? { servesGoal: q.servesGoal } : {}),
      }));

    const payload = {
      targetLanguage: lang,
      archetypeClass: state.archetypeClass,
      archetypeTitle: state.archetypeTitle,
      archetypeBio: state.archetypeBio,
      skills: state.skills.slice(0, 12).map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
      })),
      chapters: state.chapters.slice(0, 10).map((c) => {
        const bossQuest = state.quests.find(
          (q) => q.type === "boss" && q.chapterIndex === c.index
        );
        return {
          index: c.index,
          title: c.title,
          subtitle: c.subtitle,
          theme: c.theme,
          milestoneSummary: c.milestoneSummary,
          bossTitle: c.bossTitle,
          bossDescription: bossQuest?.description ?? c.milestoneSummary,
        };
      }),
      quests: activeQuests,
    };

    void (async () => {
      try {
        const res = await fetch("/api/ai/translate-state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        if (!res.ok || controller.signal.aborted) return;
        const data = (await res.json()) as {
          overlay?: TranslatedStateOverlay | null;
        };
        if (controller.signal.aborted) return;
        if (data?.overlay) {
          writeCachedTranslationOverlay(cacheKey, data.overlay);
          setTranslationOverlay({ cacheKey, overlay: data.overlay });
        }
      } catch {
        // Silent fallback: local overlay already provides deterministic translation
      } finally {
        if (!controller.signal.aborted) {
          setIsTranslatingState(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [state, lang, translationMeta.needsTranslation, translationMeta.cacheKey]);

  const displayState = useMemo(() => {
    if (!state) return null;
    if (!translationMeta.needsTranslation || !translationMeta.cacheKey) {
      return state;
    }
    const aiOverlay =
      translationOverlay?.cacheKey === translationMeta.cacheKey
        ? translationOverlay.overlay
        : readCachedTranslationOverlay(translationMeta.cacheKey);
    return applyStateTranslationOverlay(state, lang, aiOverlay);
  }, [
    state,
    lang,
    translationMeta.needsTranslation,
    translationMeta.cacheKey,
    translationOverlay,
  ]);

  const contextValue = useMemo<GameContextValue>(
    () => ({
      state: displayState,
      isTranslatingState,
      hydrated,
      cloudAvailable,
      cloudEmail,
      googleOAuthEnabled,
      justAuthenticatedFromCallback,
      clearAuthCallbackFlag,
      retryCloudSync,
      storageError,
      clearStorageError,
      saveCharacter,
      loadSampleVeteran,
      resetCharacter,
      swearOath,
      submitQuestProof,
      removeQuestProofImage,
      rerollQuest,
      updateCalibration,
      changeCapacityMode,
      setPlanTier,
      saveWorkingStyleProfile,
      savePsychProfile,
      applyRecalibratedPath,
      createSideQuest,
      activateInnRest,
      claimSharedQuestAchievement,
      settleEveningCampfire,
      sendMagicLink,
      verifyEmailOtp,
      signInWithPassword,
      signUpWithPassword,
      updateAccountPassword,
      signInWithGoogle,
      signOutCloud,
    }),
    [
      displayState,
      isTranslatingState,
      hydrated,
      cloudAvailable,
      cloudEmail,
      googleOAuthEnabled,
      justAuthenticatedFromCallback,
      clearAuthCallbackFlag,
      retryCloudSync,
      storageError,
      clearStorageError,
      saveCharacter,
      loadSampleVeteran,
      resetCharacter,
      swearOath,
      submitQuestProof,
      removeQuestProofImage,
      rerollQuest,
      updateCalibration,
      changeCapacityMode,
      setPlanTier,
      saveWorkingStyleProfile,
      savePsychProfile,
      applyRecalibratedPath,
      createSideQuest,
      activateInnRest,
      claimSharedQuestAchievement,
      settleEveningCampfire,
      sendMagicLink,
      verifyEmailOtp,
      signInWithPassword,
      signUpWithPassword,
      updateAccountPassword,
      signInWithGoogle,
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
