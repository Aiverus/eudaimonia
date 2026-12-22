"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";

export interface PreferenceControlsProps {
  variant?: "sidebar" | "topbar";
  surface?: "auto" | "light" | "dark";
  className?: string;
}

export function PreferenceControls({
  variant = "topbar",
  surface = "auto",
  className = "",
}: PreferenceControlsProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { lang, setLang, dict } = useLanguage();

  const isLight = resolvedTheme === "light";
  const themeActionLabel = isLight
    ? dict.theme.switchToDark
    : dict.theme.switchToLight;

  const shellTone =
    surface === "dark"
      ? "border-[#f5efe6]/15 bg-[#181512]/75 text-[#f5efe6]"
      : surface === "light"
      ? "border-[#DFD5C5] bg-[#FFFDF9]/90 text-[#1E1A16]"
      : "border-tavern-border bg-tavern-surface/85 text-parchment";

  const mutedTextTone =
    surface === "dark"
      ? "text-[#9d9387] hover:text-[#f5efe6]"
      : surface === "light"
      ? "text-[#5F564C] hover:text-[#1E1A16]"
      : "text-ash hover:text-parchment";

  const activePillTone =
    surface === "dark"
      ? "bg-[#f5a623]/20 text-[#f5a623] border-[#f5a623]/35"
      : surface === "light"
      ? "bg-[#D4820A]/15 text-[#B86B00] border-[#B86B00]/30"
      : "bg-amber-lantern/15 text-amber-lantern border-amber-lantern/30";

  const themeButtonClasses =
    variant === "sidebar"
      ? `inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${shellTone} hover:border-amber-lantern/40`
      : `inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${shellTone} hover:border-amber-lantern/40`;

  return (
    <div
      className={`inline-flex items-center gap-1.5 ${
        variant === "sidebar" ? "w-full justify-between" : ""
      } ${className}`.trim()}
    >
      {/* Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={themeActionLabel}
        title={themeActionLabel}
        className={themeButtonClasses}
      >
        {isLight ? (
          <Moon className="h-3.5 w-3.5 shrink-0 text-amber-lantern" />
        ) : (
          <Sun className="h-3.5 w-3.5 shrink-0 text-amber-lantern" />
        )}
        {variant === "sidebar" && (
          <span className="truncate">
            {isLight ? dict.theme.light : dict.theme.dark}
          </span>
        )}
      </button>

      {/* Language Switcher (EN | VI) */}
      <div
        role="group"
        aria-label={dict.lang.switchAria}
        className={`inline-flex items-center rounded-lg border p-0.5 ${shellTone}`}
      >
        <button
          type="button"
          onClick={() => setLang("en")}
          aria-pressed={lang === "en"}
          title={dict.lang.en}
          className={`rounded-md border px-2 py-1 text-[11px] font-semibold tracking-wide transition-colors ${
            lang === "en"
              ? activePillTone
              : `border-transparent ${mutedTextTone}`
          }`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang("vi")}
          aria-pressed={lang === "vi"}
          title={dict.lang.vi}
          className={`rounded-md border px-2 py-1 text-[11px] font-semibold tracking-wide transition-colors ${
            lang === "vi"
              ? activePillTone
              : `border-transparent ${mutedTextTone}`
          }`}
        >
          VI
        </button>
      </div>
    </div>
  );
}
