"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ImagePlus, Link2, ShieldAlert, X } from "lucide-react";
import type { Quest, Skill } from "@/lib/engine";
import { TavernCard } from "@/components/ui/TavernCard";

interface ProofModalProps {
  quest: Quest;
  skill?: Skill;
  onClose: () => void;
  onSubmit: (proof: {
    proofText: string;
    proofUrl?: string;
    proofImageDataUrl?: string;
  }) => { ok: boolean; error?: string };
}

export function ProofModal({ quest, skill, onClose, onSubmit }: ProofModalProps) {
  const [proofText, setProofText] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofImageDataUrl, setProofImageDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const isBoss = quest.type === "boss";
  const isPunishment = quest.type === "punishment";

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setError("Please keep proof images under 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProofImageDataUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    const cleanedUrl = proofUrl.trim();
    if (cleanedUrl && !/^https?:\/\//i.test(cleanedUrl)) {
      setError("Deliverable link must start with https:// or http://");
      return;
    }
    const res = onSubmit({
      proofText,
      proofUrl: cleanedUrl || undefined,
      proofImageDataUrl,
    });
    if (!res.ok) {
      setError(res.error || "Please add a quick note of what you did.");
      return;
    }
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={quest.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <TavernCard
        variant={isPunishment ? "crimson" : isBoss ? "amber" : "elevated"}
        className="w-full max-w-lg p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
              {isPunishment
                ? "Accountability Trial"
                : isBoss
                ? "Milestone Deliverable"
                : "Quick Proof Check"}
            </p>
            <h2 className="font-display mt-1 text-lg font-semibold text-parchment">
              {quest.title}
            </h2>
            <p className="mt-0.5 text-xs text-ash">
              {skill ? `${skill.name} • ` : ""}
              <span className="font-mono-num text-amber-lantern">+{quest.xpReward} XP</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ash hover:bg-white/5 hover:text-parchment"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scroll-divider my-4" />

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-parchment/90">
              {isBoss
                ? "What did you ship or achieve? (min 20 chars or link/photo)"
                : "One honest line: what did you actually do?"}
            </label>
            <textarea
              rows={isBoss ? 4 : 3}
              autoFocus
              value={proofText}
              onChange={(e) => {
                setProofText(e.target.value);
                setError(null);
              }}
              placeholder={
                isBoss
                  ? "Summarize your deliverable and what it proved..."
                  : "e.g., Built the API endpoint and ran 25m without checking my phone."
              }
              className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
            />
          </div>

          {isBoss && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] text-ash">
                  <Link2 className="h-3.5 w-3.5" />
                  Link (optional)
                </label>
                <input
                  type="url"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] text-ash">
                  <ImagePlus className="h-3.5 w-3.5" />
                  Photo / Screenshot
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-ash file:mr-2 file:rounded-lg file:border file:border-white/15 file:bg-white/[0.05] file:px-2.5 py-1 file:text-xs file:text-parchment"
                />
              </div>
            </div>
          )}

          {proofImageDataUrl && (
            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#110e0c] p-2">
              <img
                src={proofImageDataUrl}
                alt="Proof preview"
                className="max-h-36 w-full rounded-lg object-cover"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-3 text-xs text-[#ff9b87]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs text-ash hover:text-parchment"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-[#14100b] transition-opacity hover:opacity-90"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPunishment ? "Complete Trial & Unlock" : "Save Proof"}
            </button>
          </div>
        </form>
      </TavernCard>
    </div>
  );
}
