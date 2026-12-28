import { verifySession } from "@/lib/dal";
import { getExpenses, getRecentExpenses, getCategories } from "@/app/actions/expenses";
import { getSettings } from "@/app/actions/settings";
import { loadPeriodDashboardData } from "@/lib/dashboard-period";
import DashboardClient from "./dashboard-client";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  await verifySession();

  const settings = await getSettings();
  const [bundle, monthlyExpenses, recentExpenses, categories] = await Promise.all([
    loadPeriodDashboardData(null),
    getExpenses("monthly"),
    getRecentExpenses(10),
    getCategories(),
  ]);

  return (
    <DashboardClient
      initialBundle={bundle}
      initialSettings={settings}
      initialMonthly={monthlyExpenses}
      initialRecentExpenses={recentExpenses}
      initialCategories={categories}
    />
  );
}
