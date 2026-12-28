"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import EmptyState from "@/components/empty-state";
import { tooltipContentStyle, tooltipItemStyle, tooltipLabelStyle, axisTickStyle } from "./chart-tooltip";
import type { PeriodSummary } from "@/app/actions/expenses";

export default function TrendChart({
  data,
}: {
  data: PeriodSummary[];
}) {
  const chartData = data.map((d) => ({
    label: d.label,
    amount: d.total,
    fullLabel: d.fullLabel ?? d.label,
  }));

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>Spending Trend</CardTitle>
        <CardDescription>
          {data.length > 1 ? `Last ${data.length} payday periods compared` : "Current payday period"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 min-h-0">
        {chartData.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="Not enough history"
            description="Multi-period trends appear once you have expense history."
            compact
            className="min-h-[220px]"
          />
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                <defs>
                  <linearGradient id="trendAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-3)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="var(--chart-3)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--border)" strokeOpacity={0.8} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={axisTickStyle}
                  tickMargin={8}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tickFormatter={(n) => `€${Number(n).toFixed(0)}`}
                  tickLine={false}
                  axisLine={false}
                  tick={axisTickStyle}
                  width={46}
                />
                <Tooltip
                  formatter={(value) => [`€${Number(value).toFixed(2)}`, "Spent"]}
                  labelFormatter={(label, payload) => {
                    const full = (payload as unknown as ReadonlyArray<{ payload?: { fullLabel?: string } }> | undefined)?.[0]?.payload?.fullLabel;
                    return full ?? String(label);
                  }}
                  contentStyle={tooltipContentStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="var(--chart-3)"
                  strokeWidth={2.5}
                  fill="url(#trendAreaFill)"
                  dot={{ r: 3.5, fill: "var(--card)", stroke: "var(--chart-3)", strokeWidth: 2 }}
                  activeDot={{ r: 5.5, fill: "var(--chart-3)", stroke: "var(--card)", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
