"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Lock,
  Moon,
  Plus,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Swords,
} from "lucide-react";
import {
  addDaysToDayKey,
  DAYS_PER_INN_REST_TOKEN,
  getSkillStatus,
  type Quest,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { SkillIcon } from "@/components/ui/SkillIcon";
import { SkillStatusBadge } from "@/components/ui/XpBar";
import { ProofModal } from "@/components/quests/ProofModal";

function useMidnightCountdown() {
  const [label, setLabel] = useState("--:--:--");
  useEffect(() => {
    function tick() {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const s = String(diffSec % 60).padStart(2, "0");
      setLabel(`${h}:${m}:${s}`);
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return label;
}

export default function TavernPage() {
  return (
    <AppShell>
      <TavernContent />
    </AppShell>
  );
}

function TavernContent() {
  const {
    state,
    swearOath,
    submitQuestProof,
    createSideQuest,
    activateInnRest,
  } = useGame();
  const countdown = useMidnightCountdown();

  const [activeProofQuest, setActiveProofQuest] = useState<Quest | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [showSideForm, setShowSideForm] = useState(false);
  const [showInnModal, setShowInnModal] = useState(false);

  const [sideTitle, setSideTitle] = useState("");
  const [sideDesc, setSideDesc] = useState("");
  const [sideSkillId, setSideSkillId] = useState("");
  const [sideDiff, setSideDiff] = useState<"easy" | "medium" | "hard">("medium");

  const skillMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof state>["skills"][number]>();
    state?.skills.forEach((s) => map.set(s.id, s));
    return map;
  }, [state]);

  if (!state) return null;

  const isOathSworn = state.oathSwornDayKey === state.currentDayKey;
  const isInnRestToday = state.innRestScheduledForDayKey === state.currentDayKey;
  const activeChapter = state.chapters.find((c) => c.index === state.activeChapterIndex);

  const activePunishment = state.activePunishmentQuestId
    ? state.quests.find((q) => q.id === state.activePunishmentQuestId && q.status !== "completed")
    : undefined;

  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === state.currentDayKey
  );
  const completedDailiesCount = todaysDailies.filter((q) => q.status === "completed").length;

  const sideQuests = state.quests.filter(
    (q) => q.type === "side" && q.dueDate === state.currentDayKey
  );

  const weeklyQuests = state.quests.filter(
    (q) => q.type === "weekly" && q.chapterIndex <= state.activeChapterIndex
  );

  const activeBosses = state.quests.filter(
    (q) => q.type === "boss" && q.chapterIndex === state.activeChapterIndex
  );

  const endangeredSkills = state.skills.filter((s) => {
    if (s.chapterIndex > state.activeChapterIndex) return false;
    const st = getSkillStatus(s, state.currentDayKey);
    return st === "rusty" || st === "decaying";
  });

  function showBanner(kind: "ok" | "err", text: string) {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4500);
  }

  function handleSideSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sideTitle.trim()) return;
    createSideQuest({
      title: sideTitle.trim(),
      description: sideDesc.trim(),
      skillId: sideSkillId || state!.skills[0].id,
      difficulty: sideDiff,
    });
    setSideTitle("");
    setSideDesc("");
    setShowSideForm(false);
    showBanner("ok", "Side Quest pinned to today's Tavern board.");
  }

  function handleScheduleRest(targetDayKey: string) {
    const res = activateInnRest(targetDayKey);
    if (!res.ok) {
      showBanner("err", res.error || "Could not schedule Inn Rest.");
      return;
    }
    setShowInnModal(false);
    showBanner("ok", `Inn Rest Token activated for ${targetDayKey}. Decay & penalties frozen.`);
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Midnight Clock */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-gold/85">
            Chapter {state.activeChapterIndex} • {activeChapter?.title ?? "Active Arc"}
          </p>
          <h1 className="font-display mt-1 text-2xl text-parchment sm:text-3xl">
            The Tavern Quest Board
          </h1>
          <p className="mt-1 text-xs text-ash">
            Active Day <span className="font-mono-num text-parchment">{state.currentDayKey}</span>{" "}
            • {completedDailiesCount}/{todaysDailies.length} mandatory oaths sealed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-gold/25 bg-[#1b1612] px-3.5 py-2">
            <Clock className="h-4 w-4 text-amber-lantern" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-ash">Midnight Judgment</div>
              <div className="font-mono-num text-xs font-semibold text-parchment">
                {countdown}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowInnModal(true)}
            className="flex items-center gap-2 rounded-xl border border-gold/30 bg-[#1d1712] px-3.5 py-2 text-left transition hover:border-amber-lantern/60"
          >
            <Moon className="h-4 w-4 text-gold" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-ash">Inn Rest Tokens</div>
              <div className="font-mono-num text-xs font-semibold text-parchment">
                {state.innRestTokens} held ({state.disciplinedDaysTowardsToken}/
                {DAYS_PER_INN_REST_TOKEN}d)
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            toast.kind === "ok"
              ? "border-verdant/45 bg-verdant/15 text-[#a4e2ae]"
              : "border-crimson/50 bg-crimson/15 text-[#ff9b87]"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Active Punishment Lock Banner */}
      {state.punishmentLocked && activePunishment && (
        <TavernCard variant="crimson" rivets className="p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-crimson/55 bg-crimson/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#ff9b87]">
                <Lock className="h-3 w-3" />
                Progression Lock Active
              </div>
              <h2 className="font-display text-xl text-parchment">
                Punishment Trial: {activePunishment.title}
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-parchment/85">
                {activePunishment.description}
              </p>
              <p className="text-[11px] text-[#ffb09e]">
                Main Weekly &amp; Chapter Boss XP is sealed until you submit proof of completing
                this trial.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveProofQuest(activePunishment)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#ff9b87]/40 bg-gradient-to-b from-[#d9583b] to-[#a93720] px-4 py-2.5 text-xs font-semibold text-white shadow-md transition hover:brightness-110"
            >
              <ShieldAlert className="h-4 w-4" />
              Submit Trial Proof
            </button>
          </div>
        </TavernCard>
      )}

      {/* Inn Rest Sanctuary Banner OR Morning Briefing Oath */}
      {isInnRestToday ? (
        <TavernCard variant="ember" className="p-5">
          <div className="flex items-start gap-3">
            <Moon className="mt-0.5 h-5 w-5 shrink-0 text-amber-lantern" />
            <div>
              <h2 className="font-display text-base text-parchment">
                Inn Sanctuary Active Today ({state.currentDayKey})
              </h2>
              <p className="mt-1 text-xs text-ash">
                You activated an earned Inn Rest Token in advance. Skill decay and Midnight
                Punishment penalties are frozen until tomorrow — recover well for exams or rest.
              </p>
            </div>
          </div>
        </TavernCard>
      ) : !isOathSworn ? (
        <TavernCard variant="scroll" rivets scrollTrim className="p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono-num text-[11px] uppercase tracking-widest text-amber-lantern">
                Morning Briefing • 1-Minute Lock-In
              </p>
              <h2 className="font-display mt-1 text-lg text-parchment">
                Review Your Slate &amp; Swear Today&apos;s Oath
              </h2>
              <p className="mt-1 text-xs text-ash">
                Once sworn, today&apos;s {todaysDailies.length} mandatory Daily Quests are locked
                in — no moving the goalposts before midnight.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                swearOath();
                showBanner("ok", "Morning Oath sworn! Mandatory dailies locked in until midnight.");
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-5 py-2.5 text-xs font-semibold text-[#17110b] shadow-md transition hover:brightness-110"
            >
              <ScrollText className="h-4 w-4" />
              Swear Today&apos;s Oath
            </button>
          </div>
        </TavernCard>
      ) : null}

      {/* Decay Warning Strip */}
      {endangeredSkills.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-lantern/35 bg-amber-lantern/10 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-amber-lantern">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Decay Watch:</strong>{" "}
              {endangeredSkills.map((s) => s.name).join(", ")}{" "}
              {endangeredSkills.length === 1 ? "is" : "are"} growing rusty — practice before
              midnight to prevent XP decay!
            </span>
          </div>
          <Link href="/tree" className="font-semibold text-parchment underline underline-offset-4">
            Inspect Skills
          </Link>
        </div>
      )}

      {/* Main Two-Column Quest Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 cols: Daily Mandatory Oaths + Side Quests */}
        <div className="space-y-6 lg:col-span-2">
          {/* Mandatory Daily Quests */}
          <TavernCard variant="scroll" scrollTrim className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg text-parchment">Daily Mandatory Quests</h2>
                <p className="text-xs text-ash">
                  1-line proof required • Missing any at midnight triggers a Punishment Trial
                </p>
              </div>
              <span className="font-mono-num rounded-full border border-gold/30 bg-[#17120e] px-2.5 py-1 text-xs text-amber-lantern">
                {completedDailiesCount}/{todaysDailies.length}
              </span>
            </div>

            <div className="scroll-divider my-4" />

            <div className="space-y-3">
              {todaysDailies.map((quest) => {
                const skill = skillMap.get(quest.skillId);
                const done = quest.status === "completed";
                return (
                  <div
                    key={quest.id}
                    className={`rounded-xl border p-4 transition ${
                      done
                        ? "border-verdant/35 bg-verdant/[0.07]"
                        : "border-gold/20 bg-[#18130f]/90 hover:border-gold/40"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3">
                        <SkillIcon icon={skill?.icon ?? "sparkles"} framed />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className={`text-sm font-semibold ${
                                done ? "text-[#9ddba7] line-through" : "text-parchment"
                              }`}
                            >
                              {quest.title}
                            </h3>
                            <span className="font-mono-num rounded bg-amber-lantern/15 px-1.5 py-0.5 text-[11px] text-amber-lantern">
                              +{quest.xpReward} XP
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-ash">{quest.description}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-gold/80">
                            <span>{skill?.name}</span>
                            {skill && (
                              <SkillStatusBadge
                                status={getSkillStatus(skill, state.currentDayKey)}
                              />
                            )}
                          </div>
                          {done && quest.proofText && (
                            <p className="mt-2 rounded-md border border-verdant/25 bg-[#121813] px-2.5 py-1.5 text-xs italic text-parchment/85">
                              Proof: &ldquo;{quest.proofText}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      {done ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-verdant">
                          <CheckCircle2 className="h-4 w-4" />
                          Sealed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveProofQuest(quest)}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-lantern/45 bg-amber-lantern/15 px-3.5 py-2 text-xs font-semibold text-amber-lantern transition hover:bg-amber-lantern hover:text-[#17110b]"
                        >
                          <Swords className="h-3.5 w-3.5" />
                          Log Proof
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </TavernCard>

          {/* Optional Side Quests */}
          <TavernCard variant="wood" className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base text-parchment">Optional Side Quests</h2>
                <p className="text-xs text-ash">
                  Bonus XP for extra reps — never triggers penalties if skipped
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSideForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gold/30 bg-[#1a1511] px-3 py-1.5 text-xs font-medium text-parchment hover:border-amber-lantern"
              >
                <Plus className="h-3.5 w-3.5 text-amber-lantern" />
                Add Side Quest
              </button>
            </div>

            {showSideForm && (
              <form
                onSubmit={handleSideSubmit}
                className="mt-4 space-y-3 rounded-xl border border-gold/25 bg-[#15110e] p-4"
              >
                <input
                  type="text"
                  required
                  value={sideTitle}
                  onChange={(e) => setSideTitle(e.target.value)}
                  placeholder="Quest title (e.g., Review lecture notes for 20m)"
                  className="w-full rounded-lg border border-gold/25 bg-[#1b1612] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
                />
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <select
                    value={sideSkillId || state.skills[0]?.id}
                    onChange={(e) => setSideSkillId(e.target.value)}
                    className="rounded-lg border border-gold/25 bg-[#1b1612] px-3 py-2 text-xs text-parchment focus:border-amber-lantern focus:outline-none"
                  >
                    {state.skills.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sideDiff}
                    onChange={(e) =>
                      setSideDiff(e.target.value as "easy" | "medium" | "hard")
                    }
                    className="rounded-lg border border-gold/25 bg-[#1b1612] px-3 py-2 text-xs text-parchment focus:border-amber-lantern focus:outline-none"
                  >
                    <option value="easy">Easy (+25 XP)</option>
                    <option value="medium">Medium (+45 XP)</option>
                    <option value="hard">Hard (+75 XP)</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={sideDesc}
                  onChange={(e) => setSideDesc(e.target.value)}
                  placeholder="Short details (optional)"
                  className="w-full rounded-lg border border-gold/25 bg-[#1b1612] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSideForm(false)}
                    className="rounded-lg px-3 py-1.5 text-xs text-ash hover:text-parchment"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-lantern px-3.5 py-1.5 text-xs font-semibold text-[#17110b]"
                  >
                    Pin Quest
                  </button>
                </div>
              </form>
            )}

            {sideQuests.length === 0 ? (
              <p className="mt-4 text-xs text-ash/80">
                No side quests pinned for today. Add one anytime for extra XP.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {sideQuests.map((q) => {
                  const skill = skillMap.get(q.skillId);
                  const done = q.status === "completed";
                  return (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-gold/20 bg-[#17120e] px-3.5 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-semibold ${
                              done ? "text-verdant line-through" : "text-parchment"
                            }`}
                          >
                            {q.title}
                          </span>
                          <span className="font-mono-num text-[11px] text-amber-lantern">
                            +{q.xpReward} XP
                          </span>
                        </div>
                        <p className="text-[11px] text-ash">{skill?.name}</p>
                      </div>
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-verdant" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveProofQuest(q)}
                          className="rounded-md border border-gold/30 px-2.5 py-1 text-[11px] font-medium text-parchment hover:border-amber-lantern hover:text-amber-lantern"
                        >
                          Log Proof
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </TavernCard>
        </div>

        {/* Right Col: Chapter Boss, Weekly Challenge & Campfire Link */}
        <div className="space-y-5">
          {/* Active Chapter Boss */}
          <TavernCard variant="ember" rivets className="p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-amber-lantern">
                <Crown className="h-3.5 w-3.5" />
                Chapter {state.activeChapterIndex} Boss
              </span>
              {state.punishmentLocked && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#ff9b87]">
                  <Lock className="h-3 w-3" /> Locked
                </span>
              )}
            </div>

            {activeBosses.map((boss) => {
              const skill = skillMap.get(boss.skillId);
              const done = boss.status === "completed";
              return (
                <div key={boss.id} className="mt-3">
                  <h3 className="font-display text-base text-parchment">{boss.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ash">{boss.description}</p>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="text-gold">{skill?.name}</span>
                    <span className="font-mono-num font-semibold text-amber-lantern">
                      +{boss.xpReward} XP
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={done || state.punishmentLocked}
                    onClick={() => setActiveProofQuest(boss)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-amber-lantern/45 bg-amber-lantern/15 px-3 py-2 text-xs font-semibold text-amber-lantern transition hover:bg-amber-lantern hover:text-[#17110b] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {done
                      ? "Boss Defeated"
                      : state.punishmentLocked
                      ? "Clear Punishment Trial First"
                      : "Submit Boss Deliverable Proof"}
                  </button>
                </div>
              );
            })}
          </TavernCard>

          {/* Weekly Challenge */}
          <TavernCard variant="wood" className="p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-gold">
                <Sparkles className="h-3.5 w-3.5" />
                Weekly Challenge
              </span>
              {state.punishmentLocked && <Lock className="h-3.5 w-3.5 text-[#ff9b87]" />}
            </div>

            {weeklyQuests.map((wq) => {
              const done = wq.status === "completed";
              return (
                <div key={wq.id} className="mt-3">
                  <h3 className="text-sm font-semibold text-parchment">{wq.title}</h3>
                  <p className="mt-1 text-xs text-ash">{wq.description}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono-num text-xs text-amber-lantern">
                      +{wq.xpReward} XP
                    </span>
                    <button
                      type="button"
                      disabled={done || state.punishmentLocked}
                      onClick={() => setActiveProofQuest(wq)}
                      className="rounded-lg border border-gold/30 px-3 py-1.5 text-xs font-medium text-parchment hover:border-amber-lantern hover:text-amber-lantern disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {done ? "Completed" : "Log Proof"}
                    </button>
                  </div>
                </div>
              );
            })}
          </TavernCard>

          {/* Evening Campfire CTA */}
          <TavernCard variant="scroll" className="p-5">
            <div className="flex items-center gap-2.5">
              <Flame className="h-5 w-5 text-ember" />
              <h3 className="font-display text-base text-parchment">Evening Campfire</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ash">
              Done for the day? Step to the Campfire to log your reflection and settle Midnight
              Judgment.
            </p>
            <Link
              href="/campfire"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-amber-lantern to-ember px-4 py-2.5 text-xs font-semibold text-[#17110b] shadow-md transition hover:brightness-110"
            >
              <Flame className="h-4 w-4" />
              Open Campfire Ritual
            </Link>
          </TavernCard>
        </div>
      </div>

      {/* Proof Submission Modal */}
      {activeProofQuest && (
        <ProofModal
          quest={activeProofQuest}
          skill={skillMap.get(activeProofQuest.skillId)}
          onClose={() => setActiveProofQuest(null)}
          onSubmit={(proof) => {
            const res = submitQuestProof(activeProofQuest.id, proof);
            if (res.ok) {
              const lvlEvent = res.events?.find((e) => e.type === "level_up");
              const unlockedEvent = res.events?.find((e) => e.type === "chapter_unlocked");
              if (unlockedEvent) {
                showBanner("ok", `${unlockedEvent.title}!`);
              } else if (lvlEvent) {
                showBanner("ok", `Proof sealed — ${lvlEvent.title}`);
              } else if (activeProofQuest.type === "punishment") {
                showBanner("ok", "Punishment Trial cleared! Main & Boss progression unlocked.");
              } else {
                showBanner("ok", `Proof sealed (+${activeProofQuest.xpReward} XP)!`);
              }
            }
            return res;
          }}
        />
      )}

      {/* Inn Rest Token Modal */}
      {showInnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <TavernCard variant="scroll" rivets className="w-full max-w-md p-6">
            <div className="flex items-center gap-2.5">
              <Moon className="h-5 w-5 text-amber-lantern" />
              <h2 className="font-display text-lg text-parchment">Inn Rest Sanctuary</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ash">
              Earn <strong>1 Inn Rest Token</strong> every {DAYS_PER_INN_REST_TOKEN} disciplined
              days (max 3 held). Tokens must be activated <strong>in advance</strong> for sick days
              or heavy exams — never retroactively after missing midnight.
            </p>

            <div className="mt-4 rounded-lg border border-gold/25 bg-[#15110e] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-ash">Tokens Available</span>
                <span className="font-mono-num font-semibold text-amber-lantern">
                  {state.innRestTokens} / 3
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-ash">Next Token Progress</span>
                <span className="font-mono-num text-parchment">
                  {state.disciplinedDaysTowardsToken} / {DAYS_PER_INN_REST_TOKEN} disciplined days
                </span>
              </div>
              {state.innRestScheduledForDayKey && (
                <div className="mt-2 rounded bg-amber-lantern/15 px-2 py-1 text-amber-lantern">
                  Active Rest Scheduled: {state.innRestScheduledForDayKey}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={state.innRestTokens <= 0 || isInnRestToday}
                onClick={() => handleScheduleRest(state.currentDayKey)}
                className="rounded-lg border border-gold/35 bg-[#201913] px-3 py-2.5 text-xs font-semibold text-parchment hover:border-amber-lantern disabled:opacity-40"
              >
                Rest Today ({state.currentDayKey})
              </button>
              <button
                type="button"
                disabled={state.innRestTokens <= 0}
                onClick={() => handleScheduleRest(addDaysToDayKey(state.currentDayKey, 1))}
                className="rounded-lg border border-gold/35 bg-[#201913] px-3 py-2.5 text-xs font-semibold text-parchment hover:border-amber-lantern disabled:opacity-40"
              >
                Rest Tomorrow ({addDaysToDayKey(state.currentDayKey, 1)})
              </button>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInnModal(false)}
                className="rounded-lg border border-gold/25 px-4 py-1.5 text-xs text-ash hover:text-parchment"
              >
                Close
              </button>
            </div>
          </TavernCard>
        </div>
      )}
    </div>
  );
}
