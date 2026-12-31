"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { Segmented } from "@/components/segmented";
import { chooseTheme, readTheme, subscribeToTheme, type ThemeChoice } from "@/lib/theme";

// One tap between light and dark. Which icon shows is up to the stylesheet,
// because the server can't know which one this device is using.
export function ThemeToggle({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      aria-label="Switch between light and dark"
      onClick={() => chooseTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark")}
      className={`theme-choice ${className}`}
    >
      <Moon className="h-5 w-5 dark:hidden" aria-hidden="true" />
      <Sun className="hidden h-5 w-5 dark:block" aria-hidden="true" />
    </button>
  );
}

const CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "device", label: "My device" },
];

export function ThemeSetting() {
  const choice = useSyncExternalStore(subscribeToTheme, readTheme, () => "light" as const);
  return (
    <div className="rounded-full bg-well [&_[role=group]]:!bg-transparent">
      <Segmented label="Light or dark" size="sm" options={CHOICES} value={choice} onChange={chooseTheme} />
    </div>
  );
}
