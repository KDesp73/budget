"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  Check,
  Loader2,
  Pencil,
  Plus,
  X,
  Banknote,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useConfirm } from "@/components/confirm-dialog";
import EmptyState from "@/components/empty-state";
import Modal from "@/components/modal";
import {
  addPayday,
  deletePayday,
  getPaydayTimeline,
  updatePayday,
} from "@/app/actions/paydays";
import {
  addDaysISO,
  buildBudgetPeriods,
  isValidISODate,
  type BudgetPeriod,
  type Payday,
} from "@/lib/budget";
import { formatLocalDate, todayInputDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type PaydayTimeline = {
  periods: BudgetPeriod[];
  defaultSalary: number;
  todayStr: string;
};

export type PaydayModalView = "log" | "manage" | "edit";

export type PaydayModalState = {
  view: PaydayModalView;
  initialDate?: string;
  period?: BudgetPeriod | null;
} | null;

function fmtShort(iso: string): string {
  return formatLocalDate(iso, { month: "short", day: "numeric" });
}

function fmtLong(iso: string): string {
  return formatLocalDate(iso, { month: "short", day: "numeric", year: "numeric" });
}

function nextOpenEndLabel(p: BudgetPeriod): string {
  return p.nextPayday ? fmtShort(addDaysISO(p.nextPayday, -1)) : "your next payday (open-ended)";
}

export function LogPaydayForm({
  defaultSalary,
  periods,
  todayStr,
  initialDate,
  onDone,
  onCancel,
}: {
  defaultSalary: number;
  periods: BudgetPeriod[];
  todayStr: string;
  initialDate?: string;
  onDone: (periodKey?: string) => void;
  onCancel: () => void;
}) {
  const fallbackSalary = defaultSalary > 0 ? defaultSalary : (periods[periods.length - 1]?.salary ?? 0);
  const [date, setDate] = useState(initialDate ?? todayStr);
  const [salary, setSalary] = useState(fallbackSalary > 0 ? String(fallbackSalary) : "");
  const [updateDefault, setUpdateDefault] = useState(fallbackSalary === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cbId = useId();

  const isDuplicate = periods.some((p) => p.startDate === date);
  const salaryNum = Number(salary);
  const salaryValid = salary !== "" && Number.isFinite(salaryNum) && salaryNum >= 0;
  const canSubmit = isValidISODate(date) && !isDuplicate && salaryValid && !busy;

  const simulatedPaydays: Payday[] = [
    ...periods.map((p) => ({
      id: p.paydayId,
      date: p.startDate,
      salary: p.hasCustomSalary ? p.salary : null,
    })),
    ...(isValidISODate(date) && !isDuplicate
      ? [{ id: -1, date, salary: salaryValid ? salaryNum : null }]
      : []),
  ];
  const simulated = isValidISODate(date)
    ? buildBudgetPeriods(simulatedPaydays, defaultSalary, todayStr)
    : [];
  const newPeriod = simulated.find((p) => p.paydayId === -1) ?? null;
  const prevPeriod = newPeriod
    ? simulated[simulated.findIndex((p) => p.key === newPeriod.key) - 1] ?? null
    : null;
  const isToday = date === todayStr;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const res = await addPayday(date, salaryNum, updateDefault);
      if (!res.ok) {
        setError(res.error ?? "Could not log payday.");
        return;
      }
      toast.success(isToday ? "Payday logged — new budget month started today" : "Payday logged");
      onDone(res.periodKey);
    } catch {
      setError("Something went wrong logging the payday. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="log-payday-date" className="text-xs font-medium text-muted-foreground">
          Payday date
        </label>
        <Input
          id="log-payday-date"
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setError(null);
          }}
          required
          className="h-11"
        />
        <p className="text-[11px] text-muted-foreground">
          Got paid today? Leave today&apos;s date. Forgot earlier? Pick the day you were paid.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="log-payday-salary" className="text-xs font-medium text-muted-foreground">
          Salary for this budget period (€)
        </label>
        <Input
          id="log-payday-salary"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          value={salary}
          onChange={(e) => setSalary(e.target.value)}
          placeholder="0.00"
          required
          className="h-11 tnum"
        />
      </div>

      {salaryValid && salaryNum > 0 && (
        <label
          htmlFor={cbId}
          className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-muted/20 p-3 text-xs"
        >
          <input
            id={cbId}
            type="checkbox"
            checked={updateDefault}
            onChange={(e) => setUpdateDefault(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
          />
          <span className="text-muted-foreground">
            <span className="font-medium text-foreground">Also use as my default salary</span> — updates Settings and applies to current &amp; future periods (past periods keep their salary).
          </span>
        </label>
      )}

      {isDuplicate ? (
        <div
          className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-xs font-medium text-destructive"
          role="alert"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            A payday is already logged on {fmtLong(date)}. You can change its date or salary in the Paydays tab.
          </span>
        </div>
      ) : (
        newPeriod && (
          <div className="space-y-1.5 rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">New period:</span> starts {fmtLong(newPeriod.startDate)} and runs until {nextOpenEndLabel(newPeriod)}.
            </p>
            {prevPeriod && (
              <p>
                <span className="font-medium text-foreground">Previous period ({fmtShort(prevPeriod.startDate)}):</span> now ends {fmtShort(addDaysISO(date, -1))}.
              </p>
            )}
          </div>
        )
      )}

      {error && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy} className="w-full sm:w-auto">
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit} className="w-full sm:w-auto">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Banknote className="size-4" />}
          {isToday ? "I got paid today" : "Log payday on this date"}
        </Button>
      </div>
    </form>
  );
}

export function EditPeriodForm({
  period,
  defaultSalary,
  allPeriods,
  todayStr,
  onDone,
  onCancel,
}: {
  period: BudgetPeriod;
  defaultSalary: number;
  allPeriods: BudgetPeriod[];
  todayStr: string;
  onDone: (periodKey?: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(period.startDate);
  const [salary, setSalary] = useState(String(period.salary));
  const [useDefault, setUseDefault] = useState(!period.hasCustomSalary && defaultSalary > 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dateTakenByOther = allPeriods.some(
    (p) => p.paydayId !== period.paydayId && p.startDate === date
  );
  const salaryNum = Number(salary);
  const salaryValid = salary !== "" && Number.isFinite(salaryNum) && salaryNum > 0;
  const canSubmit = isValidISODate(date) && !dateTakenByOther && salaryValid && !busy;

  const simulatedPaydays: Payday[] = allPeriods.map((p) => ({
    id: p.paydayId,
    date: p.paydayId === period.paydayId ? date : p.startDate,
    salary:
      p.paydayId === period.paydayId
        ? useDefault
          ? null
          : salaryValid
            ? salaryNum
            : null
        : p.hasCustomSalary
          ? p.salary
          : null,
  }));
  const simulated = isValidISODate(date)
    ? buildBudgetPeriods(simulatedPaydays, defaultSalary, todayStr)
    : [];
  const updatedPeriod = simulated.find((p) => p.paydayId === period.paydayId) ?? null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const res = await updatePayday(period.paydayId, {
        date,
        salary: useDefault ? null : salaryNum,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not update period.");
        return;
      }
      toast.success("Budget period updated");
      onDone(res.periodKey);
    } catch {
      setError("Something went wrong updating this period. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="edit-period-payday-date" className="text-xs font-medium text-muted-foreground">
          Payday date (period start)
        </label>
        <Input
          id="edit-period-payday-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
          className="h-11"
        />
        <p className="text-[11px] text-muted-foreground">
          Moving this date adjusts the boundary with the neighboring budget periods only — expenses are never deleted.
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="edit-period-salary" className="text-xs font-medium text-muted-foreground">
            Salary for this period (€)
          </label>
          {defaultSalary > 0 && !useDefault && (
            <button
              type="button"
              onClick={() => {
                setUseDefault(true);
                setSalary(String(defaultSalary));
              }}
              className="-mr-1.5 inline-flex min-h-8 items-center rounded-lg px-1.5 text-xs font-medium text-primary hover:bg-primary/5 hover:underline"
            >
              Use default (€{defaultSalary.toFixed(2)})
            </button>
          )}
        </div>
        <Input
          id="edit-period-salary"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          value={salary}
          onChange={(e) => {
            setUseDefault(false);
            setSalary(e.target.value);
          }}
          required
          className="h-11 tnum"
        />
        <p className="text-[11px] text-muted-foreground">
          {useDefault
            ? "Following your default salary. Editing the amount below gives this period its own salary."
            : "Only this period's salary changes — all other periods keep theirs."}
        </p>
      </div>

      {dateTakenByOther ? (
        <div className="rounded-xl bg-destructive/10 p-3 text-xs font-medium text-destructive" role="alert">
          Another payday is already logged on {fmtLong(date)}.
        </div>
      ) : (
        updatedPeriod && (
          <div className="rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">New range:</span>{" "}
            {fmtShort(updatedPeriod.startDate)} → {nextOpenEndLabel(updatedPeriod)}
            {updatedPeriod.days !== null && ` · ${updatedPeriod.days} days`}
          </div>
        )
      )}

      {error && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy} className="w-full sm:w-auto">
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit} className="w-full sm:w-auto">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          Save period
        </Button>
      </div>
    </form>
  );
}

export function PaydayList({ onChanged }: { onChanged?: () => void }) {
  const { confirm } = useConfirm();
  const [timeline, setTimeline] = useState<PaydayTimeline | null>(null);
  const [adding, setAdding] = useState(false);
  const [newDate, setNewDate] = useState(todayInputDate());
  const [newSalary, setNewSalary] = useState("");
  const [newSalaryTouched, setNewSalaryTouched] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editSalary, setEditSalary] = useState("");
  const [rowBusy, setRowBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPaydayTimeline()
      .then((data) => {
        if (!cancelled) setTimeline(data);
      })
      .catch(() => {
        if (!cancelled) {
          setTimeline({ periods: [], defaultSalary: 0, todayStr: todayInputDate() });
          setError("Could not load paydays.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = useCallback(async () => {
    const data = await getPaydayTimeline();
    setTimeline(data);
    if (!newSalaryTouched) {
      setNewSalary(data.defaultSalary > 0 ? String(data.defaultSalary) : "");
    }
  }, [newSalaryTouched]);

  const effectiveNewSalary = newSalaryTouched
    ? newSalary
    : newSalary || (timeline && timeline.defaultSalary > 0 ? String(timeline.defaultSalary) : "");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (adding) return;
    setAdding(true);
    setError(null);
    try {
      const res = await addPayday(newDate, Number(effectiveNewSalary));
      if (!res.ok) {
        setError(res.error ?? "Could not add payday.");
        return;
      }
      toast.success("Payday added");
      setEditingId(null);
      await reload();
      onChanged?.();
    } catch {
      setError("Could not add payday. Please try again.");
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit(id: number) {
    if (rowBusy) return;
    setRowBusy(true);
    setError(null);
    try {
      const res = await updatePayday(id, {
        date: editDate,
        salary: Number(editSalary),
      });
      if (!res.ok) {
        toast.error(res.error ?? "Could not update payday.");
        return;
      }
      setEditingId(null);
      toast.success("Payday updated");
      await reload();
      onChanged?.();
    } catch {
      toast.error("Could not update payday.");
    } finally {
      setRowBusy(false);
    }
  }

  async function handleDelete(p: BudgetPeriod) {
    if (rowBusy) return;
    const ok = await confirm({
      title: "Delete payday",
      message: `Remove the payday on ${fmtLong(p.startDate)}? Its period will merge into the neighboring payday's period. Your logged expenses are not deleted.`,
      confirmLabel: "Delete payday",
      destructive: true,
    });
    if (!ok) return;
    setRowBusy(true);
    try {
      await deletePayday(p.paydayId);
      if (editingId === p.paydayId) setEditingId(null);
      toast.success("Payday deleted");
      await reload();
      onChanged?.();
    } finally {
      setRowBusy(false);
    }
  }

  if (!timeline) {
    return (
      <div className="space-y-3 py-2">
        <div className="h-10 w-full animate-pulse rounded-xl bg-muted" />
        <div className="h-20 w-full animate-pulse rounded-2xl bg-muted" />
        <div className="h-20 w-full animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  const newestFirst = [...timeline.periods].reverse();

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">Add a missed payday after the fact</p>
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_6.5rem_auto]">
          <Input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            aria-label="New payday date"
            required
            className="h-10"
          />
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={effectiveNewSalary}
            onChange={(e) => {
              setNewSalaryTouched(true);
              setNewSalary(e.target.value);
            }}
            placeholder="Salary"
            aria-label="New period salary"
            required
            className="h-10 tnum"
          />
          <Button type="submit" disabled={adding || !newDate || !effectiveNewSalary} className="col-span-2 h-10 sm:col-span-1">
            {adding ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Add payday
          </Button>
        </div>
      </form>

      {error && (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}

      {newestFirst.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No paydays logged yet"
          description="Add your most recent payday above (or use 'I got paid today') to start your first budget period."
          compact
        />
      ) : (
        <div className="space-y-2.5">
          {newestFirst.map((p) => {
            const isEditing = editingId === p.paydayId;
            return (
              <div
                key={p.paydayId}
                className={cn(
                  "rounded-2xl border p-3 transition-colors",
                  isEditing ? "border-primary/40 bg-card ring-4 ring-primary/5" : "border-border/70 bg-muted/20"
                )}
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <Input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        aria-label="Payday date"
                        className="h-10 min-w-0 flex-1"
                      />
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0.01"
                        value={editSalary}
                        onChange={(e) => setEditSalary(e.target.value)}
                        aria-label="Period salary"
                        placeholder="Salary"
                        className="h-10 w-24 shrink-0 tnum"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        onClick={() => handleSaveEdit(p.paydayId)}
                        disabled={rowBusy || !editDate || !(Number(editSalary) > 0)}
                        className="h-10 flex-1"
                      >
                        {rowBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                        Save
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setEditingId(null)} disabled={rowBusy} className="h-10 flex-1">
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold">{fmtLong(p.startDate)}</span>
                        {p.isCurrent && <Badge variant="secondary" className="text-[10px]">Current</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Period: {fmtShort(p.startDate)} → {p.nextPayday ? fmtShort(addDaysISO(p.nextPayday, -1)) : "next payday (open)"}
                        {p.days !== null ? ` · ${p.days}d` : ""}
                      </p>
                      <p className="text-xs font-medium tnum">
                        Salary: €{p.salary.toFixed(2)}
                        {p.salary !== timeline.defaultSalary && (
                          <span className="ml-1 font-normal text-muted-foreground">(period salary)</span>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit payday on ${fmtLong(p.startDate)}`}
                        title="Edit payday date & salary"
                        onClick={() => {
                          setError(null);
                          setEditingId(p.paydayId);
                          setEditDate(p.startDate);
                          setEditSalary(String(p.salary));
                        }}
                        className="size-9 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={rowBusy}
                        aria-label={`Delete payday on ${fmtLong(p.startDate)}`}
                        title="Delete payday"
                        onClick={() => handleDelete(p)}
                        className="size-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Each budget period runs from one payday to the day before the next payday — never a fixed 30 days. Moving or deleting a payday shifts boundaries only; expenses are never deleted. Default salary: €{timeline.defaultSalary.toFixed(2)}.
      </p>
    </div>
  );
}

function PaydayModalContent({
  initial,
  onClose,
  onChanged,
}: {
  initial: NonNullable<PaydayModalState>;
  onClose: () => void;
  onChanged?: (periodKey?: string) => void;
}) {
  const [view, setView] = useState<PaydayModalView>(initial.view);
  const [timeline, setTimeline] = useState<PaydayTimeline | null>(null);
  const [logDate, setLogDate] = useState<string | undefined>(initial.initialDate);
  const [editPeriod, setEditPeriod] = useState<BudgetPeriod | null>(initial.period ?? null);

  useEffect(() => {
    let cancelled = false;
    getPaydayTimeline()
      .then((data) => {
        if (!cancelled) setTimeline(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function switchView(next: "log" | "manage") {
    setView(next);
    getPaydayTimeline()
      .then((data) => {
        setTimeline(data);
        if (next === "log") {
          setLogDate(initial.initialDate ?? data.todayStr);
          setEditPeriod(null);
        }
      })
      .catch(() => {});
  }

  const title =
    view === "log"
      ? "Log a payday"
      : view === "manage"
        ? "Paydays & budget periods"
        : "Edit budget period";
  const description =
    view === "log"
      ? "Each payday starts a new budget month that runs until your next payday."
      : view === "manage"
        ? "Set or correct paydays after the fact and give any period its own salary."
        : "Adjust this period's payday date or salary without affecting other months' pay.";

  const freshEditPeriod =
    editPeriod && timeline
      ? timeline.periods.find((p) => p.paydayId === editPeriod.paydayId) ?? editPeriod
      : editPeriod;

  return (
    <Modal open onClose={onClose} title={title} description={description}>
      <div className="space-y-4">
        {(view === "log" || view === "manage") && (
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1" role="tablist" aria-label="Payday view">
            <button
              type="button"
              role="tab"
              aria-selected={view === "log"}
              onClick={() => switchView("log")}
              className={cn(
                "rounded-lg py-2 text-xs font-semibold transition-colors",
                view === "log" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Log payday
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "manage"}
              onClick={() => switchView("manage")}
              className={cn(
                "rounded-lg py-2 text-xs font-semibold transition-colors",
                view === "manage" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Paydays ({timeline ? timeline.periods.length : "…"})
            </button>
          </div>
        )}

        {view === "log" && (
          timeline ? (
            <LogPaydayForm
              defaultSalary={timeline.defaultSalary}
              periods={timeline.periods}
              todayStr={timeline.todayStr}
              initialDate={logDate}
              onDone={(key) => {
                onClose();
                onChanged?.(key);
              }}
              onCancel={onClose}
            />
          ) : (
            <div className="space-y-3 py-2">
              <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
              <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
              <div className="h-11 w-32 animate-pulse rounded-xl bg-muted" />
            </div>
          )
        )}

        {view === "manage" && (
          <PaydayList
            onChanged={() => {
              getPaydayTimeline()
                .then((data) => setTimeline(data))
                .catch(() => {});
              onChanged?.();
            }}
          />
        )}

        {view === "edit" && (
          freshEditPeriod && timeline ? (
            <EditPeriodForm
              period={freshEditPeriod}
              defaultSalary={timeline.defaultSalary}
              allPeriods={timeline.periods}
              todayStr={timeline.todayStr}
              onDone={(key) => {
                onClose();
                onChanged?.(key);
              }}
              onCancel={onClose}
            />
          ) : (
            <div className="space-y-3 py-2">
              <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
              <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
            </div>
          )
        )}
      </div>
    </Modal>
  );
}

export function PaydayModal({
  modal,
  onClose,
  onChanged,
}: {
  modal: PaydayModalState;
  onClose: () => void;
  onChanged?: (periodKey?: string) => void;
}) {
  if (!modal) return null;
  const key = `${modal.view}-${modal.initialDate ?? ""}-${modal.period?.key ?? ""}`;
  return (
    <PaydayModalContent
      key={key}
      initial={modal}
      onClose={onClose}
      onChanged={onChanged}
    />
  );
}
