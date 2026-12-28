import {
  buildBudgetPeriods,
  findCurrentPeriodIndex,
  type BudgetPeriod,
} from "@/lib/budget";
import { formatLocalDate, todayInputDate } from "@/lib/format";
import { getDefaultSalary, getPaydayRows } from "@/lib/paydays";
import { getExpensesByDateRange, type DailyTotal, type PeriodSummary } from "@/app/actions/expenses";

export type PeriodDashboardData = {
  periods: BudgetPeriod[];
  selectedKey: string;
  data: DailyTotal[];
  previousData: DailyTotal[];
  trendData: PeriodSummary[];
};

export async function loadPeriodDashboardData(
  requestedKey?: string | null
): Promise<PeriodDashboardData> {
  const [paydays, defaultSalary] = await Promise.all([
    getPaydayRows(),
    getDefaultSalary(),
  ]);
  const todayStr = todayInputDate();
  const periods = buildBudgetPeriods(paydays, defaultSalary, todayStr);

  if (periods.length === 0) {
    return {
      periods,
      selectedKey: "",
      data: [],
      previousData: [],
      trendData: [],
    };
  }

  let idx = requestedKey ? periods.findIndex((p) => p.key === requestedKey) : -1;
  if (idx < 0) idx = findCurrentPeriodIndex(periods);

  const period = periods[idx];
  const prev = idx > 0 ? periods[idx - 1] : null;

  const windowStartIdx = Math.max(0, idx - 5);
  const windowPeriods = periods.slice(windowStartIdx, idx + 1);
  const firstWindow = windowPeriods[0];
  const lastWindow = windowPeriods[windowPeriods.length - 1];

  const [data, previousData, windowDaily] = await Promise.all([
    getExpensesByDateRange(period.startDate, period.endDate),
    prev ? getExpensesByDateRange(prev.startDate, prev.endDate) : Promise.resolve([]),
    getExpensesByDateRange(firstWindow.startDate, lastWindow.endDate),
  ]);

  const trendData: PeriodSummary[] = windowPeriods.map((p) => {
    const total = windowDaily.reduce(
      (sum, d) => (d.date >= p.startDate && d.date <= p.endDate ? sum + d.total : sum),
      0
    );
    const [y, m] = p.startDate.split("-").map(Number);
    const startLabel = formatLocalDate(p.startDate, { month: "short", day: "numeric" });
    return {
      year: y,
      month: m,
      label: startLabel,
      fullLabel: p.isOpen ? `${p.shortLabel} · in progress` : `${p.shortLabel} · ${p.days}d`,
      total,
    };
  });

  return {
    periods,
    selectedKey: period.key,
    data,
    previousData,
    trendData,
  };
}
