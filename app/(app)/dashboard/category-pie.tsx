"use client";

import { useMemo } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { PieChart as PieChartIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import EmptyState from "@/components/empty-state";
import { useCategories } from "@/components/categories-provider";
import { tooltipContentStyle, tooltipItemStyle, CHART_COLORS } from "./chart-tooltip";
import type { DailyTotal } from "@/app/actions/expenses";

const OTHER_COLOR = "var(--muted-foreground)";

type Slice = {
  name: string;
  amount: number;
  color: string;
};

export default function CategoryPie({
  data,
}: {
  data: DailyTotal[];
}) {
  const { resolve } = useCategories();

  const slices = useMemo<Slice[]>(() => {
    const totals = new Map<string, { label: string; amount: number; color?: string }>();

    for (const day of data) {
      for (const e of day.expenses) {
        if (e.amount <= 0) continue;
        const resolved = resolve(e.name);
        const existing = totals.get(resolved.label);
        if (existing) {
          existing.amount += e.amount;
        } else {
          totals.set(resolved.label, {
            label: resolved.label,
            amount: e.amount,
            color: resolved.matched ? resolved.colorHex : undefined,
          });
        }
      }
    }

    const entries = Array.from(totals.values())
      .filter((entry) => entry.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const top = entries.slice(0, 6);
    const rest = entries.slice(6);
    const result: Slice[] = top.map((entry, i) => ({
      name: entry.label,
      amount: entry.amount,
      color: entry.color ?? CHART_COLORS[i % CHART_COLORS.length],
    }));

    const otherAmount = rest.reduce((sum, entry) => sum + entry.amount, 0);
    if (otherAmount > 0) {
      result.push({ name: "Other", amount: otherAmount, color: OTHER_COLOR });
    }

    return result;
  }, [data, resolve]);

  const total = slices.reduce((s, c) => s + c.amount, 0);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>By Category</CardTitle>
        <CardDescription>Where your money went this period</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 min-h-0 flex-col">
        {slices.length === 0 ? (
          <EmptyState
            icon={PieChartIcon}
            title="No category data yet"
            description="Add expenses to see how spending breaks down."
            compact
            className="flex-1"
          />
        ) : (
          <>
            <div className="relative mx-auto h-[190px] w-full max-w-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="amount"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="60%"
                    outerRadius="86%"
                    paddingAngle={3}
                    cornerRadius={5}
                    strokeWidth={0}
                  >
                    {slices.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`€${Number(value).toFixed(2)}`, "Spent"]}
                    contentStyle={tooltipContentStyle}
                    itemStyle={tooltipItemStyle}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] font-medium text-muted-foreground">Total</span>
                <span className="text-xl font-bold tracking-tight tnum">€{total.toFixed(0)}</span>
              </div>
            </div>

            <div className="mt-4 max-h-56 space-y-2 overflow-y-auto pr-0.5">
              {slices.map((cat) => {
                const pct = total > 0 ? Math.round((cat.amount / total) * 100) : 0;
                return (
                  <div key={cat.name} className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate text-muted-foreground">{cat.name}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5 tnum">
                      <span className="text-xs font-semibold text-foreground">€{cat.amount.toFixed(0)}</span>
                      <span className="w-8 text-right text-xs text-muted-foreground">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
