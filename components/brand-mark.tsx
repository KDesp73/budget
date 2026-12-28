import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  iconClassName,
}: {
  className?: string;
  iconClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("size-5", iconClassName)}
      >
        <path d="M17.4 7.6A5.8 5.8 0 1 0 17.4 16.4" />
        <path d="M5.6 10.6h8.2" />
        <path d="M5.6 13.4h7.2" />
      </svg>
    </div>
  );
}
