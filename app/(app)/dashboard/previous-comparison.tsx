"use client";

import { useMemo } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { DailyTotal } from "@/app/actions/expenses";

export default function PreviousComparison({
  currentData,
  previousData,
}: {
  currentData: DailyTotal[];
  previousData: DailyTotal[];
}) {
  const currentTotal = useMemo(
    () => currentData.reduce((s, d) => s + d.total, 0),
    [currentData]
  );
  const previousTotal = useMemo(
    () => previousData.reduce((s, d) => s + d.total, 0),
    [previousData]
  );

  const delta = currentTotal - previousTotal;
  const pctChange = previousTotal > 0 ? (delta / previousTotal) * 100 : 0;

  if (previousTotal === 0 && currentTotal === 0) return null;

  const isUp = delta > 0;
  const isDown = delta < 0;
  const Icon = isUp ? TrendingUp : isDown ? TrendingDown : Minus;
  const colorClass = isUp ? "text-destructive" : isDown ? "text-emerald-500" : "text-muted-foreground";
  const badgeBg = isUp
    ? "bg-destructive/10"
    : isDown
      ? "bg-emerald-500/12"
      : "bg-muted";

  return (
    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-muted/30 p-4">
      <div>
        <p className="text-xs font-medium text-muted-foreground">Compared to previous</p>
        <div className={`mt-2 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 ${badgeBg}`}>
          <Icon className={`size-4 ${colorClass}`} />
          <span className={`text-lg font-bold tnum ${colorClass}`}>
            {isUp ? "+" : ""}{pctChange.toFixed(1)}%
          </span>
        </div>
      </div>
      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">This period</span>
          <span className="text-xs font-semibold tnum">€{currentTotal.toFixed(2)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Previous</span>
          <span className="text-xs font-semibold text-muted-foreground tnum">€{previousTotal.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
