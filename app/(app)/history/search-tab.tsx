"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  searchExpenses,
  getCategories,
} from "@/app/actions/expenses";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardAction,
} from "@/components/ui/card";
import { Search, Loader2, RotateCcw, SlidersHorizontal, ReceiptText } from "lucide-react";
import ExpenseList from "./expense-list";
import EmptyState from "@/components/empty-state";
import { useCategories } from "@/components/categories-provider";
import { cn } from "@/lib/utils";
import type { Expense } from "@/app/actions/expenses";

type DatePreset = "past_week" | "past_month" | "past_3_months" | "past_6_months" | "past_year" | "custom" | "all";

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "past_week", label: "Past week" },
  { value: "past_month", label: "Past month" },
  { value: "past_3_months", label: "Past 3 months" },
  { value: "past_6_months", label: "Past 6 months" },
  { value: "past_year", label: "Past year" },
  { value: "custom", label: "Custom" },
];

function toLocalKey(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getDatesForPreset(preset: DatePreset): { start: string; end: string } | null {
  if (preset === "all" || preset === "custom") return null;

  const end = new Date();
  const start = new Date();

  switch (preset) {
    case "past_week":
      start.setDate(start.getDate() - 7);
      break;
    case "past_month":
      start.setMonth(start.getMonth() - 1);
      break;
    case "past_3_months":
      start.setMonth(start.getMonth() - 3);
      break;
    case "past_6_months":
      start.setMonth(start.getMonth() - 6);
      break;
    case "past_year":
      start.setFullYear(start.getFullYear() - 1);
      break;
  }

  return {
    start: toLocalKey(start),
    end: toLocalKey(end),
  };
}

type ExpenseType = "all" | "daily" | "monthly" | "variable_monthly";

export default function SearchTab() {
  const { categories: categoryDefs, resolve } = useCategories();
  const [resultState, setResultState] = useState<{ key: string; items: Expense[] } | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [type, setType] = useState<ExpenseType>("all");
  const [category, setCategory] = useState("");
  const [rawCategories, setRawCategories] = useState<string[]>([]);
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [displayLimit, setDisplayLimit] = useState(20);

  const hasActiveFilters =
    search !== "" || datePreset !== "all" || type !== "all" || category !== "" || startDate !== "" || endDate !== "";

  useEffect(() => {
    getCategories().then(setRawCategories);
  }, []);

  const categoryOptions = useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const def of categoryDefs) {
      const key = def.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(def.name);
    }
    for (const raw of rawCategories) {
      if (resolve(raw).matched) continue;
      const key = raw.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(raw);
    }
    return out;
  }, [categoryDefs, rawCategories, resolve]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = useMemo(() => {
    const presetDates = datePreset !== "custom" ? getDatesForPreset(datePreset) : null;
    const params = {
      search: debouncedSearch.trim() || undefined,
      startDate: (presetDates ? presetDates.start : startDate || undefined) ?? undefined,
      endDate: (presetDates ? presetDates.end : endDate || undefined) ?? undefined,
      type,
      category: category || undefined,
    };
    return { key: JSON.stringify(params), params };
  }, [debouncedSearch, startDate, endDate, type, category, datePreset]);

  const loaded = resultState !== null;
  const searching = resultState?.key !== query.key;
  const expenses = resultState?.items ?? [];
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const displayed = expenses.slice(0, displayLimit);
  const hasMore = displayLimit < expenses.length;

  useEffect(() => {
    let cancelled = false;
    searchExpenses(query.params)
      .then((result) => {
        if (cancelled) return;
        setResultState({ key: query.key, items: result });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [query]);

  const refresh = useCallback(() => {
    searchExpenses(query.params).then((result) => {
      setResultState((prev) => (prev && prev.key === query.key ? { key: query.key, items: result } : prev));
    });
  }, [query]);

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStartDate("");
    setEndDate("");
    setType("all");
    setCategory("");
    setDatePreset("all");
    setDisplayLimit(20);
  };

  const chipClass = (active: boolean) =>
    cn(
      "h-9 shrink-0 rounded-xl border px-3 text-xs font-medium transition-all",
      active
        ? "border-primary/20 bg-primary text-primary-foreground shadow-2xs"
        : "border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground"
    );

  if (!loaded) {
    return (
      <div className="animate-pulse space-y-5">
        <Card>
          <CardHeader>
            <div className="h-5 w-20 rounded bg-muted" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-11 rounded-xl bg-muted" />
            <div className="flex gap-2 overflow-hidden">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-9 w-24 shrink-0 rounded-xl bg-muted" />
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="h-5 w-28 rounded bg-muted" />
          </CardHeader>
          <CardContent className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 rounded-2xl bg-muted" />
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-primary" />
            Filters
          </CardTitle>
          <CardAction>
            {hasActiveFilters && (
              <Button type="button" variant="ghost" size="sm" onClick={resetFilters} className="text-primary">
                <RotateCcw className="size-3.5" />
                Clear
              </Button>
            )}
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="history-search" className="text-xs font-medium text-muted-foreground">
              Search by name
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="history-search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setDisplayLimit(20);
                }}
                placeholder="Search expenses..."
                className="h-11 bg-muted/30 pl-10 pr-10 focus-visible:bg-card"
              />
              {search !== debouncedSearch && (
                <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-primary" />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Date range</p>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 no-scrollbar">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  aria-pressed={datePreset === p.value}
                  onClick={() => {
                    setDatePreset(p.value);
                    setDisplayLimit(20);
                    if (p.value !== "custom") {
                      const dates = getDatesForPreset(p.value);
                      setStartDate(dates?.start ?? "");
                      setEndDate(dates?.end ?? "");
                    }
                  }}
                  className={chipClass(datePreset === p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {datePreset === "custom" && (
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-muted/35 p-3">
              <div className="space-y-1.5">
                <label htmlFor="search-from" className="block text-xs font-medium text-muted-foreground">From</label>
                <Input
                  id="search-from"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDisplayLimit(20);
                  }}
                  className="h-10 bg-card"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="search-to" className="block text-xs font-medium text-muted-foreground">To</label>
                <Input
                  id="search-to"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDisplayLimit(20);
                  }}
                  className="h-10 bg-card"
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Expense type</p>
            <div className="grid grid-cols-4 gap-1.5">
              {(["all", "daily", "monthly", "variable_monthly"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={type === t}
                  onClick={() => {
                    setType(t);
                    setDisplayLimit(20);
                  }}
                  className={cn(
                    "h-9 rounded-xl border px-1 text-[11px] font-medium transition-all sm:text-xs",
                    type === t
                      ? "border-primary/20 bg-primary text-primary-foreground shadow-2xs"
                      : "border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground"
                  )}
                >
                  {t === "all" ? "All" : t === "daily" ? "Daily" : t === "monthly" ? "Monthly" : "Variable"}
                </button>
              ))}
            </div>
          </div>

          {categoryOptions.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Category</p>
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 no-scrollbar">
                <button
                  type="button"
                  aria-pressed={category === ""}
                  onClick={() => {
                    setCategory("");
                    setDisplayLimit(20);
                  }}
                  className={chipClass(category === "")}
                >
                  All categories
                </button>
                {categoryOptions.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={category === c}
                    onClick={() => {
                      setCategory(c);
                      setDisplayLimit(20);
                    }}
                    className={chipClass(category === c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Expenses
            <Badge variant="secondary" className="tnum">{expenses.length}</Badge>
          </CardTitle>
          <CardDescription className="tnum">€{total.toFixed(2)} total</CardDescription>
          <CardAction>
            {searching && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                Updating
              </span>
            )}
          </CardAction>
        </CardHeader>
        {expenses.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={ReceiptText}
              title="No expenses match your filters"
              description="Try a different keyword or broaden your date range."
              compact
              action={
                hasActiveFilters ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                    <RotateCcw className="size-3.5" />
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </CardContent>
        ) : (
          <CardContent className="space-y-3">
            <ExpenseList expenses={displayed} onChanged={refresh} />
            {hasMore && (
              <div className="pt-1 text-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDisplayLimit((p) => p + 20)}
                  className="w-full sm:w-auto"
                >
                  Show more
                  <span className="text-xs font-normal text-muted-foreground">
                    ({expenses.length - displayLimit} left)
                  </span>
                </Button>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
