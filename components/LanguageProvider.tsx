"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import translations from "../lib/i18n/translations";

type Lang = "en" | "si";

const LocalStorageKey = "eduscore:lang";

const I18nContext = createContext<{
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}>({
  lang: "en",
  setLang: () => {},
  t: (k) => k,
});

export const LanguageProvider: React.FC<React.PropsWithChildren<Record<string, unknown>>> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LocalStorageKey) as Lang | null;
      if (saved) {
        requestAnimationFrame(() => setLangState(saved));
        document.cookie = `NEXT_LOCALE=${saved}; path=/`;
        return;
      }

      const nav = typeof navigator !== "undefined" ? navigator.language : "en";
      const detected = nav.startsWith("si") ? "si" : "en";
      requestAnimationFrame(() => setLangState(detected));
      localStorage.setItem(LocalStorageKey, detected);
      document.cookie = `NEXT_LOCALE=${detected}; path=/`;
    } catch (e) {
      // ignore
    }
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LocalStorageKey, l);
      document.cookie = `NEXT_LOCALE=${l}; path=/`;
    } catch (e) {}
  };

  const t = (key: string) => {
    const dict = translations[lang] || {};
    return dict[key] || key;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);

export default LanguageProvider;
