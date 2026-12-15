"use client";

import React, { useState } from "react";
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
    const res = onSubmit({
      proofText,
      proofUrl: proofUrl.trim() || undefined,
      proofImageDataUrl,
    });
    if (!res.ok) {
      setError(res.error || "Please provide valid proof.");
      return;
    }
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm">
      <TavernCard
        variant={isPunishment ? "crimson" : isBoss ? "ember" : "scroll"}
        rivets
        className="w-full max-w-lg p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-[11px] uppercase tracking-widest text-amber-lantern">
              {isPunishment
                ? "Punishment Trial Proof • Unlocks Main Progression"
                : isBoss
                ? "Chapter Boss Proof • Deliverable Required"
                : "Quest Proof • Honest Ledger"}
            </p>
            <h2 className="font-display mt-1 text-xl text-parchment">{quest.title}</h2>
            <p className="mt-1 text-xs text-ash">
              {skill ? `${skill.name} • ` : ""}
              <span className="font-mono-num text-amber-lantern">+{quest.xpReward} XP</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ash hover:bg-white/5 hover:text-parchment"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scroll-divider my-4" />

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
              {isBoss
                ? "Deliverable Summary & Reflection (min 20 chars or attachment)"
                : "What did you actually accomplish? (1-line proof)"}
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
                  ? "Describe what you built, shipped, or achieved and what you learned..."
                  : isPunishment
                  ? "Log exact proof of completing your comfort-zone trial..."
                  : "e.g., Built the auth middleware and solved 2 LeetCode medium problems phone-free."
              }
              className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
            />
          </div>

          {isBoss && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-ash">
                  <Link2 className="h-3.5 w-3.5 text-gold" />
                  Deliverable Link (optional)
                </label>
                <input
                  type="url"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-ash">
                  <ImagePlus className="h-3.5 w-3.5 text-gold" />
                  Proof Photo / Screenshot
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-ash file:mr-2 file:rounded-md file:border file:border-gold/30 file:bg-[#221c16] file:px-2.5 file:py-1.5 file:text-xs file:text-parchment hover:file:border-amber-lantern"
                />
              </div>
            </div>
          )}

          {proofImageDataUrl && (
            <div className="overflow-hidden rounded-lg border border-gold/30 bg-[#120f0c] p-2">
              <img
                src={proofImageDataUrl}
                alt="Attached proof preview"
                className="max-h-36 w-full rounded object-cover"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-crimson/50 bg-crimson/15 p-3 text-xs text-[#ff9b87]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gold/25 px-4 py-2 text-xs text-ash hover:text-parchment"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-amber-lantern to-ember px-4 py-2 text-xs font-semibold text-[#17110b] shadow-md transition hover:brightness-110"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPunishment ? "Submit Proof & Lift Lock" : "Seal Proof & Claim XP"}
            </button>
          </div>
        </form>
      </TavernCard>
    </div>
  );
}
