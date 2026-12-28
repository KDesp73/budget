"use client";

import { useState, useCallback, useMemo, useTransition } from "react";
import { getExpensesByDateRange, getPreviousPeriodData, getMultiPeriodTotals, getRecentExpenses, exportDateRangeCSV } from "@/app/actions/expenses";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Download,
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  TriangleAlert,
  AlertTriangle,
  TrendingDown,
  Wallet,
  PiggyBank,
  ReceiptText,
  Euro,
  Loader2,
} from "lucide-react";
import SpendingChart from "./spending-chart";
import CategoryPie from "./category-pie";
import CalendarGrid from "./calendar-grid";
import PreviousComparison from "./previous-comparison";
import TrendChart from "./trend-chart";
import RecentTransactions from "./recent-transactions";
import DayOfWeekChart from "./day-of-week-chart";
import StatCard from "@/components/stat-card";
import type { DailyTotal, Expense, PeriodSummary } from "@/app/actions/expenses";
import type { Settings } from "@/app/actions/settings";
import { getBudgetDateRange, getPeriodLabel, getDaysInBudgetPeriod } from "@/lib/budget";
import { formatLocalDate, parseLocalDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function DashboardClient({
  initialYear,
  initialMonth,
  initialData,
  initialSettings,
  initialMonthly,
  initialPreviousData,
  initialTrendData,
  initialRecentExpenses,
  initialCategories,
}: {
  initialYear: number;
  initialMonth: number;
  initialData: DailyTotal[];
  initialSettings: Settings;
  initialMonthly: Expense[];
  initialPreviousData: DailyTotal[];
  initialTrendData: PeriodSummary[];
  initialRecentExpenses: Expense[];
  initialCategories: string[];
}) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [data, setData] = useState(initialData);
  const [previousData, setPreviousData] = useState(initialPreviousData);
  const [trendData, setTrendData] = useState(initialTrendData);
  const [recentExpenses, setRecentExpenses] = useState(initialRecentExpenses);
  const [settings] = useState(initialSettings);
  const [monthlyExpenses] = useState(initialMonthly);
  const [categories] = useState(initialCategories);
  const [isPending, startTransition] = useTransition();
  const [exporting, setExporting] = useState(false);
  const paydayDay = settings.paydayDay || 1;

  const fetchPeriod = useCallback(async (y: number, m: number) => {
    const { startDate: s, endDate: e } = getBudgetDateRange(paydayDay, y, m);
    const [result, prevData, trend, recent] = await Promise.all([
      getExpensesByDateRange(s, e),
      getPreviousPeriodData(paydayDay, y, m),
      getMultiPeriodTotals(paydayDay, y, m, 6),
      getRecentExpenses(10),
    ]);
    setData(result);
    setPreviousData(prevData);
    setTrendData(trend);
    setRecentExpenses(recent);
  }, [paydayDay]);

  const goPrev = () => {
    const newMonth = month === 1 ? 12 : month - 1;
    const newYear = month === 1 ? year - 1 : year;
    setMonth(newMonth);
    setYear(newYear);
    startTransition(async () => {
      await fetchPeriod(newYear, newMonth);
    });
  };

  const goNext = () => {
    const newMonth = month === 12 ? 1 : month + 1;
    const newYear = month === 12 ? year + 1 : year;
    setMonth(newMonth);
    setYear(newYear);
    startTransition(async () => {
      await fetchPeriod(newYear, newMonth);
    });
  };

  const { startDate, endDate } = useMemo(() => getBudgetDateRange(paydayDay, year, month), [paydayDay, year, month]);
  const periodLabel = useMemo(() => getPeriodLabel(paydayDay, year, month), [paydayDay, year, month]);
  const daysInPeriod = useMemo(() => getDaysInBudgetPeriod(paydayDay, year, month), [paydayDay, year, month]);

  const totalThisPeriod = data.reduce((sum, d) => sum + d.total, 0);
  const savingsTarget = (settings.monthlySalary * settings.savingsPercentage) / 100;
  const remaining = settings.monthlySalary - totalThisPeriod;

  const today = new Date();
  const periodStart = parseLocalDate(startDate);
  const periodEnd = parseLocalDate(endDate);
  periodEnd.setHours(23, 59, 59, 999);
  const isCurrentPeriod = today >= periodStart && today <= periodEnd;
  const currentDayOffset = isCurrentPeriod
    ? Math.round((today.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)) + 1
    : daysInPeriod;
  const daysLeft = Math.max(daysInPeriod - currentDayOffset, 0);

  const dailyAvg = currentDayOffset > 0 ? totalThisPeriod / currentDayOffset : 0;
  const projectedTotal = dailyAvg * daysInPeriod;

  const categoryBudgetTotals = Object.fromEntries(
    Object.keys(settings.categoryBudgets).map((cat) => {
      const spent = data.reduce(
        (s, d) => s + d.expenses.filter((e) => e.name === cat).reduce((a, e) => a + e.amount, 0),
        0
      );
      return [cat, spent];
    })
  );

  const isOverCategoryBudget = Object.entries(settings.categoryBudgets).some(
    ([cat, budget]) => (categoryBudgetTotals[cat] ?? 0) > budget
  );

  const rawSpentPct = settings.monthlySalary > 0 ? (totalThisPeriod / settings.monthlySalary) * 100 : 0;
  const spentPct = Math.min(rawSpentPct, 100);

  const handleExport = async () => {
    setExporting(true);
    try {
      const csv = await exportDateRangeCSV(startDate, endDate);
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `budget-${startDate}-${endDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  if (settings.monthlySalary === 0 && monthlyExpenses.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 p-6 pt-20 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
          <SettingsIcon className="size-7" />
        </div>
        <h2 className="text-xl font-bold tracking-tight">Welcome to Budget</h2>
        <p className="text-sm text-muted-foreground">
          Start by configuring your monthly salary and adding your fixed expenses in Settings.
        </p>
        <Link href="/settings" className={cn(buttonVariants({ size: "lg" }), "mt-2")}>
          Go to Settings
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pt-4 sm:gap-6 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Dashboard</h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm tnum">
            {formatLocalDate(startDate, { month: "short", day: "numeric" })} – {formatLocalDate(endDate, { month: "short", day: "numeric", year: "numeric" })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-border bg-card p-1 shadow-2xs">
            <Button variant="ghost" size="icon" onClick={goPrev} aria-label="Previous period" title="Previous period" className="size-9 rounded-lg">
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-[112px] px-1 text-center text-xs font-semibold sm:min-w-[132px] sm:text-sm">
              {periodLabel}
            </span>
            <Button variant="ghost" size="icon" onClick={goNext} aria-label="Next period" title="Next period" className="size-9 rounded-lg">
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <Button variant="outline" size="icon" onClick={handleExport} disabled={exporting} aria-label="Export CSV" title="Export CSV" className="size-11">
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          </Button>
        </div>
      </div>

      <div className={cn("flex flex-col gap-5 transition-opacity duration-200 sm:gap-6", isPending && "opacity-60")}>
        {isPending && (
          <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2 text-xs font-medium text-muted-foreground shadow-2xs">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            Updating period data...
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Monthly Salary"
            value={`€${settings.monthlySalary.toFixed(2)}`}
            icon={Wallet}
            tint="primary"
          />
          <StatCard
            label={`Savings (${settings.savingsPercentage}%)`}
            value={`€${savingsTarget.toFixed(2)}`}
            icon={PiggyBank}
            tint="sky"
          />
          <StatCard
            label="Spent"
            value={`€${totalThisPeriod.toFixed(2)}`}
            icon={ReceiptText}
            tint="amber"
          >
            <div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${rawSpentPct > 100 ? "bg-destructive" : rawSpentPct > 80 ? "bg-amber-500" : "bg-primary"}`}
                  style={{ width: `${spentPct}%` }}
                />
              </div>
              <p className={`mt-1.5 text-[11px] tnum ${rawSpentPct > 100 ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                {rawSpentPct.toFixed(0)}% of salary
              </p>
            </div>
          </StatCard>
          <StatCard
            label="Remaining"
            value={`€${remaining.toFixed(2)}`}
            icon={Euro}
            tint={remaining < 0 ? "rose" : "emerald"}
            valueClassName={remaining < 0 ? "text-destructive" : undefined}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Budget Status</CardTitle>
            <CardDescription>Health check and pace for this budget period</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <BudgetStatusHealth
                projectedTotal={projectedTotal}
                budget={settings.monthlySalary}
                isOverCategoryBudget={isOverCategoryBudget}
              />
              <div className="space-y-2.5 rounded-2xl border border-border/60 bg-muted/20 p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Daily average</span>
                  <span className="font-semibold tnum">€{dailyAvg.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Projected total</span>
                  <span className={`font-semibold tnum ${projectedTotal > settings.monthlySalary ? "text-destructive" : ""}`}>
                    €{projectedTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Per day ({daysLeft}d left)</span>
                  <span className={`font-semibold tnum ${remaining < 0 ? "text-destructive" : ""}`}>
                    €{daysLeft > 0 ? (remaining / daysLeft).toFixed(2) : remaining.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border/60 pt-2.5 text-sm">
                  <span className="text-muted-foreground">Days with expenses</span>
                  <span className="font-semibold tnum">
                    {data.filter((d) => d.total > 0).length} / {daysInPeriod}
                  </span>
                </div>
              </div>
              <PreviousComparison
                currentData={data}
                previousData={previousData}
              />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SpendingChart data={data} dailyGoal={settings.dailyGoal} />
          </div>
          <div>
            <CategoryPie data={data} categories={categories} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <CalendarGrid
              data={data}
              startDate={startDate}
              endDate={endDate}
              onChanged={() => {
                startTransition(async () => {
                  await fetchPeriod(year, month);
                });
              }}
            />
          </div>
          <div className="lg:col-span-5">
            <RecentTransactions expenses={recentExpenses} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <TrendChart data={trendData} />
          </div>
          <div className="lg:col-span-5">
            <DayOfWeekChart data={data} />
          </div>
        </div>

        {Object.keys(settings.categoryBudgets).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Category Budgets</CardTitle>
              <CardDescription>Progress toward monthly category limits</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(settings.categoryBudgets).map(([cat, budget]) => {
                const spent = categoryBudgetTotals[cat] ?? 0;
                const pct = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;
                const raw = budget > 0 ? (spent / budget) * 100 : 0;
                const over = spent > budget;
                return (
                  <div key={cat}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{cat}</span>
                      <span className={over ? "shrink-0 font-semibold text-destructive tnum" : "shrink-0 text-muted-foreground tnum"}>
                        €{spent.toFixed(2)} <span className="text-xs font-normal">/ €{budget.toFixed(0)}</span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all ${over ? "bg-destructive" : raw > 80 ? "bg-amber-500" : "bg-primary"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function BudgetStatusHealth({
  projectedTotal,
  budget,
  isOverCategoryBudget,
}: {
  projectedTotal: number;
  budget: number;
  isOverCategoryBudget: boolean;
}) {
  const ratio = budget > 0 ? projectedTotal / budget : Infinity;

  let status: { label: string; icon: typeof CircleCheck; color: string; bg: string };
  if (budget <= 0) {
    status = { label: "Set Salary", icon: AlertTriangle, color: "text-amber-700 dark:text-amber-300", bg: "bg-amber-500/12" };
  } else if (ratio > 1) {
    status = { label: "Budget Issue", icon: TrendingDown, color: "text-destructive", bg: "bg-destructive/10" };
  } else if (ratio > 0.85 || isOverCategoryBudget) {
    status = { label: "Caution", icon: TriangleAlert, color: "text-amber-700 dark:text-amber-300", bg: "bg-amber-500/12" };
  } else {
    status = { label: "On Track", icon: CircleCheck, color: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-500/12" };
  }

  const Icon = status.icon;

  return (
    <div className={`flex items-center gap-3.5 rounded-2xl border border-border/40 p-4 ${status.bg}`}>
      <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-card/80 shadow-2xs">
        <Icon className={`size-6 ${status.color}`} />
      </div>
      <div className="min-w-0">
        <p className={`text-lg font-bold tracking-tight ${status.color}`}>{status.label}</p>
        <p className="text-xs leading-snug text-muted-foreground">
          {budget <= 0
            ? "Add your salary in Settings"
            : ratio === Infinity
              ? "No budget configured"
              : ratio > 1
                ? `Projected €${(projectedTotal - budget).toFixed(0)} over budget`
                : `€${Math.max(budget - projectedTotal, 0).toFixed(0)} projected left`}
        </p>
      </div>
    </div>
  );
}
