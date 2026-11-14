"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { themeChangeEvent, themeSetEvent } from "../theme";

function subscribe(listener: () => void) {
  window.addEventListener(themeChangeEvent, listener);
  return () => window.removeEventListener(themeChangeEvent, listener);
}

const getSnapshot = () =>
  document.documentElement.dataset.theme === "dark";
const getServerSnapshot = () => false;

export function ThemeSwitcher() {
  const isDark = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  return (
    <button
      type="button"
      className="theme-switcher"
      role="switch"
      aria-label="Mode gelap"
      aria-checked={isDark}
      title={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      onClick={() =>
        window.dispatchEvent(
          new CustomEvent(themeSetEvent, { detail: isDark ? "light" : "dark" }),
        )
      }
    >
      <span className="theme-track" aria-hidden="true">
        <Sun size={14} />
        <Moon size={14} />
        <span className="theme-thumb" />
      </span>
    </button>
  );
}
