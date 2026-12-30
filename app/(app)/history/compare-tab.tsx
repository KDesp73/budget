"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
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
  Legend,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import EmptyState from "@/components/empty-state";
import { ArrowLeftRight, BarChart3, CalendarRange, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { tooltipContentStyle, tooltipItemStyle, tooltipLabelStyle, axisTickStyle } from "../dashboard/chart-tooltip";
import { useCategories } from "@/components/categories-provider";
import type { DailyTotal, MonthSummary } from "@/app/actions/expenses";

const COLOR_A = "var(--chart-3)";
const COLOR_B = "var(--chart-1)";

function summarize(d: DailyTotal[] | null) {
  if (!d) return null;
  const withSpend = d.filter((x) => x.total > 0);
  const total = d.reduce((s, x) => s + x.total, 0);
  return {
    total,
    days: withSpend.length,
    avg: withSpend.length > 0 ? total / withSpend.length : 0,
    biggest: Math.max(...d.map((x) => x.total), 0),
  };
}

function Delta({ a, b }: { a: number; b: number }) {
  if (a === 0) {
    if (b === 0) {
      return <span className="text-xs text-muted-foreground">—</span>;
    }
    return <span className="text-xs font-semibold text-destructive">New</span>;
  }
  const pct = ((b - a) / a) * 100;
  const up = b > a;
  const unchanged = b === a;
  return (
    <span
      className={`text-xs font-semibold tabular-nums ${
        unchanged
          ? "text-muted-foreground"
          : up
            ? "text-destructive"
            : "text-success"
      }`}
    >
      {up ? "+" : ""}
      {pct.toFixed(1)}%
    </span>
  );
}

export default function CompareTab() {
  const { resolve } = useCategories();
  const [months, setMonths] = useState<MonthSummary[]>([]);
  const [monthsLoaded, setMonthsLoaded] = useState(false);
  const [keyA, setKeyA] = useState("");
  const [keyB, setKeyB] = useState("");
  const [resA, setResA] = useState<{ key: string; data: DailyTotal[] } | null>(null);
  const [resB, setResB] = useState<{ key: string; data: DailyTotal[] } | null>(null);

  const dataA = keyA !== "" && resA?.key === keyA ? resA.data : null;
  const dataB = keyB !== "" && resB?.key === keyB ? resB.data : null;
  const loadingA = keyA !== "" && resA?.key !== keyA;
  const loadingB = keyB !== "" && resB?.key !== keyB;

  useEffect(() => {
    getExpenseMonths()
      .then((m) => {
        setMonths(m);
        if (m.length >= 2) {
          setKeyA(`${m[1].year}-${m[1].month}`);
          setKeyB(`${m[0].year}-${m[0].month}`);
        } else if (m.length === 1) {
          setKeyB(`${m[0].year}-${m[0].month}`);
        }
      })
      .catch(() => {})
      .finally(() => setMonthsLoaded(true));
  }, []);

  const monthA = months.find((m) => `${m.year}-${m.month}` === keyA) ?? null;
  const monthB = months.find((m) => `${m.year}-${m.month}` === keyB) ?? null;

  useEffect(() => {
    if (!keyA) return;
    let cancelled = false;
    const [y, m] = keyA.split("-").map(Number);
    getExpensesByMonth(y, m)
      .then((d) => {
        if (!cancelled) setResA({ key: keyA, data: d });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [keyA]);

  useEffect(() => {
    if (!keyB) return;
    let cancelled = false;
    const [y, m] = keyB.split("-").map(Number);
    getExpensesByMonth(y, m)
      .then((d) => {
        if (!cancelled) setResB({ key: keyB, data: d });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [keyB]);

  const sumA = useMemo(() => summarize(dataA), [dataA]);
  const sumB = useMemo(() => summarize(dataB), [dataB]);

  const categoryData = useMemo(() => {
    if (!dataA || !dataB) return [];
    const totalsA = new Map<string, number>();
    const totalsB = new Map<string, number>();
    for (const d of dataA) {
      for (const e of d.expenses) {
        const { label } = resolve(e.name);
        totalsA.set(label, (totalsA.get(label) ?? 0) + e.amount);
      }
    }
    for (const d of dataB) {
      for (const e of d.expenses) {
        const { label } = resolve(e.name);
        totalsB.set(label, (totalsB.get(label) ?? 0) + e.amount);
      }
    }
    const keys = new Set([...totalsA.keys(), ...totalsB.keys()]);
    return Array.from(keys)
      .map((name) => ({
        name,
        a: totalsA.get(name) ?? 0,
        b: totalsB.get(name) ?? 0,
      }))
      .sort((x, y) => y.b + y.a - (x.b + x.a));
  }, [dataA, dataB, resolve]);

  if (!monthsLoaded) {
    return (
      <div className="space-y-5">
        <Card>
          <CardContent className="space-y-4 pt-5">
            <div className="flex justify-between">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-24 rounded-xl" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </div>
          </CardContent>
        </Card>
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    );
  }

  if (months.length === 0) {
    return (
      <EmptyState
        icon={CalendarRange}
        title="No expenses to compare yet"
        description="Once you log daily expenses across two or more months, you can compare them here."
        action={
          <Link href="/" className={cn(buttonVariants({ size: "default" }))}>
            <Plus className="size-4" />
            Log an expense
          </Link>
        }
      />
    );
  }

  const selectClass =
    "h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-medium text-foreground shadow-2xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15";

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-4 pt-5 sm:pt-6">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-muted-foreground sm:text-sm">
                {monthB?.label ?? "B"} vs {monthA?.label ?? "A"}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setKeyA(keyB);
                setKeyB(keyA);
              }}
              disabled={!keyA || !keyB}
              aria-label="Swap months A and B"
              className="shrink-0"
            >
              <ArrowLeftRight className="size-3.5" />
              Swap
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="compare-month-a" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: COLOR_A }} />
                Month A (baseline)
              </label>
              <select
                id="compare-month-a"
                value={keyA}
                onChange={(e) => setKeyA(e.target.value)}
                className={selectClass}
              >
                {keyA === "" && <option value="">Select month</option>}
                {months.map((m) => (
                  <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="compare-month-b" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: COLOR_B }} />
                Month B (to compare)
              </label>
              <select
                id="compare-month-b"
                value={keyB}
                onChange={(e) => setKeyB(e.target.value)}
                className={selectClass}
              >
                {keyB === "" && <option value="">Select month</option>}
                {months.map((m) => (
                  <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {months.length < 2 || !keyA || !keyB ? (
        <EmptyState
          icon={CalendarRange}
          title="Need at least two months"
          description="Add expenses in at least two months to compare them."
          compact
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Month overview</CardTitle>
              <CardDescription className="flex items-center gap-2">
                <span>{monthB?.label} vs {monthA?.label}</span>
                {(loadingA || loadingB) && <Loader2 className="size-3.5 animate-spin text-primary" />}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sumA && sumB ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                  <MetricRow
                    label="Total spent"
                    a={sumA.total}
                    b={sumB.total}
                    daysDiff={null}
                  />
                  <MetricRow
                    label="Daily average"
                    a={sumA.avg}
                    b={sumB.avg}
                    daysDiff={null}
                  />
                  <MetricRow
                    label="Biggest day"
                    a={sumA.biggest}
                    b={sumB.biggest}
                    daysDiff={null}
                  />
                  <MetricRow
                    label="Days with expenses"
                    a={sumA.days}
                    b={sumB.days}
                    daysDiff={sumB.days - sumA.days}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-24 rounded-2xl" />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {categoryData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>By category</CardTitle>
                <CardDescription>Comparing spending per category</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryData} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
                      <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--border)" strokeOpacity={0.8} />
                      <XAxis
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        tick={axisTickStyle}
                        interval="preserveStartEnd"
                        tickMargin={8}
                        tickFormatter={(name: string) =>
                          name.length > 8 ? name.slice(0, 7) + "…" : name
                        }
                      />
                      <YAxis
                        tickFormatter={(n) => `€${Number(n).toFixed(0)}`}
                        tickLine={false}
                        axisLine={false}
                        tick={axisTickStyle}
                        width={46}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--muted)", opacity: 0.5, radius: 6 }}
                        contentStyle={tooltipContentStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                        formatter={(value, name) => [
                          `€${Number(value).toFixed(2)}`,
                          String(name),
                        ]}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 12, color: "var(--muted-foreground)", paddingTop: 8 }}
                        formatter={(value) => (
                          <span style={{ color: "var(--muted-foreground)" }}>{value}</span>
                        )}
                      />
                      <Bar dataKey="a" name={monthA?.label ?? "A"} fill={COLOR_A} radius={[4, 4, 0, 0]} maxBarSize={22} />
                      <Bar dataKey="b" name={monthB?.label ?? "B"} fill={COLOR_B} radius={[4, 4, 0, 0]} maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {categoryData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Category changes</CardTitle>
                <CardDescription>
                  {monthB?.label} vs {monthA?.label}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {categoryData.map((c) => {
                  const meta = resolve(c.name);
                  const CatIcon = meta.Icon;
                  return (
                  <div key={c.name} className="rounded-2xl border border-border/60 bg-muted/15 p-3">
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-semibold">
                        <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", meta.tint)}>
                          <CatIcon className="size-3.5" />
                        </span>
                        <span className="truncate">{c.name}</span>
                      </span>
                      <Delta a={c.a} b={c.b} />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-20 shrink-0 text-xs text-muted-foreground tabular-nums">
                          A €{c.a.toFixed(0)}
                        </span>
                        <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${catBarPct(c.a, categoryData)}%`, backgroundColor: COLOR_A }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-20 shrink-0 text-xs font-semibold text-foreground tabular-nums">
                          B €{c.b.toFixed(0)}
                        </span>
                        <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${catBarPct(c.b, categoryData)}%`, backgroundColor: COLOR_B }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {dataA && dataB && categoryData.length === 0 && (
            <Card>
              <CardContent className="pt-5">
                <EmptyState
                  icon={BarChart3}
                  title="No category data"
                  description="Neither month has category expenses recorded."
                  compact
                />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function MetricRow({
  label,
  a,
  b,
  daysDiff,
}: {
  label: string;
  a: number;
  b: number;
  daysDiff: number | null;
}) {
  const fmt = (n: number) => (daysDiff !== null ? String(n) : `€${n.toFixed(2)}`);
  return (
    <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</span>
        {daysDiff !== null ? (
          <span
            className={`text-xs font-semibold tabular-nums ${
              daysDiff > 0 ? "text-destructive" : daysDiff < 0 ? "text-success" : "text-muted-foreground"
            }`}
          >
            {daysDiff > 0 ? `+${daysDiff}` : daysDiff}
          </span>
        ) : (
          <Delta a={a} b={b} />
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs tabular-nums sm:text-sm">
        <div className="truncate rounded-lg bg-muted/60 px-2.5 py-1.5 text-muted-foreground" title={`A ${fmt(a)}`}>
          A {fmt(a)}
        </div>
        <div className="truncate rounded-lg bg-accent/70 px-2.5 py-1.5 font-semibold text-foreground" title={`B ${fmt(b)}`}>
          B {fmt(b)}
        </div>
      </div>
    </div>
  );
}

function catBarPct(value: number, data: { a: number; b: number }[]) {
  const max = Math.max(...data.flatMap((x) => [x.a, x.b]), 1);
  return Math.round((value / max) * 100);
}
