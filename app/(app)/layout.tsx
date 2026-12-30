import { verifySession } from "@/lib/dal";
import AppHeader from "./app-header";
import BottomNav from "./bottom-nav";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { CategoriesProvider } from "@/components/categories-provider";
import { getCategoryDefs } from "@/app/actions/settings";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [, categories] = await Promise.all([verifySession(), getCategoryDefs()]);

  return (
    <div className="flex flex-1 flex-col bg-[image:var(--hero-glow)] bg-[length:100%_32rem] bg-top bg-no-repeat">
      <AppHeader />

      <main className="flex flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6">
        <CategoriesProvider initialCategories={categories}>
          <ConfirmProvider>{children}</ConfirmProvider>
        </CategoriesProvider>
      </main>

      <BottomNav />
    </div>
  );
}
