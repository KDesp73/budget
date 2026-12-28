"use client";

import { useState, useCallback, useRef, useTransition } from "react";
import { exportDateRangeCSV, getRecentExpenses, type Expense } from "@/app/actions/expenses";
import { getSettings, type Settings } from "@/app/actions/settings";
import { getPeriodDashboardData } from "@/app/actions/paydays";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Banknote,
  CalendarClock,
  Pencil,
} from "lucide-react";
import SpendingChart from "./spending-chart";
import CategoryPie from "./category-pie";
import CalendarGrid from "./calendar-grid";
import PreviousComparison from "./previous-comparison";
import TrendChart from "./trend-chart";
import RecentTransactions from "./recent-transactions";
import DayOfWeekChart from "./day-of-week-chart";
import StatCard from "@/components/stat-card";
import EmptyState from "@/components/empty-state";
import { PaydayModal, type PaydayModalState } from "../payday-components";
import type { PeriodDashboardData } from "@/lib/dashboard-period";
import { diffDaysISO } from "@/lib/budget";
import { formatLocalDate, todayInputDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function DashboardClient({
  initialBundle,
  initialSettings,
  initialMonthly,
  initialRecentExpenses,
  initialCategories,
}: {
  initialBundle: PeriodDashboardData;
  initialSettings: Settings;
  initialMonthly: Expense[];
  initialRecentExpenses: Expense[];
  initialCategories: string[];
}) {
  const router = useRouter();
  const [bundle, setBundle] = useState<PeriodDashboardData>(initialBundle);
  const [recentExpenses, setRecentExpenses] = useState(initialRecentExpenses);
  const [settings, setSettings] = useState(initialSettings);
  const [monthlyExpenses] = useState(initialMonthly);
  const [categories] = useState(initialCategories);
  const [isPending, startTransition] = useTransition();
  const [exporting, setExporting] = useState(false);
  const [modal, setModal] = useState<PaydayModalState>(null);
  const requestIdRef = useRef(0);

  const { periods, selectedKey, data, previousData, trendData } = bundle;

  const loadPeriod = useCallback((key: string | null) => {
    const reqId = ++requestIdRef.current;
    startTransition(async () => {
      try {
        const [nextBundle, recent, nextSettings] = await Promise.all([
          getPeriodDashboardData(key),
          getRecentExpenses(10),
          getSettings(),
        ]);
        if (reqId !== requestIdRef.current) return;
        setBundle(nextBundle);
        setRecentExpenses(recent);
        setSettings(nextSettings);
      } catch {
        // Keep showing the last loaded period if a refresh fails.
      }
    });
  }, []);

  const handlePaydayChanged = useCallback(
    (periodKey?: string) => {
      loadPeriod(periodKey ?? null);
      router.refresh();
    },
    [loadPeriod, router]
  );

  const foundIdx = periods.findIndex((p) => p.key === selectedKey);
  const currentIdx = foundIdx >= 0 ? foundIdx : periods.length - 1;
  const period = periods[currentIdx] ?? null;

  const goPrev = () => {
    if (currentIdx > 0) loadPeriod(periods[currentIdx - 1].key);
  };

  const goNext = () => {
    if (currentIdx >= 0 && currentIdx < periods.length - 1) {
      loadPeriod(periods[currentIdx + 1].key);
    }
  };

  const goCurrent = () => loadPeriod(null);

  const todayStr = todayInputDate();
  const startDate = period?.startDate ?? todayStr;
  const endDate = period?.endDate ?? todayStr;

  const daysElapsed = period ? Math.max(diffDaysISO(startDate, endDate) + 1, 1) : 1;
  const closedPeriodLengths = periods
    .filter((p) => p.days !== null && p.days > 0)
    .slice(-3)
    .map((p) => p.days as number);
  const estimatedOpenDays =
    closedPeriodLengths.length > 0
      ? Math.round(closedPeriodLengths.reduce((a, b) => a + b, 0) / closedPeriodLengths.length)
      : 30;
  const daysInPeriod = period?.days ?? Math.max(estimatedOpenDays, daysElapsed);
  const currentDayOffset = daysElapsed;
  const daysLeft = Math.max(daysInPeriod - currentDayOffset, 0);

  const periodSalary = period?.salary ?? settings.monthlySalary;
  const totalThisPeriod = data.reduce((sum, d) => sum + d.total, 0);
  const savingsTarget = (periodSalary * settings.savingsPercentage) / 100;
  const remaining = periodSalary - totalThisPeriod;

  const dailyAvg = totalThisPeriod / currentDayOffset;
  const projectedTotal = period && !period.isOpen ? totalThisPeriod : dailyAvg * daysInPeriod;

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

  const rawSpentPct = periodSalary > 0 ? (totalThisPeriod / periodSalary) * 100 : 0;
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

  const paydayModal = (
    <PaydayModal
      modal={modal}
      onClose={() => setModal(null)}
      onChanged={handlePaydayChanged}
    />
  );

  if (!period) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pt-10 text-center">
        <EmptyState
          icon={CalendarClock}
          title={settings.monthlySalary === 0 && monthlyExpenses.length === 0 ? "Welcome to Budget" : "No paydays logged yet"}
          description="Log your most recent payday to start your budget month. Each budget period runs from one payday until your next payday — never a fixed 30 days."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button onClick={() => setModal({ view: "log", initialDate: todayStr })}>
                <Banknote className="size-4" />
                I got paid today
              </Button>
              <Link href="/settings" className={buttonVariants({ variant: "outline" })}>
                <SettingsIcon className="size-4" />
                Go to Settings
              </Link>
            </div>
          }
        />
        {paydayModal}
      </div>
    );
  }

  const periodRangeText = period.isOpen
    ? `${formatLocalDate(period.startDate, { month: "short", day: "numeric", year: "numeric" })} – today`
    : `${formatLocalDate(period.startDate, { month: "short", day: "numeric", year: "numeric" })} – ${formatLocalDate(period.endDate, { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pt-4 sm:gap-6 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Dashboard</h1>
            {period.isCurrent && (
              <Badge variant="secondary" className="text-[11px]">
                Current period
              </Badge>
            )}
            {period.isOpen && (
              <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">
                Until next payday
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm tnum">
            {periodRangeText}
            {!period.isOpen && period.days !== null && ` · ${period.days} days`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-border bg-card p-1 shadow-2xs">
            <Button
              variant="ghost"
              size="icon"
              onClick={goPrev}
              disabled={currentIdx <= 0}
              aria-label="Previous period"
              title="Previous period"
              className="size-9 rounded-lg"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-[124px] px-1 text-center text-xs font-semibold sm:min-w-[136px] sm:text-sm">
              {period.shortLabel}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={goNext}
              disabled={currentIdx >= periods.length - 1}
              aria-label="Next period"
              title="Next period"
              className="size-9 rounded-lg"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          {!period.isCurrent && (
            <Button variant="secondary" onClick={goCurrent} className="h-11">
              Today
            </Button>
          )}
          <Button
            variant="outline"
            size="icon"
            onClick={() => setModal({ view: "edit", period })}
            aria-label="Edit this period's payday or salary"
            title="Edit this period's payday or salary"
            className="size-11"
          >
            <Pencil className="size-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={handleExport} disabled={exporting} aria-label="Export CSV" title="Export CSV" className="size-11">
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          </Button>
        </div>
      </div>

      {/* Payday actions */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
            <Banknote className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight">Payday to payday</p>
            <p className="text-xs text-muted-foreground">
              Budget months start on each payday and end the day before your next payday.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setModal({ view: "log", initialDate: todayStr })} className="flex-1 sm:flex-none">
            <Banknote className="size-4" />
            I got paid today
          </Button>
          <Button variant="outline" onClick={() => setModal({ view: "manage" })} className="flex-1 sm:flex-none">
            <CalendarClock className="size-4" />
            Paydays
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
            label="Period Salary"
            value={`€${periodSalary.toFixed(2)}`}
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
            <CardDescription>
              {period.isOpen
                ? `In progress · day ${daysElapsed} of this period (projected over ${daysInPeriod} days)`
                : `Payday period · ${daysInPeriod} days`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <BudgetStatusHealth
                projectedTotal={projectedTotal}
                budget={periodSalary}
                isOverCategoryBudget={isOverCategoryBudget}
              />
              <div className="space-y-2.5 rounded-2xl border border-border/60 bg-muted/20 p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Daily average</span>
                  <span className="font-semibold tnum">€{dailyAvg.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Projected total</span>
                  <span className={`font-semibold tnum ${projectedTotal > periodSalary ? "text-destructive" : ""}`}>
                    €{projectedTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">
                    {period.isOpen ? `Per day (est. ${daysLeft}d left)` : `Per day (${daysLeft}d left)`}
                  </span>
                  <span className={`font-semibold tnum ${remaining < 0 ? "text-destructive" : ""}`}>
                    €{daysLeft > 0 ? (remaining / daysLeft).toFixed(2) : remaining.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border/60 pt-2.5 text-sm">
                  <span className="text-muted-foreground">Days with expenses</span>
                  <span className="font-semibold tnum">
                    {data.filter((d) => d.total > 0).length} / {daysElapsed}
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
              key={period.key}
              data={data}
              startDate={startDate}
              endDate={endDate}
              onChanged={() => loadPeriod(period.key)}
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

      {paydayModal}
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
            ? "Add a salary for this period"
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
