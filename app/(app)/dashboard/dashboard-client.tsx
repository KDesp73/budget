"use client";

import { useState, useCallback, useRef, useTransition } from "react";
import { exportDateRangeCSV, getRecentExpenses, type Expense } from "@/app/actions/expenses";
import { getSettings, type Settings } from "@/app/actions/settings";
import {
  addPeriodSavings,
  clearPeriodSavings,
  deletePeriodSavings,
  getPeriodDashboardData,
} from "@/app/actions/paydays";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardAction,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Modal from "@/components/modal";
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
  Trash2,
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
import { useCategories } from "@/components/categories-provider";
import { cn } from "@/lib/utils";

export default function DashboardClient({
  initialBundle,
  initialSettings,
  initialMonthly,
  initialRecentExpenses,
}: {
  initialBundle: PeriodDashboardData;
  initialSettings: Settings;
  initialMonthly: Expense[];
  initialRecentExpenses: Expense[];
}) {
  const router = useRouter();
  const { resolve } = useCategories();
  const [bundle, setBundle] = useState<PeriodDashboardData>(initialBundle);
  const [recentExpenses, setRecentExpenses] = useState(initialRecentExpenses);
  const [settings, setSettings] = useState(initialSettings);
  const [monthlyExpenses] = useState(initialMonthly);
  const [isPending, startTransition] = useTransition();
  const [exporting, setExporting] = useState(false);
  const [modal, setModal] = useState<PaydayModalState>(null);
  const [savingsModalOpen, setSavingsModalOpen] = useState(false);
  const [savingsInput, setSavingsInput] = useState("");
  const [savingsError, setSavingsError] = useState<string | null>(null);
  const [savingsBusy, setSavingsBusy] = useState(false);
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
    .filter((p) => !p.isOpen && p.days !== null && p.days > 0)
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
  const savingsPutAside = period?.savingsPutAside ?? null;
  const savingsEntries = period?.savingsEntries ?? [];
  const isSavingsPutAside = savingsPutAside !== null;
  const spendableBudget = periodSalary - (savingsPutAside ?? 0);
  const remaining = spendableBudget - totalThisPeriod;

  const dailyAvg = totalThisPeriod / currentDayOffset;
  const projectedTotal = period && !period.isOpen ? totalThisPeriod : dailyAvg * daysInPeriod;

  // A category budget can be keyed by a customized category name or by a raw
  // expense name (legacy budgets like "Gas"); count either match without double-counting.
  const spentByLabel = new Map<string, number>();
  for (const d of data) {
    for (const e of d.expenses) {
      const resolved = resolve(e.name);
      const labels = new Set<string>([e.name.toLowerCase()]);
      if (resolved.matched) labels.add(resolved.label.toLowerCase());
      for (const label of labels) {
        spentByLabel.set(label, (spentByLabel.get(label) ?? 0) + e.amount);
      }
    }
  }
  const categoryBudgetTotals = Object.fromEntries(
    Object.keys(settings.categoryBudgets).map((cat) => [
      cat,
      spentByLabel.get(cat.toLowerCase()) ?? 0,
    ])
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

  const openSavingsModal = () => {
    if (!period) return;
    setSavingsInput(
      savingsEntries.length > 0
        ? ""
        : savingsTarget > 0
          ? savingsTarget.toFixed(2)
          : ""
    );
    setSavingsError(null);
    setSavingsModalOpen(true);
  };

  const refreshPeriodAfterSavings = (periodKey: string) => {
    loadPeriod(periodKey);
    router.refresh();
  };

  const addSavingsEntry = async (amount: number) => {
    if (!period || savingsBusy) return;
    setSavingsBusy(true);
    setSavingsError(null);
    try {
      const res = await addPeriodSavings(period.paydayId, amount);
      if (!res.ok) {
        setSavingsError(res.error ?? "Could not save the savings amount.");
        return;
      }
      toast.success(`€${amount.toFixed(2)} put aside and removed from budget`);
      setSavingsInput("");
      refreshPeriodAfterSavings(period.key);
    } catch {
      setSavingsError("Could not save. Please try again.");
    } finally {
      setSavingsBusy(false);
    }
  };

  const removeSavingsEntry = async (entryId: number) => {
    if (!period || savingsBusy) return;
    setSavingsBusy(true);
    setSavingsError(null);
    try {
      const res = await deletePeriodSavings(entryId);
      if (!res.ok) {
        setSavingsError(res.error ?? "Could not remove the savings entry.");
        return;
      }
      toast.success("Savings entry removed");
      refreshPeriodAfterSavings(period.key);
    } catch {
      setSavingsError("Could not remove. Please try again.");
    } finally {
      setSavingsBusy(false);
    }
  };

  const clearAllSavings = async () => {
    if (!period || savingsBusy) return;
    setSavingsBusy(true);
    setSavingsError(null);
    try {
      const res = await clearPeriodSavings(period.paydayId);
      if (!res.ok) {
        setSavingsError(res.error ?? "Could not clear the savings amounts.");
        return;
      }
      toast.success("Savings marked as not put aside");
      setSavingsModalOpen(false);
      refreshPeriodAfterSavings(period.key);
    } catch {
      setSavingsError("Could not clear. Please try again.");
    } finally {
      setSavingsBusy(false);
    }
  };

  const handleSavingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(savingsInput);
    if (!savingsInput.trim() || !Number.isFinite(val) || val <= 0) {
      setSavingsError("Enter an amount greater than 0.");
      return;
    }
    addSavingsEntry(val);
  };

  const savingsModal = (
    <Modal
      open={savingsModalOpen}
      onClose={() => {
        if (!savingsBusy) setSavingsModalOpen(false);
      }}
      title={isSavingsPutAside ? "Savings put aside" : "Put aside savings"}
      description={period ? `${period.label} · target ${settings.savingsPercentage}% = €${savingsTarget.toFixed(2)}` : undefined}
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          When savings are put aside, that amount is removed from this period&apos;s available budget (Remaining, per-day allowance, and Budget Status). Only this period is affected.
        </p>

        {isSavingsPutAside && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            <CircleCheck className="size-4 shrink-0" />
            <span>Total put aside: €{putAsideAmountLabel(savingsPutAside)} (deducted from budget)</span>
          </div>
        )}

        {savingsEntries.length > 0 && (
          <ul className="space-y-2">
            {savingsEntries.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/20 px-3 py-2"
              >
                <span className="text-sm font-semibold tnum">€{entry.amount.toFixed(2)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeSavingsEntry(entry.id)}
                  disabled={savingsBusy}
                  aria-label={`Remove savings entry of €${entry.amount.toFixed(2)}`}
                  title="Remove this entry"
                  className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        {savingsTarget > 0 && (
          <Button
            type="button"
            onClick={() => addSavingsEntry(savingsTarget)}
            disabled={savingsBusy}
            variant="outline"
            className="h-11 w-full"
          >
            {savingsBusy ? <Loader2 className="size-4 animate-spin" /> : <PiggyBank className="size-4" />}
            Add planned €{savingsTarget.toFixed(2)}
          </Button>
        )}

        <form onSubmit={handleSavingsSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="savings-put-aside-input" className="text-xs font-medium text-muted-foreground">
              {savingsEntries.length > 0
                ? "Add another savings amount (€)"
                : "Or specify the amount you put aside (€)"}
            </label>
            <Input
              id="savings-put-aside-input"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={savingsInput}
              onChange={(e) => {
                setSavingsInput(e.target.value);
                if (savingsError) setSavingsError(null);
              }}
              placeholder="0.00"
              aria-invalid={savingsError ? true : undefined}
              aria-describedby={savingsError ? "savings-put-aside-error" : undefined}
              className="h-11 text-base font-semibold tnum"
            />
          </div>

          {savingsError && (
            <p id="savings-put-aside-error" role="alert" className="text-xs font-medium text-destructive">
              {savingsError}
            </p>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSavingsModalOpen(false)}
                disabled={savingsBusy}
                className="h-10 flex-1"
              >
                Close
              </Button>
              <Button
                type="submit"
                disabled={savingsBusy || !savingsInput.trim() || !(Number(savingsInput) > 0)}
                className="h-10 flex-1"
              >
                {savingsBusy && <Loader2 className="size-4 animate-spin" />}
                Add savings amount
              </Button>
            </div>
            {isSavingsPutAside && (
              <Button
                type="button"
                variant="ghost"
                onClick={clearAllSavings}
                disabled={savingsBusy}
                className="h-10 w-full text-muted-foreground hover:text-destructive"
              >
                Not put aside — return to budget
              </Button>
            )}
          </div>
        </form>
      </div>
    </Modal>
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
            label={isSavingsPutAside ? "Savings put aside" : `Savings (${settings.savingsPercentage}%)`}
            value={`€${(isSavingsPutAside ? (savingsPutAside as number) : savingsTarget).toFixed(2)}`}
            icon={PiggyBank}
            tint={isSavingsPutAside ? "emerald" : "sky"}
            onClick={openSavingsModal}
            ariaLabel={
              isSavingsPutAside
                ? `Savings put aside: €${(savingsPutAside as number).toFixed(2)}. Add, edit or undo.`
                : `Put aside savings (planned €${savingsTarget.toFixed(2)})`
            }
          >
            {isSavingsPutAside ? (
              <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <CircleCheck className="size-3 shrink-0" />
                Deducted from budget
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">Tap to put aside</p>
            )}
          </StatCard>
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
          >
            {isSavingsPutAside && (
              <p className="text-[11px] text-muted-foreground tnum">
                After €{(savingsPutAside as number).toFixed(2)} savings
              </p>
            )}
          </StatCard>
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
                budget={spendableBudget}
                isOverCategoryBudget={isOverCategoryBudget}
                savingsDeducted={isSavingsPutAside}
              />
              <div className="space-y-2.5 rounded-2xl border border-border/60 bg-muted/20 p-4">
                {isSavingsPutAside && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Salary</span>
                      <span className="font-medium tnum">€{periodSalary.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Savings put aside</span>
                      <span className="font-medium tnum">−€{(savingsPutAside as number).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border/60 pt-2 text-sm">
                      <span className="font-medium">Available budget</span>
                      <span className="font-semibold tnum">€{spendableBudget.toFixed(2)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Daily average</span>
                  <span className="font-semibold tnum">€{dailyAvg.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Projected total</span>
                  <span className={`font-semibold tnum ${projectedTotal > spendableBudget ? "text-destructive" : ""}`}>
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
            <CategoryPie data={data} />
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
              <CardDescription>Progress toward category limits this period</CardDescription>
              <CardAction>
                <Link
                  href="/settings#category-budgets"
                  aria-label="Edit category budgets"
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-8 text-xs text-muted-foreground hover:text-foreground")}
                >
                  <Pencil className="size-3.5" />
                  Edit
                </Link>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(settings.categoryBudgets).map(([cat, budget]) => {
                const spent = categoryBudgetTotals[cat] ?? 0;
                const pct = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0;
                const raw = budget > 0 ? (spent / budget) * 100 : 0;
                const over = spent > budget;
                const meta = resolve(cat);
                const CatIcon = meta.Icon;
                return (
                  <div key={cat}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-medium">
                        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-lg", meta.tint)}>
                          <CatIcon className="size-3.5" />
                        </span>
                        <span className="truncate">{cat}</span>
                      </span>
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
      {savingsModal}
    </div>
  );
}

function putAsideAmountLabel(amount: number | null): string {
  return (amount ?? 0).toFixed(2);
}

function BudgetStatusHealth({
  projectedTotal,
  budget,
  isOverCategoryBudget,
  savingsDeducted = false,
}: {
  projectedTotal: number;
  budget: number;
  isOverCategoryBudget: boolean;
  savingsDeducted?: boolean;
}) {
  const ratio = budget > 0 ? projectedTotal / budget : Infinity;

  let status: { label: string; icon: typeof CircleCheck; color: string; bg: string };
  if (budget <= 0) {
    status = savingsDeducted
      ? { label: "Fully Allocated", icon: PiggyBank, color: "text-amber-700 dark:text-amber-300", bg: "bg-amber-500/12" }
      : { label: "Set Salary", icon: AlertTriangle, color: "text-amber-700 dark:text-amber-300", bg: "bg-amber-500/12" };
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
            ? savingsDeducted
              ? "Available budget is used up by savings"
              : "Add a salary for this period"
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
