/** Parse YYYY-MM-DD as a local calendar date (avoids UTC-midnight day shifts). */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return new Date(dateStr);
  return new Date(y, m - 1, d);
}

export function formatLocalDate(
  dateStr: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
): string {
  if (!dateStr) return "";
  // Fixed locale keeps SSR (server locale) and client hydration identical.
  return parseLocalDate(dateStr).toLocaleDateString("en-US", options);
}

/** Today's date as YYYY-MM-DD in the user's local timezone. */
export function todayInputDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
