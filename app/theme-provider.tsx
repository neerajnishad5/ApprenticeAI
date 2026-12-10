"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

type Theme = "light" | "dark";
type ThemeContextValue = { theme: Theme; toggleTheme: () => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);
const listeners = new Set<() => void>();

function getThemeSnapshot(): Theme {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem("studybuddy-theme");
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

function subscribeToTheme(listener: () => void) {
  listeners.add(listener);
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const handleSystemThemeChange = () => {
    if (!localStorage.getItem("studybuddy-theme")) {
      applyTheme(getThemeSnapshot());
      listeners.forEach((notify) => notify());
    }
  };
  mediaQuery.addEventListener("change", handleSystemThemeChange);
  applyTheme(getThemeSnapshot());

  return () => {
    listeners.delete(listener);
    mediaQuery.removeEventListener("change", handleSystemThemeChange);
  };
}

function getServerThemeSnapshot(): Theme {
  return "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    localStorage.setItem("studybuddy-theme", next);
    applyTheme(next);
    listeners.forEach((listener) => listener());
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function ThemeToggle() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeToggle must be used within ThemeProvider.");

  const nextTheme = context.theme === "light" ? "dark" : "light";
  return (
    <button
      type="button"
      onClick={context.toggleTheme}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
      className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground transition hover:bg-secondary hover:cursor-pointer"
    >
      {context.theme === "light" ? "Dark mode" : "Light mode"}
    </button>
  );
}
