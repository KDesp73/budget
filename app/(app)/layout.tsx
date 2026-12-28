import { verifySession } from "@/lib/dal";
import AppHeader from "./app-header";
import BottomNav from "./bottom-nav";
import { ConfirmProvider } from "@/components/confirm-dialog";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await verifySession();

  return (
    <div className="flex flex-1 flex-col bg-[image:var(--hero-glow)] bg-[length:100%_32rem] bg-top bg-no-repeat">
      <AppHeader />

      <main className="flex flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6">
        <ConfirmProvider>{children}</ConfirmProvider>
      </main>

      <BottomNav />
    </div>
  );
}
