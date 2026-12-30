import { createClient } from "@libsql/client";

async function main() {
  const db = createClient({
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN!,
  });

  await db.execute(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`);

  await db.execute(`CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    type TEXT NOT NULL DEFAULT 'daily',
    date TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  try {
    await db.execute("ALTER TABLE expenses ADD COLUMN type TEXT NOT NULL DEFAULT 'daily'");
  } catch {}

  try {
    await db.execute("ALTER TABLE expenses ADD COLUMN date TEXT");
  } catch {}

  await db.execute(`CREATE TABLE IF NOT EXISTS paydays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    salary REAL,
    savings_put_aside REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  try {
    await db.execute("ALTER TABLE paydays ADD COLUMN savings_put_aside REAL");
  } catch {}

  await db.execute(`CREATE TABLE IF NOT EXISTS savings_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payday_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await db.execute(
    "CREATE INDEX IF NOT EXISTS idx_savings_entries_payday_id ON savings_entries (payday_id)"
  );

  await db.execute(`INSERT INTO savings_entries (payday_id, amount)
    SELECT id, savings_put_aside FROM paydays
    WHERE savings_put_aside IS NOT NULL AND savings_put_aside > 0
      AND id NOT IN (SELECT DISTINCT payday_id FROM savings_entries)`);
  await db.execute("UPDATE paydays SET savings_put_aside = NULL WHERE savings_put_aside IS NOT NULL");

  console.log("Database setup complete");
}

main();
