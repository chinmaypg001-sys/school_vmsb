import { useEffect, useState } from "react";

export type AppLang = "en" | "mr";

export const APP_LANG_STORAGE_KEY = "school_ui_lang";

let currentLang: AppLang = "en";
let initializedFromStorage = false;
const listeners = new Set<(lang: AppLang) => void>();

function applyHtmlLang(lang: AppLang) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang === "mr" ? "mr" : "en";
  }
}

export function getAppLanguage(): AppLang {
  return currentLang;
}

export function setAppLanguage(lang: AppLang) {
  currentLang = lang;
  initializedFromStorage = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(APP_LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage quota or private mode failures
    }
  }
  applyHtmlLang(lang);
  listeners.forEach((listener) => listener(lang));
}

/**
 * SSR-safe global language hook.
 * Always initializes to "en" on the server / first render to avoid hydration mismatch,
 * then syncs from localStorage on mount and stays synchronized across all components.
 */
export function useAppLanguage() {
  const [lang, setLangState] = useState<AppLang>(() => currentLang);

  useEffect(() => {
    if (!initializedFromStorage && typeof window !== "undefined") {
      initializedFromStorage = true;
      try {
        const saved = window.localStorage.getItem(APP_LANG_STORAGE_KEY);
        if (saved === "mr" || saved === "en") {
          currentLang = saved;
        }
      } catch {
        // Ignore storage read errors
      }
      applyHtmlLang(currentLang);
    }

    if (currentLang !== lang) {
      setLangState(currentLang);
    }

    const listener = (next: AppLang) => setLangState(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [lang]);

  return {
    lang,
    isMarathi: lang === "mr",
    setLang: setAppLanguage,
  };
}

/** Pick English or Marathi string based on current language. */
export function tr(lang: AppLang, en: string, mr: string): string {
  return lang === "mr" ? mr : en;
}
