"use client";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { CalendarDays } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import EmptyState from "@/components/empty-state";
import { tooltipContentStyle, tooltipItemStyle, tooltipLabelStyle, axisTickStyle } from "./chart-tooltip";
import { parseLocalDate } from "@/lib/format";
import type { DailyTotal } from "@/app/actions/expenses";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function DayOfWeekChart({
  data,
}: {
  data: DailyTotal[];
}) {
  const chartData = useMemo(() => {
    const dayTotals = new Array(7).fill(0);
    const dayCounts = new Array(7).fill(0);

    for (const d of data) {
      const date = parseLocalDate(d.date);
      const dayOfWeek = date.getDay();
      const idx = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      dayTotals[idx] += d.total;
      if (d.total > 0) dayCounts[idx]++;
    }

    return DAY_NAMES.map((name, i) => ({
      day: name,
      amount: dayTotals[i],
      avg: dayCounts[i] > 0 ? dayTotals[i] / dayCounts[i] : 0,
    }));
  }, [data]);

  const hasData = chartData.some((d) => d.amount > 0);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>Spending by Day of Week</CardTitle>
        <CardDescription>Total spent on each weekday this period</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 min-h-0">
        {!hasData ? (
          <EmptyState
            icon={CalendarDays}
            title="No weekday data"
            description="Log expenses on different days to spot weekly patterns."
            compact
            className="min-h-[220px]"
          />
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--border)" strokeOpacity={0.8} />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={axisTickStyle}
                  tickMargin={8}
                />
                <YAxis
                  tickFormatter={(n) => `€${Number(n).toFixed(0)}`}
                  tickLine={false}
                  axisLine={false}
                  tick={axisTickStyle}
                  width={46}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.6, radius: 6 }}
                  formatter={(value) => [`€${Number(value).toFixed(2)}`, "Spent"]}
                  labelFormatter={(day) => day}
                  contentStyle={tooltipContentStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                />
                <Bar
                  dataKey="amount"
                  fill="var(--chart-2)"
                  radius={[6, 6, 2, 2]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
