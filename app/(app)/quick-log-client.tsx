"use client";

import { useState, useEffect, useRef, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { addExpense, getTodaysExpenses, getExpenses, deleteExpense, updateExpense } from "@/app/actions/expenses";
import { getSettings } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, X, Pencil, Check, Loader2, ReceiptText, Target, TriangleAlert, Banknote } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import EmptyState from "@/components/empty-state";
import { PaydayModal, type PaydayModalState } from "./payday-components";
import { cn } from "@/lib/utils";
import { formatLocalDate, todayInputDate } from "@/lib/format";
import { useCategories } from "@/components/categories-provider";
import type { Expense } from "@/app/actions/expenses";

type Settings = {
  dailyGoal: number;
  quickItems: string[];
  quickAmounts: number[];
};

export default function QuickLog({
  initialExpenses,
  initialTotal,
  initialSettings,
  initialExcludedNames = [],
}: {
  initialExpenses: Expense[];
  initialTotal: number;
  initialSettings: Settings;
  initialExcludedNames?: string[];
}) {
  const { confirm } = useConfirm();
  const { resolve } = useCategories();
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [total, setTotal] = useState(initialTotal);
  const [excludedNames, setExcludedNames] = useState<string[]>(initialExcludedNames);
  const [dailyGoal, setDailyGoal] = useState(initialSettings.dailyGoal);
  const [quickItems, setQuickItems] = useState<string[]>(initialSettings.quickItems);
  const [quickAmounts, setQuickAmounts] = useState(initialSettings.quickAmounts.length > 0 ? initialSettings.quickAmounts : [5, 10, 20, 50]);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editDate, setEditDate] = useState("");
  const [rowPending, setRowPending] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [paydayModal, setPaydayModal] = useState<PaydayModalState>(null);
  const router = useRouter();

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => !excludedNames.includes(e.name)),
    [expenses, excludedNames]
  );
  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((s, e) => s + e.amount, 0),
    [filteredExpenses]
  );
  const excludedTotal = Math.max(total - filteredTotal, 0);

  const refreshExpenses = () => {
    getTodaysExpenses().then((list) => {
      setExpenses(list);
      setTotal(list.reduce((s, e) => s + e.amount, 0));
    });
  };

  useEffect(() => {
    Promise.all([
      getSettings(),
      getExpenses("variable_monthly"),
      getExpenses("monthly"),
    ]).then(([s, v, m]) => {
      setDailyGoal(s.dailyGoal);
      setQuickItems(s.quickItems);
      if (s.quickAmounts?.length) setQuickAmounts(s.quickAmounts);
      setExcludedNames([...v.map((e) => e.name), ...m.map((e) => e.name)]);
    });
  }, []);

  const handleSubmit = async (formData: FormData) => {
    startTransition(async () => {
      await addExpense(formData);
      toast.success("Expense added");
      setName("");
      setAmount("");
      nameRef.current?.focus();
      refreshExpenses();
    });
  };

  const handleDelete = async (id: number) => {
    if (!(await confirm({ title: "Delete expense", message: "Delete this expense?", destructive: true, confirmLabel: "Delete" }))) return;
    setRowPending(true);
    try {
      const formData = new FormData();
      formData.set("id", String(id));
      await deleteExpense(formData);
      toast.success("Expense deleted");
      const list = await getTodaysExpenses();
      setExpenses(list);
      setTotal(list.reduce((s, e) => s + e.amount, 0));
    } finally {
      setRowPending(false);
    }
  };

  const startEdit = (expense: Expense) => {
    setEditingId(expense.id);
    setEditName(expense.name);
    setEditAmount(String(expense.amount));
    setEditDate(expense.date ?? new Date().toISOString().slice(0, 10));
  };

  const saveEdit = async () => {
    if (!editingId || !editDate) return;
    setRowPending(true);
    try {
      await updateExpense(editingId, {
        name: editName,
        amount: Number(editAmount),
        date: editDate,
      });
      toast.success("Expense updated");
      setEditingId(null);
      refreshExpenses();
    } finally {
      setRowPending(false);
    }
  };

  const handleQuickItem = (item: string) => {
    setName(item);
    setTimeout(() => {
      const el = document.getElementById("amount-input") as HTMLInputElement;
      el?.focus();
    }, 50);
  };

  const handleQuickAmount = (val: number) => {
    setAmount(String(val));
  };

  const goalPct = dailyGoal > 0 ? (filteredTotal / dailyGoal) * 100 : 0;
  const overGoal = dailyGoal > 0 && filteredTotal > dailyGoal;
  const todayLabel = formatLocalDate(todayInputDate(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-4 sm:pt-6">
      {/* Spending hero */}
      <section
        className="relative overflow-hidden rounded-3xl px-5 py-6 text-primary-foreground shadow-md sm:px-7 sm:py-7"
        style={{
          backgroundImage: "linear-gradient(135deg, var(--hero-from), var(--hero-to))",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 text-primary-foreground/[0.07] bg-[radial-gradient(currentColor_1px,transparent_1px)] bg-[size:18px_18px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-white/15 blur-3xl"
        />

        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/12 px-3 py-1 text-xs font-medium text-primary-foreground">
              <span className="size-1.5 rounded-full bg-current" />
              Today&apos;s Spending
            </span>
            <span className="text-xs font-medium text-primary-foreground/95">{todayLabel}</span>
          </div>

          <div className="mt-5 flex items-end justify-between gap-3">
            <p className="text-[2.75rem] leading-none font-bold tracking-tight tnum sm:text-6xl">
              €{filteredTotal.toFixed(2)}
            </p>
            <span className="pb-1 text-xs font-medium text-primary-foreground/95">
              {filteredExpenses.length} {filteredExpenses.length === 1 ? "entry" : "entries"}
            </span>
          </div>

          {dailyGoal > 0 && (
            <div className="mt-5 rounded-2xl bg-primary-foreground/10 p-3.5">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Target className="size-3.5" />
                  Goal: €{dailyGoal.toFixed(2)}
                </span>
                <span className="tnum">
                  {Math.min(Math.round(goalPct), 100)}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-primary-foreground/20">
                <div
                  className="h-full rounded-full bg-primary-foreground transition-all duration-300"
                  style={{ width: `${Math.min(goalPct, 100)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                {overGoal ? (
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <TriangleAlert className="size-3.5" />
                    €{(filteredTotal - dailyGoal).toFixed(2)} over goal
                  </span>
                ) : dailyGoal - filteredTotal > 0 ? (
                  <span className="font-medium text-primary-foreground/95">
                    €{(dailyGoal - filteredTotal).toFixed(2)} remaining
                  </span>
                ) : (
                  <span className="font-medium text-primary-foreground/95">Goal reached</span>
                )}
                {excludedTotal > 0 && (
                  <span className="text-[11px] text-primary-foreground/95 tnum">
                    +€{excludedTotal.toFixed(2)} bills excluded
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 px-3.5 py-2.5">
        <span className="text-xs text-muted-foreground">Budget months run payday to payday</span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setPaydayModal({ view: "log", initialDate: todayInputDate() })}
        >
          <Banknote className="size-3.5" />
          I got paid today
        </Button>
      </div>
      <PaydayModal
        modal={paydayModal}
        onClose={() => setPaydayModal(null)}
        onChanged={() => router.refresh()}
      />

      {/* Quick-add composer */}
      <Card className="border-border/80">
        <CardContent className="space-y-4">
          <form action={handleSubmit} className="space-y-4">
            <input type="hidden" name="type" value="daily" />
            <input
              type="hidden"
              name="date"
              value={todayInputDate()}
            />

            <div className="space-y-2">
              <label htmlFor="expense-name" className="text-xs font-semibold tracking-wide text-muted-foreground">
                Add expense
              </label>
              <Input
                id="expense-name"
                ref={nameRef}
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="What did you spend on?"
                autoComplete="off"
                required
                className="h-12 bg-muted/40 px-3.5 text-base focus-visible:bg-card"
              />
            </div>

            {quickItems.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Quick categories</p>
                <div className="flex flex-wrap gap-2">
                  {quickItems.map((item) => {
                    const { Icon } = resolve(item);
                    const selected = name === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleQuickItem(item)}
                        className={cn(
                          "inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-all active:scale-95",
                          selected
                            ? "border-primary/30 bg-accent text-accent-foreground shadow-2xs"
                            : "border-border bg-card text-foreground hover:border-primary/25 hover:bg-muted/50"
                        )}
                      >
                        <Icon className={cn("size-3.5", selected ? "text-primary" : "text-muted-foreground")} />
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-2.5">
              <div className="relative min-w-0 flex-1">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
                  €
                </span>
                <Input
                  id="amount-input"
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                  aria-label="Amount"
                  className="h-14 rounded-xl bg-muted/40 pl-9 text-xl font-semibold tnum focus-visible:bg-card"
                />
              </div>
              <Button
                type="submit"
                disabled={pending || !name || !amount}
                className="h-14 shrink-0 rounded-xl px-5 text-base font-semibold sm:px-7"
              >
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Log
                  </>
                ) : (
                  <>
                    <Plus className="size-5" />
                    Log
                  </>
                )}
              </Button>
            </div>
          </form>

          {quickAmounts.length > 0 && (
            <div className="space-y-2 border-t border-border/60 pt-3.5">
              <p className="text-xs font-medium text-muted-foreground">Quick amounts</p>
              <div className="flex flex-wrap gap-2">
                {quickAmounts.map((val) => {
                  const selected = amount === String(val);
                  return (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleQuickAmount(val)}
                      className={cn(
                        "h-10 min-w-[64px] rounded-xl border px-3.5 text-sm font-semibold tnum transition-all active:scale-95",
                        selected
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-border bg-card text-foreground hover:border-primary/30 hover:bg-muted/50"
                      )}
                    >
                      +€{val}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Today's entries */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base font-semibold tracking-tight">Today</h2>
          {filteredExpenses.length > 0 && (
            <span className="text-xs text-muted-foreground tnum">
              €{filteredTotal.toFixed(2)} total
            </span>
          )}
        </div>

        {filteredExpenses.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No expenses logged today"
            description="Tap a quick category above or enter an amount to log your first expense."
          />
        ) : (
          <div className="space-y-2">
            {filteredExpenses.map((expense) => {
              const { Icon, tint, label, matched } = resolve(expense.name);
              const isEditing = editingId === expense.id;
              return (
                <div
                  key={expense.id}
                  className={cn(
                    "rounded-2xl border bg-card p-3.5 shadow-card transition-colors",
                    isEditing ? "border-primary/40 ring-4 ring-primary/5" : "border-border/70"
                  )}
                >
                  {isEditing ? (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center gap-2">
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          aria-label="Expense name"
                          className="h-10 min-w-0 flex-1"
                        />
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          aria-label="Expense amount"
                          className="h-10 w-24 shrink-0 tnum"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          required
                          aria-label="Expense date"
                          className="h-10 min-w-0 flex-1"
                        />
                        <Button
                          type="button"
                          size="icon"
                          onClick={saveEdit}
                          disabled={rowPending || !editDate}
                          aria-label="Save expense"
                          title="Save"
                          className="size-10 shrink-0"
                        >
                          {rowPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setEditingId(null)}
                          disabled={rowPending}
                          aria-label="Cancel editing"
                          title="Cancel"
                          className="size-10 shrink-0"
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", tint)}>
                        <Icon className="size-[18px]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{expense.name}</p>
                        {(expense.date || (matched && label !== expense.name)) && (
                          <p className="truncate text-xs text-muted-foreground">
                            {expense.date
                              ? formatLocalDate(expense.date, { weekday: "short", month: "short", day: "numeric" })
                              : label}
                            {expense.date && matched && label !== expense.name ? ` · ${label}` : ""}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <span className="mr-1.5 text-[15px] font-semibold tnum">
                          €{expense.amount.toFixed(2)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => startEdit(expense)}
                          disabled={rowPending}
                          aria-label="Edit expense"
                          title="Edit"
                          className="size-9 text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(expense.id)}
                          disabled={rowPending}
                          aria-label="Delete expense"
                          title="Delete"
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
      </section>
    </div>
  );
}
