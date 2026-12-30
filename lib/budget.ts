import { formatLocalDate } from "@/lib/format";

const DAY_MS = 24 * 60 * 60 * 1000;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toUTC(dateStr: string): number {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function isValidISODate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Add (or subtract) calendar days to a YYYY-MM-DD string without timezone drift. */
export function addDaysISO(dateStr: string, delta: number): string {
  return fromUTC(toUTC(dateStr) + delta * DAY_MS);
}

/** Number of calendar days from startStr (inclusive) to endStr (exclusive): endStr - startStr. */
export function diffDaysISO(startStr: string, endStr: string): number {
  return Math.round((toUTC(endStr) - toUTC(startStr)) / DAY_MS);
}

export function clampDayOfMonth(year: number, month: number, day: number): number {
  return Math.min(Math.max(1, day), new Date(Date.UTC(year, month, 0)).getUTCDate());
}

function formatShort(iso: string, includeYear = false): string {
  return formatLocalDate(iso, {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  });
}

export type SavingsEntry = {
  id: number;
  amount: number;
  createdAt: string;
};

export type Payday = {
  id: number;
  date: string; // YYYY-MM-DD payday date
  salary: number | null; // salary snapshot for the period starting on this date (null = follow default)
  savingsPutAside?: number | null; // total amount actually put aside for this period (null = not put aside)
  savingsEntries?: SavingsEntry[]; // individual savings entries for this period
};

export type BudgetPeriod = {
  key: string; // unique key = startDate (payday date)
  paydayId: number;
  startDate: string; // inclusive payday date
  endDate: string; // inclusive last day for expense math (min(day before next payday, today))
  nextPayday: string | null; // next payday date (exclusive boundary), null when no next payday logged
  isOpen: boolean; // true when period has not ended yet (no next payday, or next payday is after today)
  isCurrent: boolean; // true when today falls inside this period
  days: number | null; // scheduled days when next payday is known (null for open-ended latest period)
  salary: number; // resolved salary for this period
  hasCustomSalary: boolean; // true when this period has its own salary snapshot/override
  savingsPutAside: number | null; // total savings put aside for this period (null = not deducted from budget)
  savingsEntries: SavingsEntry[]; // individual savings entries for this period
  shortLabel: string; // e.g. "Nov 28 – Dec 27" or "Dec 28 – today"
  label: string; // e.g. "Nov 28, 2026 – Dec 27, 2026" or "Dec 28, 2026 – ongoing"
};

/**
 * Build contiguous, non-overlapping budget periods from recorded payday dates.
 * Each period runs from its payday (inclusive) until the next payday (exclusive),
 * i.e. through the day before the next payday. The latest period is open-ended
 * until the next payday is logged. A period whose next payday is in the future is
 * still open (`isOpen`), and its `endDate` is clamped to today for expense queries.
 */
export function buildBudgetPeriods(
  paydays: Payday[],
  defaultSalary: number,
  todayStr: string
): BudgetPeriod[] {
  const sorted = [...paydays]
    .filter((p) => isValidISODate(p.date))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  // Deduplicate by date defensively (DB also enforces UNIQUE(date)).
  const unique: Payday[] = [];
  for (const p of sorted) {
    if (unique.length === 0 || unique[unique.length - 1].date !== p.date) {
      unique.push(p);
    }
  }

  return unique.map((p, i) => {
    const next = unique[i + 1] ?? null;
    const scheduledEnd = next ? addDaysISO(next.date, -1) : null;
    const isOpen = scheduledEnd === null || scheduledEnd >= todayStr;
    const endDate = scheduledEnd !== null && scheduledEnd < todayStr ? scheduledEnd : todayStr;
    const queryEnd = endDate < p.date ? p.date : endDate;
    const isCurrent = todayStr >= p.date && (next === null || todayStr < next.date);
    const days = next ? diffDaysISO(p.date, next.date) : null;
    const startYear = Number(p.date.slice(0, 4));
    const endYear = Number(queryEnd.slice(0, 4));
    const shortStart = formatShort(p.date);
    const shortEnd = formatShort(queryEnd);

    return {
      key: p.date,
      paydayId: p.id,
      startDate: p.date,
      endDate: queryEnd,
      nextPayday: next?.date ?? null,
      isOpen,
      isCurrent,
      days,
      salary: p.salary !== null && p.salary !== undefined ? Number(p.salary) : defaultSalary,
      hasCustomSalary: p.salary !== null && p.salary !== undefined,
      savingsEntries: p.savingsEntries ?? [],
      savingsPutAside:
        p.savingsEntries && p.savingsEntries.length > 0
          ? p.savingsEntries.reduce((sum, entry) => sum + Number(entry.amount), 0)
          : p.savingsPutAside !== null && p.savingsPutAside !== undefined
            ? Number(p.savingsPutAside)
            : null,
      shortLabel: isOpen ? `${shortStart} – today` : `${shortStart} – ${shortEnd}`,
      label: isOpen
        ? `${formatShort(p.date, true)} – today`
        : startYear !== endYear
          ? `${formatShort(p.date, true)} – ${formatShort(queryEnd, true)}`
          : `${shortStart} – ${formatShort(queryEnd, true)}`,
    };
  });
}

/** Index of the period containing today (or the latest period if none matches). */
export function findCurrentPeriodIndex(periods: BudgetPeriod[]): number {
  if (periods.length === 0) return -1;
  const idx = periods.findIndex((p) => p.isCurrent);
  return idx >= 0 ? idx : periods.length - 1;
}
