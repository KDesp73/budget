import type { CSSProperties } from "react";

export const tooltipContentStyle: CSSProperties = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "0.875rem",
  boxShadow: "var(--shadow-md)",
  padding: "8px 12px",
  color: "var(--card-foreground)",
  fontSize: "12px",
  fontVariantNumeric: "tabular-nums",
};

export const tooltipLabelStyle: CSSProperties = {
  color: "var(--muted-foreground)",
  fontWeight: 600,
  marginBottom: "4px",
  fontSize: "11px",
};

export const tooltipItemStyle: CSSProperties = {
  color: "var(--card-foreground)",
  fontWeight: 600,
};

export const axisTickStyle = {
  fontSize: 11,
  fill: "var(--muted-foreground)",
};

export const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
];
