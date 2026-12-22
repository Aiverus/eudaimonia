"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  getDictionary,
  interpolate,
  type Dictionary,
  type Language,
} from "@/lib/i18n";

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

export const THEME_STORAGE_KEY = "eudaimonia_theme";

const DARK_THEME_COLOR = "#141210";
const LIGHT_THEME_COLOR = "#F6F1E8";

function parseThemePreference(raw: string | null): ThemePreference {
  if (raw === "light" || raw === "dark" || raw === "system") {
    return raw;
  }
  return "dark";
}

function parseLanguage(raw: string | null): Language {
  if (raw === "en" || raw === "vi") {
    return raw;
  }
  return DEFAULT_LANGUAGE;
}

interface PreferencesContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
  lang: Language;
  setLang: (next: Language) => void;
  dict: Dictionary;
  interpolate: typeof interpolate;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<ThemePreference>("dark");
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("dark");
  const [lang, setLangState] = useState<Language>(DEFAULT_LANGUAGE);
  const [hydrated, setHydrated] = useState(false);

  // Sync persisted preferences and system color scheme on mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const storedTheme = parseThemePreference(
        window.localStorage.getItem(THEME_STORAGE_KEY)
      );
      setThemeState(storedTheme);
    } catch {
      // ignore storage errors
    }

    try {
      const storedLang = parseLanguage(
        window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
      );
      setLangState(storedLang);
    } catch {
      // ignore storage errors
    }

    const mql =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: light)")
        : null;

    if (mql) {
      setSystemTheme(mql.matches ? "light" : "dark");
      const onChange = (e: MediaQueryListEvent) => {
        setSystemTheme(e.matches ? "light" : "dark");
      };
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", onChange);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(onChange);
      }

      const onStorage = (e: StorageEvent) => {
        if (e.key === THEME_STORAGE_KEY) {
          setThemeState(parseThemePreference(e.newValue));
        } else if (e.key === LANGUAGE_STORAGE_KEY) {
          setLangState(parseLanguage(e.newValue));
        }
      };
      window.addEventListener("storage", onStorage);
      setHydrated(true);

      return () => {
        if (typeof mql.removeEventListener === "function") {
          mql.removeEventListener("change", onChange);
        } else if (typeof mql.removeListener === "function") {
          mql.removeListener(onChange);
        }
        window.removeEventListener("storage", onStorage);
      };
    }

    setHydrated(true);
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === "system" ? systemTheme : theme;

  // Apply resolved theme to document root and theme-color meta tag
  useEffect(() => {
    if (!hydrated || typeof document === "undefined") return;
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    const themeColor =
      resolvedTheme === "light" ? LIGHT_THEME_COLOR : DARK_THEME_COLOR;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = themeColor;
  }, [resolvedTheme, hydrated]);

  // Apply language to document root
  useEffect(() => {
    if (!hydrated || typeof document === "undefined") return;
    document.documentElement.lang = lang;
  }, [lang, hydrated]);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const currentResolved: ResolvedTheme =
        prev === "system" ? systemTheme : prev;
      const next: ThemePreference =
        currentResolved === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [systemTheme]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const dict = useMemo(() => getDictionary(lang), [lang]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
      lang,
      setLang,
      dict,
      interpolate,
    }),
    [theme, resolvedTheme, setTheme, toggleTheme, lang, setLang, dict]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    return {
      theme: "dark" as ThemePreference,
      resolvedTheme: "dark" as ResolvedTheme,
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }
  return {
    theme: ctx.theme,
    resolvedTheme: ctx.resolvedTheme,
    setTheme: ctx.setTheme,
    toggleTheme: ctx.toggleTheme,
  };
}

export function useLanguage() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    return {
      lang: DEFAULT_LANGUAGE,
      setLang: () => {},
      dict: getDictionary(DEFAULT_LANGUAGE),
      interpolate,
    };
  }
  return {
    lang: ctx.lang,
    setLang: ctx.setLang,
    dict: ctx.dict,
    interpolate: ctx.interpolate,
  };
}
