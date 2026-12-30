"use server";

import { db } from "@/db/index";
import { verifySession } from "@/lib/dal";
import { revalidatePath } from "next/cache";
import { buildBudgetPeriods, isValidISODate, type BudgetPeriod } from "@/lib/budget";
import {
  applySalaryToCurrentAndFuture,
  ensurePaydaysReady,
  getDefaultSalary,
  getPaydayRows,
  upsertDefaultSalary,
} from "@/lib/paydays";
import { loadPeriodDashboardData, type PeriodDashboardData } from "@/lib/dashboard-period";
import { formatLocalDate, todayInputDate } from "@/lib/format";

const PATHS = ["/", "/dashboard", "/settings", "/history"];

function revalidateAll() {
  PATHS.forEach((p) => revalidatePath(p));
}

function validDateOrError(date: string): string | null {
  if (!isValidISODate(date)) return "Enter a valid date.";
  const year = Number(date.slice(0, 4));
  if (year < 2000 || year > 2100) return "Enter a date between 2000 and 2100.";
  return null;
}

export async function addPayday(
  date: string,
  salary?: number | null,
  updateDefaultSalary = false
): Promise<{ ok: boolean; error?: string; periodKey?: string }> {
  await verifySession();
  await ensurePaydaysReady();

  const dateError = validDateOrError(date);
  if (dateError) return { ok: false, error: dateError };

  const existing = await db.execute("SELECT id FROM paydays WHERE date = ?", [date]);
  if (existing.rows.length > 0) {
    return {
      ok: false,
      error: `A payday is already logged on ${formatLocalDate(date, { month: "short", day: "numeric", year: "numeric" })}. Edit it in the paydays list instead.`,
    };
  }

  const defaultSalary = await getDefaultSalary();
  const resolvedSalary =
    typeof salary === "number" && Number.isFinite(salary) && salary >= 0
      ? salary
      : defaultSalary;

  await db.execute("INSERT INTO paydays (date, salary) VALUES (?, ?)", [
    date,
    resolvedSalary,
  ]);

  if (updateDefaultSalary && resolvedSalary > 0 && resolvedSalary !== defaultSalary) {
    await upsertDefaultSalary(resolvedSalary);
    await applySalaryToCurrentAndFuture(resolvedSalary, todayInputDate());
  }

  revalidateAll();
  return { ok: true, periodKey: date };
}

export async function updatePayday(
  id: number,
  data: { date?: string; salary?: number | null }
): Promise<{ ok: boolean; error?: string; periodKey?: string }> {
  await verifySession();
  await ensurePaydaysReady();

  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Invalid payday." };

  const existing = await db.execute("SELECT id, date, salary FROM paydays WHERE id = ?", [id]);
  if (existing.rows.length === 0) return { ok: false, error: "Payday not found." };

  const sets: string[] = [];
  const params: (string | number | null)[] = [];

  if (data.date !== undefined) {
    const dateError = validDateOrError(data.date);
    if (dateError) return { ok: false, error: dateError };
    const dup = await db.execute("SELECT id FROM paydays WHERE date = ? AND id != ?", [data.date, id]);
    if (dup.rows.length > 0) {
      return {
        ok: false,
        error: `Another payday is already logged on ${formatLocalDate(data.date, { month: "short", day: "numeric", year: "numeric" })}.`,
      };
    }
    sets.push("date = ?");
    params.push(data.date);
  }

  if (data.salary !== undefined) {
    if (data.salary === null) {
      sets.push("salary = ?");
      params.push(null);
    } else if (typeof data.salary === "number" && Number.isFinite(data.salary) && data.salary > 0) {
      sets.push("salary = ?");
      params.push(data.salary);
    } else {
      return { ok: false, error: "Salary must be greater than 0." };
    }
  }

  if (sets.length > 0) {
    params.push(id);
    await db.execute(`UPDATE paydays SET ${sets.join(", ")} WHERE id = ?`, params);
  }

  revalidateAll();
  const currentRow = await db.execute("SELECT date FROM paydays WHERE id = ?", [id]);
  const periodKey = currentRow.rows[0] ? String(currentRow.rows[0].date) : undefined;
  return { ok: true, periodKey };
}

export async function deletePayday(id: number): Promise<{ ok: boolean; error?: string }> {
  await verifySession();
  await ensurePaydaysReady();

  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Invalid payday." };

  await db.execute("DELETE FROM paydays WHERE id = ?", [id]);
  revalidateAll();
  return { ok: true };
}

function validateSavingsAmount(amount: number): { value?: number; error?: string } {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    return { error: "Enter an amount greater than 0." };
  }
  if (amount > 100_000_000) {
    return { error: "Enter a smaller amount." };
  }
  return { value: Math.round(amount * 100) / 100 };
}

export async function addPeriodSavings(
  paydayId: number,
  amount: number
): Promise<{ ok: boolean; error?: string; periodKey?: string }> {
  await verifySession();
  await ensurePaydaysReady();

  if (!Number.isInteger(paydayId) || paydayId <= 0) {
    return { ok: false, error: "Invalid period." };
  }

  const existing = await db.execute("SELECT id, date FROM paydays WHERE id = ?", [paydayId]);
  if (existing.rows.length === 0) return { ok: false, error: "Payday not found." };

  const { value, error } = validateSavingsAmount(amount);
  if (error || value === undefined) return { ok: false, error: error ?? "Invalid amount." };

  await db.execute("INSERT INTO savings_entries (payday_id, amount) VALUES (?, ?)", [
    paydayId,
    value,
  ]);
  revalidateAll();
  return { ok: true, periodKey: String(existing.rows[0].date) };
}

export async function deletePeriodSavings(
  entryId: number
): Promise<{ ok: boolean; error?: string; periodKey?: string }> {
  await verifySession();
  await ensurePaydaysReady();

  if (!Number.isInteger(entryId) || entryId <= 0) {
    return { ok: false, error: "Invalid savings entry." };
  }

  const existing = await db.execute(
    `SELECT e.id, p.date FROM savings_entries e
     JOIN paydays p ON p.id = e.payday_id
     WHERE e.id = ?`,
    [entryId]
  );
  if (existing.rows.length === 0) return { ok: false, error: "Savings entry not found." };

  await db.execute("DELETE FROM savings_entries WHERE id = ?", [entryId]);
  revalidateAll();
  return { ok: true, periodKey: String(existing.rows[0].date) };
}

export async function clearPeriodSavings(
  paydayId: number
): Promise<{ ok: boolean; error?: string; periodKey?: string }> {
  await verifySession();
  await ensurePaydaysReady();

  if (!Number.isInteger(paydayId) || paydayId <= 0) {
    return { ok: false, error: "Invalid period." };
  }

  const existing = await db.execute("SELECT id, date FROM paydays WHERE id = ?", [paydayId]);
  if (existing.rows.length === 0) return { ok: false, error: "Payday not found." };

  await db.execute("DELETE FROM savings_entries WHERE payday_id = ?", [paydayId]);
  revalidateAll();
  return { ok: true, periodKey: String(existing.rows[0].date) };
}

export async function getPeriodDashboardData(
  selectedKey: string | null
): Promise<PeriodDashboardData> {
  await verifySession();
  return loadPeriodDashboardData(selectedKey);
}

export async function getPaydayTimeline(): Promise<{
  periods: BudgetPeriod[];
  defaultSalary: number;
  todayStr: string;
}> {
  await verifySession();
  const [paydays, defaultSalary] = await Promise.all([getPaydayRows(), getDefaultSalary()]);
  const todayStr = todayInputDate();
  return {
    periods: buildBudgetPeriods(paydays, defaultSalary, todayStr),
    defaultSalary,
    todayStr,
  };
}
