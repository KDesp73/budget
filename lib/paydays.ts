import { db } from "@/db/index";
import {
  clampDayOfMonth,
  isValidISODate,
  type Payday,
} from "@/lib/budget";
import { todayInputDate } from "@/lib/format";

let readyPromise: Promise<void> | null = null;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Create the paydays table if needed and perform a one-time seed of historical
 * paydays from the legacy payday_day setting so existing periods keep their dates.
 * Controlled by settings.paydays_seeded so user deletions never re-trigger seeding.
 */
export function ensurePaydaysReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = initializePaydays().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

async function initializePaydays(): Promise<void> {
  await db.execute(`CREATE TABLE IF NOT EXISTS paydays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    salary REAL,
    savings_put_aside REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  try {
    await db.execute("ALTER TABLE paydays ADD COLUMN savings_put_aside REAL");
  } catch {
    // Column already exists.
  }

  await db.execute(`CREATE TABLE IF NOT EXISTS savings_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payday_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await db.execute(
    "CREATE INDEX IF NOT EXISTS idx_savings_entries_payday_id ON savings_entries (payday_id)"
  );

  // Migrate legacy single-value savings into the entries table once.
  await db.execute(`INSERT INTO savings_entries (payday_id, amount)
    SELECT id, savings_put_aside FROM paydays
    WHERE savings_put_aside IS NOT NULL AND savings_put_aside > 0
      AND id NOT IN (SELECT DISTINCT payday_id FROM savings_entries)`);
  await db.execute("UPDATE paydays SET savings_put_aside = NULL WHERE savings_put_aside IS NOT NULL");

  const flagRes = await db.execute(
    "SELECT value FROM settings WHERE key = 'paydays_seeded'"
  );
  if (flagRes.rows.length > 0) return;

  const sRes = await db.execute(
    "SELECT key, value FROM settings WHERE key IN ('payday_day', 'monthly_salary')"
  );
  const sMap = new Map(
    sRes.rows.map((r) => [String(r.key), String(r.value)])
  );
  const legacyPaydayDay = Math.min(
    31,
    Math.max(1, Number(sMap.get("payday_day") ?? "28") || 28)
  );
  const defaultSalary = Number(sMap.get("monthly_salary") ?? "0") || 0;

  const minRes = await db.execute(
    "SELECT MIN(date) AS min_date FROM expenses WHERE type = 'daily' AND date IS NOT NULL AND date != ''"
  );
  const minDate = minRes.rows[0]?.min_date ? String(minRes.rows[0].min_date) : null;

  const todayStr = todayInputDate();
  const now = new Date();
  let startYear = now.getFullYear();
  let startMonth = now.getMonth() + 1;

  if (minDate && isValidISODate(minDate.slice(0, 10))) {
    const [ey, em] = minDate.slice(0, 10).split("-").map(Number);
    startYear = em === 1 ? ey - 1 : ey;
    startMonth = em === 1 ? 12 : em - 1;
  } else if (startMonth === 1) {
    startYear -= 1;
    startMonth = 12;
  } else {
    startMonth -= 1;
  }

  const endYear = now.getFullYear();
  const endMonth = now.getMonth() + 1;

  const toInsert: { date: string; salary: number }[] = [];
  let y = startYear;
  let m = startMonth;
  let guard = 0;
  while ((y < endYear || (y === endYear && m <= endMonth)) && guard < 600) {
    guard++;
    const day = clampDayOfMonth(y, m, legacyPaydayDay);
    const iso = `${y}-${pad(m)}-${pad(day)}`;
    if (iso <= todayStr) {
      toInsert.push({ date: iso, salary: defaultSalary });
    }
    if (m === 12) {
      y += 1;
      m = 1;
    } else {
      m += 1;
    }
  }

  for (const row of toInsert) {
    await db.execute(
      "INSERT OR IGNORE INTO paydays (date, salary) VALUES (?, ?)",
      [row.date, row.salary]
    );
  }

  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('paydays_seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'"
  );
}

export async function getPaydayRows(): Promise<Payday[]> {
  await ensurePaydaysReady();
  const [res, entriesRes] = await Promise.all([
    db.execute("SELECT id, date, salary FROM paydays ORDER BY date ASC"),
    db.execute(
      "SELECT id, payday_id, amount, created_at FROM savings_entries ORDER BY created_at ASC, id ASC"
    ),
  ]);

  const entriesByPayday = new Map<number, { id: number; amount: number; createdAt: string }[]>();
  for (const row of entriesRes.rows) {
    const paydayId = Number(row.payday_id);
    const list = entriesByPayday.get(paydayId) ?? [];
    list.push({
      id: Number(row.id),
      amount: Number(row.amount),
      createdAt: String(row.created_at),
    });
    entriesByPayday.set(paydayId, list);
  }

  return res.rows.map((r) => {
    const id = Number(r.id);
    const entries = entriesByPayday.get(id) ?? [];
    return {
      id,
      date: String(r.date),
      salary: r.salary === null || r.salary === undefined ? null : Number(r.salary),
      savingsEntries: entries,
      savingsPutAside:
        entries.length > 0
          ? entries.reduce((sum, entry) => sum + entry.amount, 0)
          : null,
    };
  });
}

export async function getDefaultSalary(): Promise<number> {
  const res = await db.execute(
    "SELECT value FROM settings WHERE key = 'monthly_salary'"
  );
  return Number(res.rows[0]?.value ?? 0) || 0;
}

export async function upsertDefaultSalary(salary: number): Promise<void> {
  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('monthly_salary', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [String(salary)]
  );
}

/**
 * Apply a new default salary to the current period (and any future periods),
 * leaving strictly past periods at their snapshotted salaries.
 */
export async function applySalaryToCurrentAndFuture(
  newSalary: number,
  todayStr: string = todayInputDate()
): Promise<void> {
  await ensurePaydaysReady();
  const paydays = await getPaydayRows();
  const pastOrToday = paydays.filter((p) => p.date <= todayStr);
  if (pastOrToday.length > 0) {
    const currentStart = pastOrToday[pastOrToday.length - 1].date;
    await db.execute("UPDATE paydays SET salary = ? WHERE date >= ?", [
      newSalary,
      currentStart,
    ]);
  } else {
    await db.execute("UPDATE paydays SET salary = ? WHERE date > ?", [
      newSalary,
      todayStr,
    ]);
  }
}
