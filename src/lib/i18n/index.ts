import type { QuestLibraryTemplate } from "@/lib/engine/questLibrary";
import { en, type Dictionary } from "./en";
import { vi } from "./vi";
import { QUESTS_VI } from "./quests.vi";
import type { Language, LocalizedQuestCopy, SupportedLanguageOption } from "./types";

export type { Language, Dictionary, LocalizedQuestCopy, SupportedLanguageOption };

export const DEFAULT_LANGUAGE: Language = "en";
export const LANGUAGE_STORAGE_KEY = "eudaimonia_lang";

export const SUPPORTED_LANGUAGES: readonly {
  code: Language;
  label: string;
  nativeLabel: string;
}[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "vi", label: "Vietnamese", nativeLabel: "Tiếng Việt" },
] as const;

export function getDictionary(lang: Language): Dictionary {
  return lang === "vi" ? vi : en;
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      return String(params[key]);
    }
    return match;
  });
}

export function getLocalizedQuestTemplate(
  template: QuestLibraryTemplate,
  lang: Language
): { title: string; description: string; promptHint: string } {
  if (lang === "vi") {
    const localized = QUESTS_VI[template.id];
    if (localized) {
      return localized;
    }
  }
  return {
    title: template.title,
    description: template.description,
    promptHint: template.promptHint,
  };
}

export { en, vi, QUESTS_VI };
export {
  applyStateTranslationOverlay,
  buildLocalStateOverlay,
  detectStateLanguage,
  getStateTranslationFingerprint,
  type TranslatedStateOverlay,
} from "./stateOverlay";
