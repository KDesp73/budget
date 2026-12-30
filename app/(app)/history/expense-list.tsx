"use client";

import { useState } from "react";
import { toast } from "sonner";
import { deleteExpense, updateExpense } from "@/app/actions/expenses";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Pencil, X, Loader2, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/confirm-dialog";
import { cn } from "@/lib/utils";
import { formatLocalDate } from "@/lib/format";
import { useCategories } from "@/components/categories-provider";
import type { Expense } from "@/app/actions/expenses";

export default function ExpenseList({
  expenses,
  onChanged,
}: {
  expenses: Expense[];
  onChanged?: () => void;
}) {
  const { confirm } = useConfirm();
  const { resolve } = useCategories();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editDate, setEditDate] = useState("");
  const [pendingId, setPendingId] = useState<number | null>(null);

  const startEdit = (e: Expense) => {
    setEditingId(e.id);
    setEditName(e.name);
    setEditAmount(String(e.amount));
    setEditDate(e.date ?? new Date().toISOString().slice(0, 10));
  };

  const saveEdit = async (expense: Expense) => {
    if (!editingId || pendingId !== null) return;
    if (expense.type === "daily" && !editDate) return;
    setPendingId(expense.id);
    try {
      await updateExpense(editingId, {
        name: editName,
        amount: Number(editAmount),
        ...(expense.type === "daily" ? { date: editDate } : {}),
      });
      setEditingId(null);
      toast.success("Expense updated");
      onChanged?.();
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (
      !(await confirm({
        title: "Delete expense",
        message: "Delete this expense?",
        destructive: true,
        confirmLabel: "Delete",
      }))
    )
      return;
    setPendingId(id);
    try {
      const fd = new FormData();
      fd.set("id", String(id));
      await deleteExpense(fd);
      toast.success("Expense deleted");
      onChanged?.();
    } finally {
      setPendingId(null);
    }
  };

  if (expenses.length === 0) return null;

  return (
    <div className="space-y-2">
      {expenses.map((expense) => {
        const { Icon, tint } = resolve(expense.name);
        const isEditing = editingId === expense.id;
        const isRowPending = pendingId === expense.id;
        const dateText = expense.date
          ? formatLocalDate(expense.date, { month: "short", day: "numeric", year: "numeric" })
          : "—";

        return (
          <div
            key={expense.id}
            className={cn(
              "rounded-2xl border p-3 transition-colors",
              isEditing
                ? "border-primary/40 bg-card ring-4 ring-primary/5"
                : "border-border/70 bg-muted/20"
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
                  {expense.type === "daily" ? (
                    <Input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      required
                      aria-label="Expense date"
                      className="h-10 min-w-0 flex-1"
                    />
                  ) : (
                    <div className="flex-1 text-xs text-muted-foreground">
                      {expense.type === "monthly" ? "Monthly recurring expense" : "Variable monthly expense"}
                    </div>
                  )}
                  <Button
                    type="button"
                    size="icon"
                    onClick={() => saveEdit(expense)}
                    disabled={isRowPending || (expense.type === "daily" && !editDate)}
                    aria-label="Save expense"
                    title="Save"
                    className="size-10 shrink-0"
                  >
                    {isRowPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setEditingId(null)}
                    disabled={isRowPending}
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
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span title={expense.date ?? undefined}>{dateText}</span>
                    {expense.type === "monthly" && (
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                        monthly
                      </Badge>
                    )}
                    {expense.type === "variable_monthly" && (
                      <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                        variable
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <span className="mr-1.5 text-sm font-semibold tnum sm:text-[15px]">
                    €{expense.amount.toFixed(2)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => startEdit(expense)}
                    disabled={pendingId !== null}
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
                    disabled={pendingId !== null}
                    aria-label="Delete expense"
                    title="Delete"
                    className="size-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    {isRowPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
