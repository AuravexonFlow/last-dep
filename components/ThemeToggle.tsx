"use client";

import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const t = localStorage.getItem('theme');
      if (t === 'light' || t === 'dark') return t;
    } catch {}
    return 'dark';
  });

  // Initialize from OS preference on first mount if not stored
  useEffect(() => {
    try {
      const stored = localStorage.getItem('theme');
      if (!stored && window.matchMedia) {
        const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
        requestAnimationFrame(() => setTheme(prefersLight ? 'light' : 'dark'));
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const root = document.documentElement;
      if (theme === 'dark') {
        root.classList.add('dark');
        root.classList.remove('inverted');
      } else {
        root.classList.remove('dark');
        root.classList.add('inverted');
      }
      localStorage.setItem('theme', theme);
    } catch {}
  }, [theme]);

  return (
    <button
      aria-label="Toggle theme"
      className="inline-flex items-center gap-2 rounded-md px-3 py-2 bg-white/5 text-sm font-medium text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-sky-400"
      onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
    >
      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );
}
