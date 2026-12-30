"use server";

import { db } from "@/db/index";
import { verifySession } from "@/lib/dal";
import { revalidatePath } from "next/cache";
import { applySalaryToCurrentAndFuture } from "@/lib/paydays";
import {
  parseStoredCategories,
  validateAndNormalizeCategories,
  type CategoryDef,
} from "@/lib/categories";

export type Settings = {
  monthlySalary: number; // default salary applied to new paydays
  savingsPercentage: number;
  dailyGoal: number;
  quickItems: string[];
  quickAmounts: number[];
  categoryBudgets: Record<string, number>;
  categories: CategoryDef[];
};

const UPSERT_SETTING =
  "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value";

async function readStoredCategories(): Promise<CategoryDef[]> {
  const result = await db.execute("SELECT value FROM settings WHERE key = 'categories'");
  const value = result.rows[0]?.value;
  return parseStoredCategories(typeof value === "string" ? value : undefined);
}

export async function getCategoryDefs(): Promise<CategoryDef[]> {
  await verifySession();
  return readStoredCategories();
}

const DEFAULT_QUICK_ITEMS = ["Coffee", "Lunch", "Dinner", "Transport", "Snack", "Groceries"];
const DEFAULT_QUICK_AMOUNTS = [5, 10, 20, 50];

export async function getSettings(): Promise<Settings> {
  await verifySession();

  const rows = await db.execute(
    "SELECT key, value FROM settings WHERE key IN ('monthly_salary', 'savings_percentage', 'daily_goal', 'quick_items', 'quick_amounts', 'category_budgets', 'categories')"
  );

  const map = new Map(rows.rows.map((r: Record<string, unknown>) => [r.key as string, r.value as string]));

  return {
    monthlySalary: map.has("monthly_salary") ? Number(map.get("monthly_salary")) : 0,
    savingsPercentage: map.has("savings_percentage") ? Number(map.get("savings_percentage")) : 0,
    dailyGoal: map.has("daily_goal") ? Number(map.get("daily_goal")) : 0,
    quickItems: map.has("quick_items") ? JSON.parse(map.get("quick_items")!) : DEFAULT_QUICK_ITEMS,
    quickAmounts: map.has("quick_amounts") ? JSON.parse(map.get("quick_amounts")!) : DEFAULT_QUICK_AMOUNTS,
    categoryBudgets: map.has("category_budgets") ? JSON.parse(map.get("category_budgets")!) : {},
    categories: parseStoredCategories(map.get("categories")),
  };
}

export async function saveSettings(_prevState: unknown, formData: FormData) {
  await verifySession();

  const salary = Number(formData.get("monthly_salary"));
  const percentage = Number(formData.get("savings_percentage"));
  const dailyGoal = Number(formData.get("daily_goal"));

  if (!Number.isFinite(salary) || salary < 0 || !Number.isFinite(percentage) || percentage < 0 || percentage > 100 || !Number.isFinite(dailyGoal) || dailyGoal < 0) {
    return { success: false, error: "Enter valid budget numbers (salary and daily goal ≥ 0, savings between 0 and 100)." };
  }

  const prevRes = await db.execute(
    "SELECT value FROM settings WHERE key = 'monthly_salary'"
  );
  const previousSalary = Number(prevRes.rows[0]?.value ?? 0);

  const upsert = "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value";

  await db.execute(upsert, ["monthly_salary", String(salary)]);
  await db.execute(upsert, ["savings_percentage", String(percentage)]);
  await db.execute(upsert, ["daily_goal", String(dailyGoal)]);

  if (Number.isFinite(salary) && salary !== previousSalary) {
    await applySalaryToCurrentAndFuture(salary);
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/settings");

  return { success: true, error: undefined };
}

export async function saveQuickItems(items: string[]) {
  await verifySession();

  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('quick_items', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [JSON.stringify(items)]
  );

  revalidatePath("/");
  revalidatePath("/settings");

  return { success: true };
}

export async function saveQuickAmounts(amounts: number[]) {
  await verifySession();

  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('quick_amounts', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [JSON.stringify(amounts)]
  );

  revalidatePath("/");
  revalidatePath("/settings");

  return { success: true };
}

export async function saveCategoryBudgets(budgets: Record<string, number>) {
  await verifySession();

  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('category_budgets', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [JSON.stringify(budgets)]
  );

  revalidatePath("/dashboard");
  revalidatePath("/settings");

  return { success: true };
}

export async function saveCategories(
  categories: CategoryDef[]
): Promise<{ success: boolean; error?: string }> {
  await verifySession();

  const validated = validateAndNormalizeCategories(categories);
  if (!validated.ok) {
    return { success: false, error: validated.error };
  }
  const next = validated.categories;

  // Compare with the previous definitions so a rename can carry its budget along.
  const previous = await readStoredCategories();
  const previousById = new Map(previous.map((c) => [c.id, c]));

  await db.execute(UPSERT_SETTING, ["categories", JSON.stringify(next)]);

  const budgetRes = await db.execute("SELECT value FROM settings WHERE key = 'category_budgets'");
  let budgets: Record<string, number> | null = null;
  if (typeof budgetRes.rows[0]?.value === "string") {
    try {
      const parsed = JSON.parse(budgetRes.rows[0].value as string);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        budgets = parsed as Record<string, number>;
      }
    } catch {}
  }

  if (budgets) {
    let changed = false;
    for (const category of next) {
      const old = previousById.get(category.id);
      if (!old || old.name === category.name) continue;
      if (
        Object.prototype.hasOwnProperty.call(budgets, old.name) &&
        !Object.prototype.hasOwnProperty.call(budgets, category.name)
      ) {
        budgets[category.name] = budgets[old.name];
        delete budgets[old.name];
        changed = true;
      }
    }
    if (changed) {
      await db.execute(UPSERT_SETTING, ["category_budgets", JSON.stringify(budgets)]);
    }
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  revalidatePath("/history");

  return { success: true };
}
