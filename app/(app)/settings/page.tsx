"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { saveSettings, getSettings, saveQuickItems, saveQuickAmounts, saveCategoryBudgets } from "@/app/actions/settings";
import {
  getExpenses,
  addExpense,
  deleteExpense,
  updateExpense,
} from "@/app/actions/expenses";
import { logout } from "@/app/actions/auth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { useConfirm } from "@/components/confirm-dialog";
import { applyTheme } from "@/components/theme-toggle";
import {
  Check,
  Pencil,
  LogOut,
  Plus,
  X,
  Sun,
  Moon,
  Loader2,
  Wallet,
  Repeat,
  SlidersHorizontal,
  Tags,
  Zap,
  UserRound,
  CalendarClock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatLocalDate, todayInputDate } from "@/lib/format";
import type { Expense } from "@/app/actions/expenses";
import { PaydayList } from "../payday-components";
import CategoriesCard from "./categories-card";
import { useCategories } from "@/components/categories-provider";

function formatLastPaid(lastPaid: string | null) {
  if (!lastPaid) return "Never";
  const formatted = formatLocalDate(lastPaid, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return formatted || "Never";
}

function LastPaidBadge({ lastPaid }: { lastPaid: string | null }) {
  return (
    <span className="text-[11px] text-muted-foreground tnum">
      Last paid: {formatLastPaid(lastPaid)}
    </span>
  );
}

export default function SettingsPage() {
  const { confirm } = useConfirm();
  const { categories } = useCategories();
  const [loaded, setLoaded] = useState(false);
  const [salary, setSalary] = useState("");
  const [percentage, setPercentage] = useState("");
  const [dailyGoal, setDailyGoal] = useState("");
  const [monthlyExpenses, setMonthlyExpenses] = useState<Expense[]>([]);
  const [variableExpenses, setVariableExpenses] = useState<Expense[]>([]);
  const [quickItems, setQuickItems] = useState<string[]>([]);
  const [newItem, setNewItem] = useState("");
  const [quickAmounts, setQuickAmounts] = useState<number[]>([]);
  const [newAmount, setNewAmount] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [categoryBudgets, setCategoryBudgets] = useState<Record<string, number>>({});
  const [budgetCategory, setBudgetCategory] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [editingMonthly, setEditingMonthly] = useState<number | null>(null);
  const [editMonthlyName, setEditMonthlyName] = useState("");
  const [editMonthlyAmount, setEditMonthlyAmount] = useState("");
  const [editingVariable, setEditingVariable] = useState<number | null>(null);
  const [editVariableName, setEditVariableName] = useState("");
  const [editVariableAmount, setEditVariableAmount] = useState("");
  const [editingBudgetCat, setEditingBudgetCat] = useState<string | null>(null);
  const [editBudgetName, setEditBudgetName] = useState("");
  const [editBudgetAmount, setEditBudgetAmount] = useState("");
  const [rowBusy, setRowBusy] = useState(false);
  const [state, action, pending] = useActionState(saveSettings, undefined);

  const categorySuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const name of [...categories.map((c) => c.name), ...quickItems]) {
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  }, [categories, quickItems]);

  const handleCategoryRenamed = (oldName: string, newName: string) => {
    setCategoryBudgets((prev) => {
      if (
        oldName === newName ||
        prev[oldName] === undefined ||
        prev[newName] !== undefined
      ) {
        return prev;
      }
      const next = { ...prev };
      next[newName] = next[oldName];
      delete next[oldName];
      return next;
    });
    setEditingBudgetCat((current) => (current === oldName ? null : current));
  };

  const refreshMonthly = () =>
    getExpenses("monthly").then(setMonthlyExpenses);
  const refreshVariable = () =>
    getExpenses("variable_monthly").then(setVariableExpenses);

  const startEditMonthly = (expense: Expense) => {
    setEditingMonthly(expense.id);
    setEditMonthlyName(expense.name);
    setEditMonthlyAmount(String(expense.amount));
  };

  const saveEditMonthly = async (id: number) => {
    if (rowBusy) return;
    setRowBusy(true);
    try {
      await updateExpense(id, { name: editMonthlyName, amount: Number(editMonthlyAmount) });
      setEditingMonthly(null);
      await refreshMonthly();
      toast.success("Expense updated");
    } finally {
      setRowBusy(false);
    }
  };

  const startEditVariable = (expense: Expense) => {
    setEditingVariable(expense.id);
    setEditVariableName(expense.name);
    setEditVariableAmount(String(expense.amount));
  };

  const saveEditVariable = async (id: number) => {
    if (rowBusy) return;
    setRowBusy(true);
    try {
      await updateExpense(id, { name: editVariableName, amount: Number(editVariableAmount) });
      setEditingVariable(null);
      await refreshVariable();
      toast.success("Expense updated");
    } finally {
      setRowBusy(false);
    }
  };

  useEffect(() => {
    const syncTheme = () => setDarkMode(document.documentElement.classList.contains("dark"));
    syncTheme();
    window.addEventListener("budget:themechange", syncTheme);

    getSettings().then((s) => {
      setSalary(String(s.monthlySalary));
      setPercentage(String(s.savingsPercentage));
      setDailyGoal(String(s.dailyGoal));
      setQuickItems(s.quickItems);
      setQuickAmounts(s.quickAmounts);
      setCategoryBudgets(s.categoryBudgets);
    });
    Promise.all([refreshMonthly(), refreshVariable()]).then(() => setLoaded(true));

    return () => window.removeEventListener("budget:themechange", syncTheme);
  }, []);

  useEffect(() => {
    if (loaded && window.location.hash === "#category-budgets") {
      document.getElementById("category-budgets")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loaded]);

  const startEditBudget = (cat: string, budget: number) => {
    setEditingBudgetCat(cat);
    setEditBudgetName(cat);
    setEditBudgetAmount(String(budget));
  };

  const saveEditBudget = async (cat: string) => {
    if (rowBusy) return;
    const nextName = editBudgetName.trim();
    const nextAmount = Number(editBudgetAmount);
    if (!nextName || !Number.isFinite(nextAmount) || nextAmount <= 0) {
      toast.error("Enter a category name and an amount greater than 0");
      return;
    }
    if (nextName !== cat && categoryBudgets[nextName] !== undefined) {
      toast.error(`A budget for "${nextName}" already exists`);
      return;
    }
    setRowBusy(true);
    try {
      const next: Record<string, number> = {};
      for (const [key, value] of Object.entries(categoryBudgets)) {
        if (key === cat) {
          next[nextName] = nextAmount;
        } else {
          next[key] = value;
        }
      }
      setCategoryBudgets(next);
      await saveCategoryBudgets(next);
      setEditingBudgetCat(null);
      toast.success("Category budget updated");
    } catch {
      toast.error("Could not save category budget");
    } finally {
      setRowBusy(false);
    }
  };

  const handleAddBudget = async () => {
    if (rowBusy) return;
    const cat = budgetCategory.trim();
    const amount = Number(budgetAmount);
    if (!cat || !Number.isFinite(amount) || amount <= 0) return;
    setRowBusy(true);
    try {
      const next = { ...categoryBudgets, [cat]: amount };
      setCategoryBudgets(next);
      setBudgetCategory("");
      setBudgetAmount("");
      await saveCategoryBudgets(next);
      toast.success("Category budget saved");
    } catch {
      toast.error("Could not save category budget");
    } finally {
      setRowBusy(false);
    }
  };

  const removeBudget = async (cat: string) => {
    if (rowBusy) return;
    setRowBusy(true);
    try {
      const next = { ...categoryBudgets };
      delete next[cat];
      setCategoryBudgets(next);
      await saveCategoryBudgets(next);
      toast.success("Category budget removed");
    } catch {
      toast.error("Could not remove category budget");
    } finally {
      setRowBusy(false);
    }
  };

  const addQuickAmount = () => {
    const val = parseFloat(newAmount);
    if (!isNaN(val) && val > 0 && !quickAmounts.includes(val)) {
      const next = [...quickAmounts, val];
      setQuickAmounts(next);
      saveQuickAmounts(next);
      setNewAmount("");
    }
  };

  const addQuickItem = () => {
    const trimmed = newItem.trim();
    if (trimmed && !quickItems.includes(trimmed)) {
      const next = [...quickItems, trimmed];
      setQuickItems(next);
      saveQuickItems(next);
      setNewItem("");
    }
  };

  if (!loaded) {
    return (
      <div className="mx-auto flex w-full max-w-lg animate-pulse flex-col gap-6 px-4 pt-4 sm:pt-6">
        <div className="space-y-2">
          <div className="h-7 w-28 rounded-lg bg-muted" />
          <div className="h-4 w-60 rounded bg-muted" />
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <div className="h-5 w-32 rounded bg-muted" />
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="h-10 rounded-xl bg-muted" />
              <div className="h-10 rounded-xl bg-muted" />
              <div className="h-10 w-24 rounded-xl bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const renderExpenseRow = (
    expense: Expense,
    opts: {
      editing: boolean;
      editName: string;
      setEditName: (v: string) => void;
      editAmount: string;
      setEditAmount: (v: string) => void;
      onSave: () => void;
      onEdit: () => void;
      onCancel: () => void;
      onDelete: () => void;
      onMarkPaid?: () => void;
    }
  ) => (
    <div
      key={expense.id}
      className={cn(
        "rounded-2xl border p-3 transition-colors",
        opts.editing ? "border-primary/40 bg-card ring-4 ring-primary/5" : "border-border/70 bg-muted/20"
      )}
    >
      {opts.editing ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Input
              value={opts.editName}
              onChange={(e) => opts.setEditName(e.target.value)}
              placeholder="Name"
              aria-label="Expense name"
              className="h-10 min-w-0 flex-1"
            />
            <Input
              value={opts.editAmount}
              onChange={(e) => opts.setEditAmount(e.target.value)}
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="Amount"
              aria-label="Expense amount"
              className="h-10 w-24 shrink-0 tnum"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" onClick={opts.onSave} disabled={rowBusy} className="h-10 flex-1">
              {rowBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              Save
            </Button>
            <Button type="button" variant="outline" onClick={opts.onCancel} disabled={rowBusy} className="h-10 flex-1">
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-sm font-medium">{expense.name}</span>
            <LastPaidBadge lastPaid={expense.last_paid} />
          </div>
          <div className="flex shrink-0 items-center gap-0">
            <span className="mr-1 text-xs font-semibold tnum min-[380px]:text-sm">
              €{expense.amount.toFixed(2)}
            </span>
            {opts.onMarkPaid && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={rowBusy}
                onClick={opts.onMarkPaid}
                aria-label="Mark as paid"
                title="Mark as paid today"
                className="size-9 text-muted-foreground hover:text-primary"
              >
                <Check className="size-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={opts.onEdit}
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
              disabled={rowBusy}
              onClick={opts.onDelete}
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

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-5 px-4 pt-4 sm:pt-6 lg:max-w-5xl">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Settings</h1>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          Configure your income, recurring bills, and quick-log presets
        </p>
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          {/* Budget */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="size-4 text-primary" />
                Budget
              </CardTitle>
              <CardDescription>
                Your monthly income, savings goal, and daily spending target
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={action} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="monthly_salary" className="text-xs font-medium text-muted-foreground">
                      Monthly Salary (€)
                    </label>
                    <Input
                      id="monthly_salary"
                      name="monthly_salary"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={salary}
                      onChange={(e) => setSalary(e.target.value)}
                      placeholder="0.00"
                      required
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="savings_percentage" className="text-xs font-medium text-muted-foreground">
                      Savings Target (%)
                    </label>
                    <Input
                      id="savings_percentage"
                      name="savings_percentage"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="100"
                      step="1"
                      value={percentage}
                      onChange={(e) => setPercentage(e.target.value)}
                      placeholder="20"
                      required
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="daily_goal" className="text-xs font-medium text-muted-foreground">
                      Daily Goal (€)
                    </label>
                    <Input
                      id="daily_goal"
                      name="daily_goal"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      value={dailyGoal}
                      onChange={(e) => setDailyGoal(e.target.value)}
                      placeholder="0.00"
                      className="h-11"
                    />
                  </div>
                </div>
                <p className="rounded-xl bg-muted/45 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                  Changing salary updates <span className="font-medium text-foreground">current and future</span> budget periods — past periods keep the salary they had. Each budget month runs from one payday to your next payday (not a fixed 30 days).
                </p>
                {state?.success && (
                  <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400" role="status">
                    <Check className="size-4" />
                    Settings saved
                  </p>
                )}
                {state?.error && (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {state.error}
                  </p>
                )}
                <Button type="submit" disabled={pending} className="w-full sm:w-auto">
                  {pending && <Loader2 className="size-4 animate-spin" />}
                  {pending ? "Saving..." : "Save Budget Settings"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Paydays */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="size-4 text-primary" />
                Paydays
              </CardTitle>
              <CardDescription>
                Add missed paydays or correct past ones — each period runs from payday to next payday
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PaydayList />
            </CardContent>
          </Card>

          {/* Monthly Expenses */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Repeat className="size-4 text-primary" />
                Monthly Expenses
              </CardTitle>
              <CardDescription>Recurring fixed expenses each month</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                action={async (fd) => {
                  await addExpense(fd);
                  await refreshMonthly();
                  toast.success("Expense added");
                }}
                className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_6.5rem_auto]"
              >
                <input type="hidden" name="type" value="monthly" />
                <Input
                  name="name"
                  placeholder="Name (e.g. Rent)"
                  aria-label="Monthly expense name"
                  required
                  className="h-10"
                />
                <Input
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  placeholder="Amount"
                  aria-label="Monthly expense amount"
                  required
                  className="h-10 tnum"
                />
                <Button type="submit" className="col-span-2 h-10 sm:col-span-1">
                  <Plus className="size-4" />
                  Add
                </Button>
              </form>
              {monthlyExpenses.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
                  No monthly expenses added yet
                </p>
              ) : (
                <div className="space-y-2">
                  {monthlyExpenses.map((expense) =>
                    renderExpenseRow(expense, {
                      editing: editingMonthly === expense.id,
                      editName: editMonthlyName,
                      setEditName: setEditMonthlyName,
                      editAmount: editMonthlyAmount,
                      setEditAmount: setEditMonthlyAmount,
                      onSave: () => saveEditMonthly(expense.id),
                      onEdit: () => startEditMonthly(expense),
                      onCancel: () => setEditingMonthly(null),
                      onDelete: async () => {
                        if (await confirm({ title: "Delete expense", message: "Delete this expense?", destructive: true, confirmLabel: "Delete" })) {
                          const fd = new FormData();
                          fd.set("id", String(expense.id));
                          await deleteExpense(fd);
                          refreshMonthly();
                          toast.success("Expense deleted");
                        }
                      },
                      onMarkPaid: async () => {
                        setRowBusy(true);
                        try {
                          const fd = new FormData();
                          fd.set("name", expense.name);
                          fd.set("amount", String(expense.amount));
                          fd.set("type", "daily");
                          fd.set("date", todayInputDate());
                          await addExpense(fd);
                          await refreshMonthly();
                          toast.success("Expense paid");
                        } finally {
                          setRowBusy(false);
                        }
                      },
                    })
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Variable Monthly Expenses */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-primary" />
                Variable Monthly Expenses
              </CardTitle>
              <CardDescription>Necessary expenses with varying amounts (excluded from daily goal)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                action={async (fd) => {
                  await addExpense(fd);
                  await refreshVariable();
                  toast.success("Expense added");
                }}
                className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_6.5rem_auto]"
              >
                <input type="hidden" name="type" value="variable_monthly" />
                <Input
                  name="name"
                  placeholder="Name (e.g. Gas)"
                  aria-label="Variable expense name"
                  required
                  className="h-10"
                />
                <Input
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  placeholder="Estimated"
                  aria-label="Variable expense amount"
                  required
                  className="h-10 tnum"
                />
                <Button type="submit" className="col-span-2 h-10 sm:col-span-1">
                  <Plus className="size-4" />
                  Add
                </Button>
              </form>
              {variableExpenses.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
                  No variable expenses added yet
                </p>
              ) : (
                <div className="space-y-2">
                  {variableExpenses.map((expense) =>
                    renderExpenseRow(expense, {
                      editing: editingVariable === expense.id,
                      editName: editVariableName,
                      setEditName: setEditVariableName,
                      editAmount: editVariableAmount,
                      setEditAmount: setEditVariableAmount,
                      onSave: () => saveEditVariable(expense.id),
                      onEdit: () => startEditVariable(expense),
                      onCancel: () => setEditingVariable(null),
                      onDelete: async () => {
                        if (await confirm({ title: "Delete expense", message: "Delete this expense?", destructive: true, confirmLabel: "Delete" })) {
                          const fd = new FormData();
                          fd.set("id", String(expense.id));
                          await deleteExpense(fd);
                          refreshVariable();
                          toast.success("Expense deleted");
                        }
                      },
                    })
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-6">
          {/* Categories */}
          <CategoriesCard onCategoryRenamed={handleCategoryRenamed} />

          {/* Category Budgets */}
          <Card id="category-budgets">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tags className="size-4 text-primary" />
                Category Budgets
              </CardTitle>
              <CardDescription>Spending limits per category each budget period</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddBudget();
                }}
                className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_6.5rem_auto]"
              >
                <Input
                  value={budgetCategory}
                  onChange={(e) => setBudgetCategory(e.target.value)}
                  placeholder="Category name"
                  aria-label="Category name"
                  className="h-10"
                  list="category-suggestions"
                />
                <datalist id="category-suggestions">
                  {categorySuggestions.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  placeholder="Budget"
                  aria-label="Category budget amount"
                  className="h-10 tnum"
                />
                <Button
                  type="submit"
                  aria-label="Add category budget"
                  disabled={rowBusy || !budgetCategory.trim() || !(Number(budgetAmount) > 0)}
                  className="col-span-2 h-10 sm:col-span-1"
                >
                  <Plus className="size-4" />
                  Add
                </Button>
              </form>
              {Object.keys(categoryBudgets).length === 0 ? (
                <p className="rounded-xl border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
                  No category budgets set
                </p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(categoryBudgets).map(([cat, budget]) => (
                    <div
                      key={cat}
                      className={cn(
                        "rounded-xl border p-3 transition-colors",
                        editingBudgetCat === cat
                          ? "border-primary/40 bg-card ring-4 ring-primary/5"
                          : "border-border/70 bg-muted/20"
                      )}
                    >
                      {editingBudgetCat === cat ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveEditBudget(cat);
                          }}
                          className="space-y-2.5"
                        >
                          <div className="flex items-center gap-2">
                            <Input
                              value={editBudgetName}
                              onChange={(e) => setEditBudgetName(e.target.value)}
                              placeholder="Category name"
                              aria-label="Edit category name"
                              className="h-10 min-w-0 flex-1"
                              list="category-suggestions"
                            />
                            <Input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              value={editBudgetAmount}
                              onChange={(e) => setEditBudgetAmount(e.target.value)}
                              placeholder="Amount"
                              aria-label="Edit category budget amount"
                              className="h-10 w-24 shrink-0 tnum"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="submit"
                              disabled={rowBusy || !editBudgetName.trim() || !(Number(editBudgetAmount) > 0)}
                              className="h-10 flex-1"
                            >
                              {rowBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setEditingBudgetCat(null)}
                              disabled={rowBusy}
                              className="h-10 flex-1"
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">{cat}</span>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <span className="mr-1 text-sm font-semibold tnum">€{budget.toFixed(2)}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit budget for ${cat}`}
                              title="Edit budget"
                              disabled={rowBusy}
                              onClick={() => startEditBudget(cat, budget)}
                              className="size-9 text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={rowBusy}
                              aria-label={`Remove budget for ${cat}`}
                              onClick={() => removeBudget(cat)}
                              className="size-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Categories */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="size-4 text-primary" />
                Quick Categories
              </CardTitle>
              <CardDescription>
                Preset labels shown on the home page for quick logging
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addQuickItem();
                }}
                className="flex gap-2"
              >
                <Input
                  value={newItem}
                  onChange={(e) => setNewItem(e.target.value)}
                  placeholder="Add category..."
                  aria-label="New quick category"
                  className="h-10 min-w-0 flex-1"
                />
                <Button type="submit" disabled={!newItem.trim()} className="h-10 shrink-0">
                  <Plus className="size-4" />
                  Add
                </Button>
              </form>
              {quickItems.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {quickItems.map((item, i) => (
                    <div
                      key={item}
                      className="flex items-center gap-1 rounded-full border border-border bg-muted/30 py-0.5 pl-3.5 pr-0.5 text-sm"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${item}`}
                        onClick={() => {
                          const next = quickItems.filter((_, j) => j !== i);
                          setQuickItems(next);
                          saveQuickItems(next);
                        }}
                        className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {quickItems.length === 0 && (
                <p className="text-xs text-muted-foreground">No categories added</p>
              )}
            </CardContent>
          </Card>

          {/* Quick Amounts */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="size-4 text-primary" />
                Quick Amounts
              </CardTitle>
              <CardDescription>
                Preset amounts shown on the home page for quick logging
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addQuickAmount();
                }}
                className="flex gap-2"
              >
                <Input
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  placeholder="Add amount..."
                  aria-label="New quick amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="h-10 min-w-0 flex-1"
                />
                <Button type="submit" disabled={!newAmount.trim()} className="h-10 shrink-0">
                  <Plus className="size-4" />
                  Add
                </Button>
              </form>
              {quickAmounts.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {quickAmounts.map((amount, i) => (
                    <div
                      key={amount}
                      className="flex items-center gap-1 rounded-full border border-border bg-muted/30 py-0.5 pl-3.5 pr-0.5 text-sm font-medium tnum"
                    >
                      <span>+€{amount}</span>
                      <button
                        type="button"
                        aria-label={`Remove €${amount}`}
                        onClick={() => {
                          const next = quickAmounts.filter((_, j) => j !== i);
                          setQuickAmounts(next);
                          saveQuickAmounts(next);
                        }}
                        className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {quickAmounts.length === 0 && (
                <p className="text-xs text-muted-foreground">No amounts added</p>
              )}
            </CardContent>
          </Card>

          {/* Account */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound className="size-4 text-primary" />
                Account
              </CardTitle>
              <CardDescription>Appearance and session</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/20 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-card text-primary shadow-2xs">
                    {darkMode ? <Moon className="size-4" /> : <Sun className="size-4" />}
                  </div>
                  <div>
                    <p className="text-sm font-medium">Dark Mode</p>
                    <p className="text-xs text-muted-foreground">{darkMode ? "Currently dark theme" : "Currently light theme"}</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={darkMode}
                  aria-label="Dark Mode"
                  onClick={() => {
                    const next = !darkMode;
                    setDarkMode(next);
                    applyTheme(next);
                  }}
                  className={cn(
                    "relative inline-flex h-9 w-16 shrink-0 items-center rounded-full p-1 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30 after:absolute after:-inset-1.5",
                    darkMode ? "bg-primary" : "bg-muted-foreground/30"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none block size-7 rounded-full bg-card shadow-sm transition-transform",
                      darkMode ? "translate-x-7" : "translate-x-0"
                    )}
                  />
                </button>
              </div>
              <form action={logout}>
                <Button type="submit" variant="outline" className="w-full">
                  <LogOut className="size-4" />
                  Sign out
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
