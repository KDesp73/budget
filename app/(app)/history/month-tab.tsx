"use client";

import { useState, useEffect, useMemo } from "react";
import {
  getExpensesByMonth,
  getExpenseMonths,
} from "@/app/actions/expenses";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Loader2,
  Wallet,
  Euro,
  CalendarDays,
  TrendingUp,
  ReceiptText,
  Tags,
} from "lucide-react";
import ExpenseList from "./expense-list";
import EmptyState from "@/components/empty-state";
import StatCard from "@/components/stat-card";
import { tooltipContentStyle, tooltipItemStyle, tooltipLabelStyle, axisTickStyle } from "../dashboard/chart-tooltip";
import { useCategories } from "@/components/categories-provider";
import { cn } from "@/lib/utils";
import type { DailyTotal, Expense, MonthSummary } from "@/app/actions/expenses";

const EMPTY_DATA: DailyTotal[] = [];

export default function MonthTab() {
  const { resolve } = useCategories();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const currentKey = `${year}-${month}`;
  const [resultState, setResultState] = useState<{ key: string; data: DailyTotal[] } | null>(null);
  const [months, setMonths] = useState<MonthSummary[]>([]);

  const loaded = resultState !== null;
  const fetching = resultState?.key !== currentKey;
  const data = resultState?.data ?? EMPTY_DATA;

  useEffect(() => {
    getExpenseMonths().then(setMonths);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getExpensesByMonth(year, month).then((result) => {
      if (cancelled) return;
      setResultState({ key: `${year}-${month}`, data: result });
    });
    return () => {
      cancelled = true;
    };
  }, [year, month]);

  const refresh = async () => {
    const result = await getExpensesByMonth(year, month);
    setResultState({ key: currentKey, data: result });
  };

  const latest = months[0] ?? {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  };
  const canNext = year < latest.year || (year === latest.year && month < latest.month);

  const goPrev = () => {
    const ny = month === 1 ? year - 1 : year;
    const nm = month === 1 ? 12 : month - 1;
    setYear(ny);
    setMonth(nm);
  };

  const goNext = () => {
    if (!canNext) return;
    const ny = month === 12 ? year + 1 : year;
    const nm = month === 12 ? 1 : month + 1;
    setYear(ny);
    setMonth(nm);
  };

  const monthLabel = useMemo(
    () =>
      new Date(year, month - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    [year, month]
  );

  const expenses = useMemo<Expense[]>(
    () => data.flatMap((d) => d.expenses),
    [data]
  );

  const daysWithExpenses = useMemo(
    () => data.filter((d) => d.total > 0).length,
    [data]
  );
  const total = useMemo(() => data.reduce((s, d) => s + d.total, 0), [data]);
  const dailyAvg = daysWithExpenses > 0 ? total / daysWithExpenses : 0;
  const biggestDay = useMemo(
    () => Math.max(...data.map((d) => d.total), 0),
    [data]
  );

  const categories = useMemo(() => {
    const totals = new Map<string, number>();
    for (const d of data) {
      for (const e of d.expenses) {
        const { label } = resolve(e.name);
        totals.set(label, (totals.get(label) ?? 0) + e.amount);
      }
    }
    return Array.from(totals.entries())
      .filter(([, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [data, resolve]);
  const maxCategory = categories[0]?.[1] ?? 0;

  const chartData = useMemo(
    () =>
      data
        .filter((d) => d.total > 0)
        .map((d) => ({ day: d.day, amount: d.total })),
    [data]
  );

  if (!loaded) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <Skeleton className="size-11 rounded-xl" />
          <Skeleton className="h-6 w-36" />
          <Skeleton className="size-11 rounded-xl" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-3">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-7 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-28" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-48 w-full rounded-2xl" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-card px-2 py-1.5 shadow-card">
        <Button variant="ghost" size="icon" onClick={goPrev} aria-label="Previous month" title="Previous month" className="size-10">
          <ChevronLeft className="size-5" />
        </Button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-tight sm:text-base">{monthLabel}</span>
          {fetching && <Loader2 className="size-3.5 animate-spin text-primary" />}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={goNext}
          disabled={!canNext}
          aria-label="Next month"
          title="Next month"
          className="size-10"
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>

      <div className={cn("space-y-5 transition-opacity duration-150", fetching && "opacity-70")}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total" value={`€${total.toFixed(2)}`} icon={Wallet} tint="primary" />
          <StatCard label="Daily average" value={`€${dailyAvg.toFixed(2)}`} icon={Euro} tint="sky" />
          <StatCard label="Days with expenses" value={String(daysWithExpenses)} icon={CalendarDays} tint="amber" />
          <StatCard label="Biggest day" value={`€${biggestDay.toFixed(2)}`} icon={TrendingUp} tint="rose" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daily Spending</CardTitle>
            <CardDescription>Days with logged expenses in {monthLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No spending this month"
                description="Daily totals will appear once you log expenses for this month."
                compact
              />
            ) : (
              <div className="h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
                    <defs>
                      <linearGradient id="monthBarGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" />
                        <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.6} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--border)" strokeOpacity={0.8} />
                    <XAxis
                      dataKey="day"
                      tickLine={false}
                      axisLine={false}
                      tick={axisTickStyle}
                      tickMargin={8}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tickFormatter={(n) => `€${Number(n).toFixed(0)}`}
                      tickLine={false}
                      axisLine={false}
                      tick={axisTickStyle}
                      width={46}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.6, radius: 6 }}
                      contentStyle={tooltipContentStyle}
                      labelStyle={tooltipLabelStyle}
                      itemStyle={tooltipItemStyle}
                      formatter={(value) => [`€${Number(value).toFixed(2)}`, "Spent"]}
                      labelFormatter={(day) => `Day ${day}`}
                    />
                    <Bar
                      dataKey="amount"
                      fill="url(#monthBarGradient)"
                      radius={[6, 6, 2, 2]}
                      maxBarSize={22}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {categories.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tags className="size-4 text-primary" />
                By Category
              </CardTitle>
              <CardDescription>Top spending categories this month</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {categories.map(([name, amount]) => {
                const { Icon, tint } = resolve(name);
                return (
                  <div key={name}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-medium">
                        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-lg", tint)}>
                          <Icon className="size-3.5" />
                        </span>
                        <span className="truncate">{name}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        €{amount.toFixed(2)}
                        {total > 0 && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            {((amount / total) * 100).toFixed(0)}%
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${maxCategory > 0 ? (amount / maxCategory) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Expenses</CardTitle>
            <CardDescription>
              {expenses.length > 0
                ? `€${total.toFixed(2)} total · ${expenses.length} ${expenses.length === 1 ? "entry" : "entries"}`
                : monthLabel}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {expenses.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="No expenses this month"
                description="Switch months above or log a new expense."
                compact
              />
            ) : (
              <ExpenseList expenses={expenses} onChanged={refresh} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
