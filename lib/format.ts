import {
  Coffee,
  Utensils,
  Car,
  ShoppingBag,
  Home,
  Zap,
  HeartPulse,
  Film,
  Dumbbell,
  Wifi,
  Fuel,
  Flame,
  ShoppingBasket,
  Tag,
  type LucideIcon,
} from "lucide-react";

/** Parse YYYY-MM-DD as a local calendar date (avoids UTC-midnight day shifts). */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return new Date(dateStr);
  return new Date(y, m - 1, d);
}

export function formatLocalDate(
  dateStr: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
): string {
  if (!dateStr) return "";
  // Fixed locale keeps SSR (server locale) and client hydration identical.
  return parseLocalDate(dateStr).toLocaleDateString("en-US", options);
}

/** Today's date as YYYY-MM-DD in the user's local timezone. */
export function todayInputDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

type CategoryMeta = {
  Icon: LucideIcon;
  tint: string;
};

const TINTS = [
  "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  "bg-teal-500/12 text-teal-700 dark:text-teal-300",
];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function getCategoryMeta(name: string): CategoryMeta {
  const n = name.toLowerCase();
  const tint = TINTS[hashString(name.trim()) % TINTS.length];

  if (n.includes("coffee") || n.includes("cafe") || n.includes("espresso")) {
    return { Icon: Coffee, tint: "bg-amber-500/14 text-amber-700 dark:text-amber-300" };
  }
  // Heating / natural gas for heating — must precede Food, since "heating" contains "eat".
  if (/\bheat/.test(n) || n.includes("boiler") || n.includes("furnace") || n.includes("natural gas")) {
    return { Icon: Flame, tint: "bg-orange-500/12 text-orange-700 dark:text-orange-300" };
  }
  // Match "eat" only at a word start (eat, eating) so "heating", "wheat", "repeat" are not Food.
  if (n.includes("lunch") || n.includes("dinner") || n.includes("food") || n.includes("restaurant") || n.includes("meat") || /\beat/.test(n)) {
    return { Icon: Utensils, tint: "bg-orange-500/12 text-orange-700 dark:text-orange-300" };
  }
  if (n.includes("grocer") || n.includes("supermarket")) {
    return { Icon: ShoppingBasket, tint: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" };
  }
  if (n.includes("snack") || n.includes("bakery") || n.includes("sweet")) {
    return { Icon: Coffee, tint };
  }
  if (n.includes("fuel") || n.includes("petrol") || n.includes("gas")) {
    return { Icon: Fuel, tint: "bg-amber-500/14 text-amber-700 dark:text-amber-300" };
  }
  if (n.includes("transport") || n.includes("car") || n.includes("bus") || n.includes("uber") || n.includes("taxi") || n.includes("metro") || n.includes("parking")) {
    return { Icon: Car, tint: "bg-sky-500/12 text-sky-700 dark:text-sky-300" };
  }
  if (n.includes("rent") || n.includes("home") || n.includes("house") || n.includes("mortgage")) {
    return { Icon: Home, tint: "bg-violet-500/12 text-violet-700 dark:text-violet-300" };
  }
  if (n.includes("internet") || n.includes("wifi") || n.includes("phone") || n.includes("mobile")) {
    return { Icon: Wifi, tint: "bg-sky-500/12 text-sky-700 dark:text-sky-300" };
  }
  if (n.includes("electric") || n.includes("bill") || n.includes("utilit") || n.includes("power") || n.includes("subscription")) {
    return { Icon: Zap, tint: "bg-amber-500/14 text-amber-700 dark:text-amber-300" };
  }
  if (n.includes("gym") || n.includes("fitness") || n.includes("sport")) {
    return { Icon: Dumbbell, tint: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" };
  }
  if (n.includes("health") || n.includes("pharm") || n.includes("doctor") || n.includes("med")) {
    return { Icon: HeartPulse, tint: "bg-rose-500/12 text-rose-700 dark:text-rose-300" };
  }
  if (n.includes("movie") || n.includes("cinema") || n.includes("netflix") || n.includes("fun") || n.includes("game")) {
    return { Icon: Film, tint: "bg-violet-500/12 text-violet-700 dark:text-violet-300" };
  }
  if (n.includes("shop") || n.includes("clothes") || n.includes("amazon")) {
    return { Icon: ShoppingBag, tint: "bg-pink-500/12 text-pink-700 dark:text-pink-300" };
  }

  return { Icon: Tag, tint };
}
