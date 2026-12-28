"use client";

import { useState, useRef } from "react";
import { Search, CalendarDays, ArrowLeftRight } from "lucide-react";
import SearchTab from "./search-tab";
import MonthTab from "./month-tab";
import CompareTab from "./compare-tab";
import { cn } from "@/lib/utils";

type Tab = "search" | "month" | "compare";

const TABS: { value: Tab; label: string; icon: typeof Search }[] = [
  { value: "search", label: "Search", icon: Search },
  { value: "month", label: "By Month", icon: CalendarDays },
  { value: "compare", label: "Compare", icon: ArrowLeftRight },
];

export default function HistoryPage() {
  const [tab, setTab] = useState<Tab>("search");
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ search: null, month: null, compare: null });

  const onKeyDown = (e: React.KeyboardEvent, current: Tab) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const idx = TABS.findIndex((t) => t.value === current);
    const nextIdx = e.key === "ArrowRight"
      ? (idx + 1) % TABS.length
      : (idx - 1 + TABS.length) % TABS.length;
    const next = TABS[nextIdx].value;
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pt-4 sm:gap-6 sm:pt-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">History</h1>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          Search transactions, browse months, and compare spending
        </p>
      </div>

      <div
        role="tablist"
        aria-label="History views"
        className="grid grid-cols-3 gap-1 rounded-2xl border border-border/70 bg-muted/60 p-1"
      >
        {TABS.map((t) => {
          const active = tab === t.value;
          const Icon = t.icon;
          return (
            <button
              key={t.value}
              ref={(el) => { tabRefs.current[t.value] = el; }}
              id={`tab-${t.value}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${t.value}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(t.value)}
              onKeyDown={(e) => onKeyDown(e, t.value)}
              className={cn(
                "flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                active
                  ? "bg-card text-foreground shadow-xs ring-1 ring-border/60"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("size-3.5 sm:size-4", active && "text-primary")} />
              {t.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === "search" && <SearchTab />}
        {tab === "month" && <MonthTab />}
        {tab === "compare" && <CompareTab />}
      </div>
    </div>
  );
}
