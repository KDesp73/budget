import {
  Briefcase,
  Car,
  Coffee,
  Cookie,
  CreditCard,
  Dumbbell,
  Film,
  Flame,
  Fuel,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Music,
  PawPrint,
  PiggyBank,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
  Wifi,
  Wrench,
  Zap,
  BookOpen,
  Droplet,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_COLOR_KEYS = [
  "emerald",
  "teal",
  "sky",
  "violet",
  "pink",
  "rose",
  "red",
  "orange",
  "amber",
  "slate",
] as const;

export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

export const CATEGORY_COLORS: Record<
  CategoryColorKey,
  { label: string; tint: string; swatch: string; hex: string }
> = {
  emerald: {
    label: "Emerald",
    tint: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    swatch: "bg-emerald-500",
    hex: "#10b981",
  },
  teal: {
    label: "Teal",
    tint: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
    swatch: "bg-teal-500",
    hex: "#14b8a6",
  },
  sky: {
    label: "Sky",
    tint: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    swatch: "bg-sky-500",
    hex: "#0ea5e9",
  },
  violet: {
    label: "Violet",
    tint: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    swatch: "bg-violet-500",
    hex: "#8b5cf6",
  },
  pink: {
    label: "Pink",
    tint: "bg-pink-500/12 text-pink-700 dark:text-pink-300",
    swatch: "bg-pink-500",
    hex: "#ec4899",
  },
  rose: {
    label: "Rose",
    tint: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
    swatch: "bg-rose-500",
    hex: "#f43f5e",
  },
  red: {
    label: "Red",
    tint: "bg-red-500/12 text-red-700 dark:text-red-300",
    swatch: "bg-red-500",
    hex: "#ef4444",
  },
  orange: {
    label: "Orange",
    tint: "bg-orange-500/12 text-orange-700 dark:text-orange-300",
    swatch: "bg-orange-500",
    hex: "#f97316",
  },
  amber: {
    label: "Amber",
    tint: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    swatch: "bg-amber-500",
    hex: "#f59e0b",
  },
  slate: {
    label: "Slate",
    tint: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
    swatch: "bg-slate-500",
    hex: "#64748b",
  },
};

export const CATEGORY_ICON_KEYS = [
  "tag",
  "coffee",
  "utensils",
  "cookie",
  "basket",
  "flame",
  "fuel",
  "car",
  "home",
  "zap",
  "droplet",
  "wifi",
  "smartphone",
  "heart-pulse",
  "dumbbell",
  "film",
  "gamepad",
  "music",
  "book",
  "gift",
  "plane",
  "paw",
  "shirt",
  "wrench",
  "credit-card",
  "sparkles",
  "piggy-bank",
  "briefcase",
  "shopping-bag",
  "receipt",
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const CATEGORY_ICONS: Record<CategoryIconKey, { Icon: LucideIcon; label: string }> = {
  tag: { Icon: Tag, label: "Tag" },
  coffee: { Icon: Coffee, label: "Coffee" },
  utensils: { Icon: Utensils, label: "Food" },
  cookie: { Icon: Cookie, label: "Cookie" },
  basket: { Icon: ShoppingBasket, label: "Basket" },
  flame: { Icon: Flame, label: "Flame" },
  fuel: { Icon: Fuel, label: "Fuel" },
  car: { Icon: Car, label: "Car" },
  home: { Icon: Home, label: "Home" },
  zap: { Icon: Zap, label: "Electricity" },
  droplet: { Icon: Droplet, label: "Water" },
  wifi: { Icon: Wifi, label: "Wi-Fi" },
  smartphone: { Icon: Smartphone, label: "Phone" },
  "heart-pulse": { Icon: HeartPulse, label: "Health" },
  dumbbell: { Icon: Dumbbell, label: "Fitness" },
  film: { Icon: Film, label: "Movie" },
  gamepad: { Icon: Gamepad2, label: "Games" },
  music: { Icon: Music, label: "Music" },
  book: { Icon: BookOpen, label: "Book" },
  gift: { Icon: Gift, label: "Gift" },
  plane: { Icon: Plane, label: "Travel" },
  paw: { Icon: PawPrint, label: "Pets" },
  shirt: { Icon: Shirt, label: "Clothes" },
  wrench: { Icon: Wrench, label: "Repairs" },
  "credit-card": { Icon: CreditCard, label: "Card" },
  sparkles: { Icon: Sparkles, label: "Sparkles" },
  "piggy-bank": { Icon: PiggyBank, label: "Savings" },
  briefcase: { Icon: Briefcase, label: "Work" },
  "shopping-bag": { Icon: ShoppingBag, label: "Shopping" },
  receipt: { Icon: Receipt, label: "Receipt" },
};

export type CategoryDef = {
  id: string;
  name: string;
  icon: CategoryIconKey;
  color: CategoryColorKey;
  rules: string[];
};

export type ResolvedCategory = {
  /** Category name when matched, otherwise the original expense name. */
  label: string;
  matched: boolean;
  categoryId: string | null;
  iconKey: CategoryIconKey;
  colorKey: CategoryColorKey;
  Icon: LucideIcon;
  tint: string;
  colorHex: string;
};

export const DEFAULT_CATEGORIES: CategoryDef[] = [
  { id: "coffee", name: "Coffee", icon: "coffee", color: "amber", rules: ["coffee", "cafe", "café", "espresso"] },
  { id: "heating", name: "Heating", icon: "flame", color: "red", rules: ["heat", "boiler", "furnace", "natural gas"] },
  { id: "food", name: "Food", icon: "utensils", color: "orange", rules: ["lunch", "dinner", "food", "restaurant", "meat", "eat", "breakfast", "brunch"] },
  { id: "groceries", name: "Groceries", icon: "basket", color: "emerald", rules: ["grocer", "supermarket"] },
  { id: "snacks", name: "Snacks", icon: "cookie", color: "pink", rules: ["snack", "bakery", "sweet"] },
  { id: "fuel", name: "Fuel", icon: "fuel", color: "amber", rules: ["fuel", "petrol", "gas"] },
  { id: "transport", name: "Transport", icon: "car", color: "sky", rules: ["transport", "car", "bus", "uber", "taxi", "metro", "parking", "kteo"] },
  { id: "home", name: "Home", icon: "home", color: "violet", rules: ["rent", "home", "house", "mortgage"] },
  { id: "phone-internet", name: "Phone & Internet", icon: "wifi", color: "teal", rules: ["internet", "wifi", "phone", "mobile"] },
  { id: "utilities", name: "Utilities", icon: "zap", color: "amber", rules: ["electric", "bill", "utilit", "power", "subscription"] },
  { id: "fitness", name: "Fitness", icon: "dumbbell", color: "emerald", rules: ["gym", "fitness", "sport"] },
  { id: "health", name: "Health", icon: "heart-pulse", color: "rose", rules: ["health", "pharm", "doctor", "med"] },
  { id: "entertainment", name: "Entertainment", icon: "film", color: "violet", rules: ["movie", "cinema", "netflix", "fun", "game", "concert", "ticket"] },
  { id: "shopping", name: "Shopping", icon: "shopping-bag", color: "pink", rules: ["shop", "clothes", "amazon"] },
  { id: "gifts", name: "Gifts", icon: "gift", color: "rose", rules: ["gift", "present"] },
  { id: "books", name: "Books", icon: "book", color: "teal", rules: ["book", "kindle"] },
];

function cloneDefaults(): CategoryDef[] {
  return DEFAULT_CATEGORIES.map((c) => ({ ...c, rules: [...c.rules] }));
}

export function isCategoryIconKey(v: unknown): v is CategoryIconKey {
  return typeof v === "string" && (CATEGORY_ICON_KEYS as readonly string[]).includes(v);
}

export function isCategoryColorKey(v: unknown): v is CategoryColorKey {
  return typeof v === "string" && (CATEGORY_COLOR_KEYS as readonly string[]).includes(v);
}

/** Split a comma/newline separated formula string into clean keyword rules. */
export function parseFormula(input: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of input.split(/[,\n]/)) {
    const rule = part.trim().slice(0, 40);
    if (!rule) continue;
    const key = rule.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(rule);
    if (out.length >= 30) break;
  }
  return out;
}

export function formatFormula(rules: string[]): string {
  return rules.join(", ");
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Match an expense name against one formula rule (case-insensitive).
 * - Plain keywords match at the start of a word: "eat" matches "eat" / "eating" but not "heating".
 * - `*` is a wildcard for any characters: "*coffee*" matches anywhere, "gas*" matches names starting with gas.
 */
export function ruleMatches(name: string, rule: string): boolean {
  const n = name.trim().toLowerCase();
  const r = rule.trim().toLowerCase();
  if (!n || !r) return false;
  if (r.includes("*")) {
    const pattern = "^" + r.split("*").map(escapeRegExp).join(".*") + "$";
    return new RegExp(pattern, "u").test(n);
  }
  const pattern = `(^|[^\\p{L}\\p{N}])${escapeRegExp(r)}`;
  return new RegExp(pattern, "u").test(n);
}

/** A category matches its own name plus any of its custom formula rules. */
export function matchesCategory(name: string, category: CategoryDef): boolean {
  if (ruleMatches(name, category.name)) return true;
  return category.rules.some((rule) => ruleMatches(name, rule));
}

/**
 * Resolve an expense name to its category (first matching category wins) and visuals.
 * Unmatched names keep their own label and fall back to a neutral tag icon.
 */
export function resolveCategory(
  name: string,
  categories: CategoryDef[] = DEFAULT_CATEGORIES
): ResolvedCategory {
  for (const category of categories) {
    if (matchesCategory(name, category)) {
      const color = CATEGORY_COLORS[category.color] ?? CATEGORY_COLORS.slate;
      const icon = CATEGORY_ICONS[category.icon] ?? CATEGORY_ICONS.tag;
      return {
        label: category.name,
        matched: true,
        categoryId: category.id,
        iconKey: category.icon,
        colorKey: category.color,
        Icon: icon.Icon,
        tint: color.tint,
        colorHex: color.hex,
      };
    }
  }
  const fallback = CATEGORY_COLORS.slate;
  return {
    label: name,
    matched: false,
    categoryId: null,
    iconKey: "tag",
    colorKey: "slate",
    Icon: CATEGORY_ICONS.tag.Icon,
    tint: fallback.tint,
    colorHex: fallback.hex,
  };
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "category"
  );
}

export function makeCategoryId(name: string, existingIds: Set<string>): string {
  const base = slugify(name);
  let id = base;
  let i = 2;
  while (existingIds.has(id)) {
    id = `${base}-${i}`;
    i++;
  }
  return id;
}

export function validateAndNormalizeCategories(
  raw: unknown
):
  | { ok: true; categories: CategoryDef[] }
  | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: "Invalid categories data." };
  if (raw.length > 100) return { ok: false, error: "Too many categories (maximum 100)." };

  const out: CategoryDef[] = [];
  const seenNames = new Set<string>();
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "Invalid category entry." };
    }
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!name) return { ok: false, error: "Category name is required." };
    if (name.length > 40) return { ok: false, error: `Category name "${name.slice(0, 20)}…" is too long (max 40).` };
    const nameKey = name.toLowerCase();
    if (seenNames.has(nameKey)) {
      return { ok: false, error: `A category named "${name}" already exists.` };
    }
    seenNames.add(nameKey);

    const icon = isCategoryIconKey(obj.icon) ? obj.icon : "tag";
    const color = isCategoryColorKey(obj.color) ? obj.color : "slate";

    let rules: string[] = [];
    if (Array.isArray(obj.rules)) {
      rules = parseFormula(
        obj.rules.filter((r): r is string => typeof r === "string").join(",")
      );
    } else if (typeof obj.rules === "string") {
      rules = parseFormula(obj.rules);
    }

    let id = "";
    if (typeof obj.id === "string") {
      id = obj.id.trim().slice(0, 64);
      if (id && seenIds.has(id)) id = "";
    }
    if (!id) id = makeCategoryId(name, seenIds);
    seenIds.add(id);

    out.push({ id, name, icon, color, rules });
  }

  return { ok: true, categories: out };
}

/** Read stored categories from the settings table value (falls back to defaults). */
export function parseStoredCategories(value: string | null | undefined): CategoryDef[] {
  if (value == null) return cloneDefaults();
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return cloneDefaults();
    const res = validateAndNormalizeCategories(parsed);
    return res.ok ? res.categories : cloneDefaults();
  } catch {
    return cloneDefaults();
  }
}

export function getDefaultCategories(): CategoryDef[] {
  return cloneDefaults();
}

/** Backwards-compatible helper for resolving metadata without a provider. */
export function getCategoryMeta(name: string, categories: CategoryDef[] = DEFAULT_CATEGORIES) {
  const resolved = resolveCategory(name, categories);
  return { Icon: resolved.Icon, tint: resolved.tint };
}
