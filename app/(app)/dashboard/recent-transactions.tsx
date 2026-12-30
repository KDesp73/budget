"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, CardAction } from "@/components/ui/card";
import Link from "next/link";
import { ArrowRight, ReceiptText } from "lucide-react";
import EmptyState from "@/components/empty-state";
import { formatLocalDate } from "@/lib/format";
import { useCategories } from "@/components/categories-provider";
import { cn } from "@/lib/utils";
import type { Expense } from "@/app/actions/expenses";

export default function RecentTransactions({
  expenses,
}: {
  expenses: Expense[];
}) {
  const { resolve } = useCategories();
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-1">
        <CardTitle>Recent Transactions</CardTitle>
        <CardDescription>Your latest logged expenses</CardDescription>
        <CardAction>
          <Link
            href="/history"
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-accent"
          >
            View all
            <ArrowRight className="size-3.5" />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex-1">
        {expenses.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No recent expenses"
            description="Expenses you log will show up here."
            compact
            className="border-0 bg-transparent py-6"
          />
        ) : (
          <ul className="divide-y divide-border/60">
            {expenses.map((e) => {
              const { Icon, tint, label, matched } = resolve(e.name);
              return (
                <li key={e.id} className="flex items-center gap-3 py-2.5 first:pt-1 last:pb-0">
                  <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", tint)}>
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.name}</p>
                    {(e.date || matched) && (
                      <p className="truncate text-xs text-muted-foreground">
                        {e.date
                          ? formatLocalDate(e.date, { weekday: "short", month: "short", day: "numeric" })
                          : label}
                        {e.date && matched && label !== e.name ? ` · ${label}` : ""}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-sm font-semibold tnum">
                    €{e.amount.toFixed(2)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
      {expenses.length === 0 && (
        <CardFooter className="justify-end">
          <Link href="/history" className="text-xs font-semibold text-primary hover:underline">
            Open history
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}
