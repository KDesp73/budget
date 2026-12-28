"use client";

import { useState, useMemo } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { deleteExpense } from "@/app/actions/expenses";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import { cn } from "@/lib/utils";
import { formatLocalDate } from "@/lib/format";
import type { DailyTotal } from "@/app/actions/expenses";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function heatColor(ratio: number): string {
  if (ratio === 0) return "bg-muted/55 text-muted-foreground hover:bg-muted";
  if (ratio < 0.25) return "bg-emerald-500/15 text-emerald-950 hover:bg-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-50 dark:hover:bg-emerald-500/30";
  if (ratio < 0.5) return "bg-emerald-500/30 text-emerald-950 hover:bg-emerald-500/40 dark:bg-emerald-500/35 dark:text-emerald-50 dark:hover:bg-emerald-500/45";
  if (ratio < 0.75) return "bg-amber-500/25 text-amber-950 hover:bg-amber-500/35 dark:bg-amber-500/30 dark:text-amber-50 dark:hover:bg-amber-500/40";
  return "bg-orange-500/30 text-orange-950 hover:bg-orange-500/40 dark:bg-orange-500/40 dark:text-orange-50 dark:hover:bg-orange-500/50";
}

function toLocalKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDateLocal(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export default function CalendarGrid({
  data,
  startDate,
  endDate,
  onChanged,
}: {
  data: DailyTotal[];
  startDate: string;
  endDate: string;
  onChanged?: () => void;
}) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { confirm } = useConfirm();

  async function handleDelete(id: number) {
    if (!(await confirm({ title: "Delete expense", message: "Delete this expense?", destructive: true, confirmLabel: "Delete" }))) return;
    setDeleting(true);
    try {
      const fd = new FormData();
      fd.set("id", String(id));
      await deleteExpense(fd);
      toast.success("Expense deleted");
      onChanged?.();
    } finally {
      setDeleting(false);
    }
  }

  const maxTotal = useMemo(
    () => Math.max(...data.map((d) => d.total), 1),
    [data]
  );

  const dayMap = useMemo(() => {
    const m = new Map<string, DailyTotal>();
    for (const d of data) m.set(d.date, d);
    return m;
  }, [data]);

  const dates = useMemo(() => {
    const list: string[] = [];
    const start = parseDateLocal(startDate);
    const end = parseDateLocal(endDate);
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    for (let i = 0; i <= diff; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      list.push(toLocalKey(d));
    }
    return list;
  }, [startDate, endDate]);

  const firstOffset = useMemo(() => {
    if (!dates[0]) return 0;
    const first = parseDateLocal(dates[0]);
    const day = first.getDay();
    return day === 0 ? 6 : day - 1;
  }, [dates]);

  const cells: (string | null)[] = Array(firstOffset).fill(null);
  for (const dateStr of dates) cells.push(dateStr);

  const todayKey = toLocalKey(new Date());

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>Calendar</CardTitle>
        <CardDescription>
          {formatLocalDate(startDate, { month: "short", day: "numeric" })} –{" "}
          {formatLocalDate(endDate, { month: "short", day: "numeric" })} · daily spending intensity
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {DAYS.map((d) => (
            <div
              key={d}
              className="pb-1 text-center text-[11px] font-semibold text-muted-foreground"
            >
              <span className="sm:hidden">{d[0]}</span>
              <span className="hidden sm:inline">{d}</span>
            </div>
          ))}
          {cells.map((dateStr, i) => {
            if (dateStr === null) return <div key={`empty-${i}`} className="aspect-square" />;

            const dayNum = parseInt(dateStr.slice(8, 10), 10);
            const info = dayMap.get(dateStr);
            const amount = info?.total ?? 0;
            const isSelected = dateStr === selectedDay;
            const isToday = dateStr === todayKey;

            return (
              <button
                type="button"
                key={dateStr}
                aria-label={`${formatLocalDate(dateStr, { month: "short", day: "numeric" })}: €${amount.toFixed(2)}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedDay(dateStr === selectedDay ? null : dateStr)}
                className={cn(
                  "relative flex aspect-square flex-col items-center justify-center rounded-lg text-xs transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring sm:rounded-xl",
                  heatColor(amount / maxTotal),
                  isSelected && "z-10 ring-2 ring-primary ring-offset-2 ring-offset-card",
                  !isSelected && isToday && "ring-1 ring-inset ring-primary/60"
                )}
              >
                <span className="font-semibold leading-none tnum">{dayNum}</span>
                {amount > 0 && (
                  <span className="mt-1 text-[9px] font-medium leading-none tnum sm:text-[10px]">
                    €{Math.round(amount)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            Low
            <span className="flex gap-0.5">
              <span className="size-2.5 rounded-sm bg-emerald-500/15" />
              <span className="size-2.5 rounded-sm bg-emerald-500/30" />
              <span className="size-2.5 rounded-sm bg-amber-500/25" />
              <span className="size-2.5 rounded-sm bg-orange-500/35" />
            </span>
            High
          </span>
          <span>Tap a day for details</span>
        </div>

        {selectedDay !== null && (() => {
          const info = dayMap.get(selectedDay);
          const expenses = info?.expenses ?? [];
          const dayTotal = expenses.reduce((s, e) => s + e.amount, 0);

          return (
            <div className="mt-3 rounded-2xl border border-border bg-muted/25 p-3.5 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">
                    {formatLocalDate(selectedDay, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground tnum">
                    {expenses.length} {expenses.length === 1 ? "expense" : "expenses"} · €{dayTotal.toFixed(2)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setSelectedDay(null)}
                  aria-label="Close day details"
                >
                  <X className="size-4" />
                </Button>
              </div>
              {expenses.length === 0 ? (
                <p className="rounded-xl bg-card px-3 py-2.5 text-xs text-muted-foreground">No expenses on this day</p>
              ) : (
                <ul className="space-y-1.5">
                  {expenses.map((e) => (
                    <li
                      key={e.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 text-sm shadow-2xs"
                    >
                      <span className="min-w-0 truncate font-medium">{e.name}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs font-semibold tnum sm:text-sm">
                          €{e.amount.toFixed(2)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={deleting}
                          onClick={() => handleDelete(e.id)}
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          Delete
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
}
