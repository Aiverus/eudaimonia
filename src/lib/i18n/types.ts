export type Language = "en" | "vi";

export interface SupportedLanguageOption {
  code: Language;
  label: string;
  nativeLabel: string;
}

export interface LocalizedQuestCopy {
  title: string;
  description: string;
  promptHint: string;
}
