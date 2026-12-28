"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { LayoutDashboard, History, Settings, Receipt, Plus } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Log", icon: Receipt },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();

  const prefetch = useCallback(
    (href: string) => {
      router.prefetch(href);
    },
    [router]
  );

  return (
    <>
      {/* Mobile top bar */}
      <header
        className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl md:hidden"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
            aria-label="Budget home"
          >
            <BrandMark className="size-8 rounded-[10px]" iconClassName="size-4" />
            <span className="text-[17px] font-bold tracking-tight">budget</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {/* Desktop header */}
      <header className="sticky top-0 z-40 hidden border-b border-border/60 bg-background/80 backdrop-blur-xl md:block">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
          >
            <BrandMark />
            <span className="text-xl font-bold tracking-tight">budget</span>
          </Link>

          <nav className="flex items-center gap-1 rounded-2xl border border-border/50 bg-muted/45 p-1" aria-label="Main navigation">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={true}
                  onMouseEnter={() => prefetch(href)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-all",
                    active
                      ? "bg-card text-foreground shadow-xs ring-1 ring-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4",
                      active ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {pathname !== "/" && (
              <Link
                href="/"
                prefetch={true}
                className={cn(buttonVariants({ size: "sm" }), "h-10 px-4 text-sm")}
              >
                <Plus className="size-4" />
                Log expense
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
