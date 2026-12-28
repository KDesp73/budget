"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem("theme", dark ? "dark" : "light");
  } catch {}
  window.dispatchEvent(new CustomEvent("budget:themechange", { detail: { dark } }));
}

export default function ThemeToggle({
  variant = "ghost",
  className,
}: {
  variant?: "ghost" | "outline";
  className?: string;
}) {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    const sync = () => setDark(document.documentElement.classList.contains("dark"));
    sync();
    window.addEventListener("budget:themechange", sync);
    return () => window.removeEventListener("budget:themechange", sync);
  }, []);

  return (
    <Button
      type="button"
      variant={variant}
      size="icon"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        const next = !(dark ?? document.documentElement.classList.contains("dark"));
        setDark(next);
        applyTheme(next);
      }}
      className={className}
    >
      {dark === null ? (
        <Sun className="size-4 opacity-0" />
      ) : dark ? (
        <Sun className="size-[18px]" />
      ) : (
        <Moon className="size-[18px]" />
      )}
    </Button>
  );
}
