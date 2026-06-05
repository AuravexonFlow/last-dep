"use client";

import React from "react";
import { useI18n } from "./LanguageProvider";

export default function LanguageToggle() {
  const { lang, setLang } = useI18n();

  return (
    <div className="flex items-center gap-2">
      <button
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
        className={`text-sm px-2 py-1 rounded ${lang === "en" ? "bg-slate-200" : "hover:opacity-80"}`}
      >
        EN
      </button>
      <button
        aria-pressed={lang === "si"}
        onClick={() => setLang("si")}
        className={`text-sm px-2 py-1 rounded ${lang === "si" ? "bg-slate-200" : "hover:opacity-80"}`}
      >
        සි
      </button>
    </div>
  );
}
