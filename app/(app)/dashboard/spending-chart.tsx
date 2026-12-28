"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import EmptyState from "@/components/empty-state";
import { tooltipContentStyle, tooltipItemStyle, tooltipLabelStyle, axisTickStyle } from "./chart-tooltip";
import { formatLocalDate } from "@/lib/format";
import type { DailyTotal } from "@/app/actions/expenses";

const formatCurrency = (n: number) => `€${n.toFixed(0)}`;

export default function SpendingChart({
  data,
  dailyGoal,
}: {
  data: DailyTotal[];
  dailyGoal?: number;
}) {
  const chartData = data
    .filter((d) => d.total > 0)
    .map((d) => ({ date: d.date, amount: d.total }));

  const showGoalLine = dailyGoal !== undefined && dailyGoal > 0 && chartData.some((d) => d.amount >= dailyGoal * 0.5);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle>Daily Spending</CardTitle>
          <CardDescription>Daily totals across this budget period</CardDescription>
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <BarChart3 className="size-4" />
        </div>
      </CardHeader>
      <CardContent className="flex-1 min-h-0">
        {chartData.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No spending in this period"
            description="Daily totals will appear here once expenses are logged."
            compact
            className="min-h-[220px]"
          />
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
                <defs>
                  <linearGradient id="dailyBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={1} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.6} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--border)" strokeOpacity={0.8} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => formatLocalDate(String(value), { month: "short", day: "numeric" })}
                  tickLine={false}
                  axisLine={false}
                  tick={axisTickStyle}
                  tickMargin={8}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tickFormatter={formatCurrency}
                  tickLine={false}
                  axisLine={false}
                  tick={axisTickStyle}
                  width={46}
                />
                {showGoalLine && (
                  <ReferenceLine
                    y={dailyGoal}
                    stroke="var(--chart-2)"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                    label={{
                      value: "Goal",
                      position: "insideTopRight",
                      fill: "var(--muted-foreground)",
                      fontSize: 10,
                    }}
                  />
                )}
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.6, radius: 6 }}
                  formatter={(value) => [`€${Number(value).toFixed(2)}`, "Spent"]}
                  labelFormatter={(date) => formatLocalDate(String(date), { weekday: "short", month: "short", day: "numeric" })}
                  contentStyle={tooltipContentStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                />
                <Bar
                  dataKey="amount"
                  fill="url(#dailyBarGradient)"
                  radius={[6, 6, 2, 2]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
