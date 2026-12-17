"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface ModalPortalProps {
  onClose: () => void;
  ariaLabel: string;
  children: React.ReactNode;
}

/**
 * Renders modal + fixed viewport backdrop directly into document.body via React Portal
 * so CSS containment/overflow ancestors cannot trap fixed positioning, and locks both
 * document.body and the AppShell scroll container while open.
 */
export function ModalPortal({ onClose, ariaLabel, children }: ModalPortalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const scrollContainer = document.querySelector<HTMLElement>("[data-app-scroll-container]");
    const prevContainerOverflow = scrollContainer?.style.overflow ?? "";
    if (scrollContainer) {
      scrollContainer.style.overflow = "hidden";
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      if (scrollContainer) {
        scrollContainer.style.overflow = prevContainerOverflow;
      }
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
    >
      {children}
    </div>,
    document.body
  );
}
