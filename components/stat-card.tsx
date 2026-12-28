import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ICON_TINTS: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  amber: "bg-amber-500/14 text-amber-600 dark:text-amber-300",
  sky: "bg-sky-500/12 text-sky-600 dark:text-sky-300",
  rose: "bg-destructive/12 text-destructive",
  emerald: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
};

export default function StatCard({
  label,
  value,
  icon: Icon,
  tint = "primary",
  valueClassName,
  children,
  className,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tint?: keyof typeof ICON_TINTS | string;
  valueClassName?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("gap-3", className)}>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground sm:text-[13px]">{label}</span>
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-xl",
              ICON_TINTS[tint] ?? tint
            )}
          >
            <Icon className="size-4" />
          </span>
        </div>
        <p className={cn("text-lg font-bold tracking-tight tnum min-[380px]:text-xl sm:text-2xl", valueClassName)}>
          {value}
        </p>
        {children}
      </CardContent>
    </Card>
  );
}
