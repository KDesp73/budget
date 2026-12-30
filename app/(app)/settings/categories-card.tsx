"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, Pencil, Plus, RotateCcw, Tags, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useConfirm } from "@/components/confirm-dialog";
import { useCategories } from "@/components/categories-provider";
import { saveCategories } from "@/app/actions/settings";
import {
  CATEGORY_COLORS,
  CATEGORY_COLOR_KEYS,
  CATEGORY_ICONS,
  CATEGORY_ICON_KEYS,
  formatFormula,
  getDefaultCategories,
  parseFormula,
  type CategoryColorKey,
  type CategoryDef,
  type CategoryIconKey,
} from "@/lib/categories";
import { cn } from "@/lib/utils";

type FormulaFieldsProps = {
  idPrefix: string;
  name: string;
  setName: (value: string) => void;
  rulesText: string;
  setRulesText: (value: string) => void;
  icon: CategoryIconKey;
  setIcon: (value: CategoryIconKey) => void;
  color: CategoryColorKey;
  setColor: (value: CategoryColorKey) => void;
  disabled?: boolean;
};

function CategoryFormulaFields({
  idPrefix,
  name,
  setName,
  rulesText,
  setRulesText,
  icon,
  setIcon,
  color,
  setColor,
  disabled,
}: FormulaFieldsProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-name`} className="text-xs font-medium text-muted-foreground">
          Name
        </label>
        <Input
          id={`${idPrefix}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Heating"
          className="h-10"
          disabled={disabled}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-formula`} className="text-xs font-medium text-muted-foreground">
          Match formula
        </label>
        <Input
          id={`${idPrefix}-formula`}
          value={rulesText}
          onChange={(e) => setRulesText(e.target.value)}
          placeholder="e.g. heat, boiler, natural gas"
          aria-describedby={`${idPrefix}-formula-help`}
          className="h-10"
          disabled={disabled}
        />
        <p id={`${idPrefix}-formula-help`} className="text-[11px] leading-relaxed text-muted-foreground">
          Comma-separated keywords. A keyword matches at the start of a word
          (<span className="font-medium text-foreground">heat</span> matches &ldquo;Heating&rdquo;).
          Use <span className="font-mono text-foreground">*</span> to match anywhere
          (<span className="font-mono text-foreground">*coffee*</span>,{" "}
          <span className="font-mono text-foreground">gas*</span>). The category name always matches too.
        </p>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-xs font-medium text-muted-foreground">Icon</legend>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
          {CATEGORY_ICON_KEYS.map((key) => {
            const { Icon, label } = CATEGORY_ICONS[key];
            const selected = icon === key;
            return (
              <button
                key={key}
                type="button"
                aria-label={`${label} icon`}
                aria-pressed={selected}
                title={label}
                disabled={disabled}
                onClick={() => setIcon(key)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-lg border transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-60",
                  selected
                    ? "border-primary bg-accent text-accent-foreground ring-2 ring-primary/20"
                    : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
                )}
              >
                <Icon className="size-4" />
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-1.5">
        <legend className="text-xs font-medium text-muted-foreground">Color</legend>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_COLOR_KEYS.map((key) => {
            const { label, swatch } = CATEGORY_COLORS[key];
            const selected = color === key;
            return (
              <button
                key={key}
                type="button"
                aria-label={`${label} color`}
                aria-pressed={selected}
                title={label}
                disabled={disabled}
                onClick={() => setColor(key)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-full border-2 transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-60",
                  selected
                    ? "border-foreground"
                    : "border-transparent hover:border-border"
                )}
              >
                <span className={cn("flex size-7 items-center justify-center rounded-full", swatch)}>
                  {selected && <Check className="size-3.5 text-white" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

export default function CategoriesCard({
  onCategoryRenamed,
}: {
  onCategoryRenamed?: (oldName: string, newName: string) => void;
}) {
  const { categories, setCategories } = useCategories();
  const { confirm } = useConfirm();

  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRules, setNewRules] = useState("");
  const [newIcon, setNewIcon] = useState<CategoryIconKey>("tag");
  const [newColor, setNewColor] = useState<CategoryColorKey>("emerald");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRules, setEditRules] = useState("");
  const [editIcon, setEditIcon] = useState<CategoryIconKey>("tag");
  const [editColor, setEditColor] = useState<CategoryColorKey>("emerald");

  const persist = async (next: CategoryDef[], successMessage: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      const res = await saveCategories(next);
      if (!res.success) {
        toast.error(res.error ?? "Could not save categories");
        return false;
      }
      setCategories(next);
      toast.success(successMessage);
      return true;
    } catch {
      toast.error("Could not save categories");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openAdd = () => {
    const used = new Set(categories.map((c) => c.color));
    const firstUnused = CATEGORY_COLOR_KEYS.find((key) => !used.has(key));
    setNewName("");
    setNewRules("");
    setNewIcon("tag");
    setNewColor(firstUnused ?? CATEGORY_COLOR_KEYS[categories.length % CATEGORY_COLOR_KEYS.length]);
    setEditingId(null);
    setAdding(true);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) {
      toast.error("Enter a category name");
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast.error(`A category named "${name}" already exists`);
      return;
    }
    const suffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 12)
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const next: CategoryDef[] = [
      ...categories,
      {
        id: `cat-${suffix}`,
        name,
        icon: newIcon,
        color: newColor,
        rules: parseFormula(newRules),
      },
    ];
    if (await persist(next, "Category added")) {
      setAdding(false);
    }
  };

  const startEdit = (category: CategoryDef) => {
    setAdding(false);
    setEditingId(category.id);
    setEditName(category.name);
    setEditRules(formatFormula(category.rules));
    setEditIcon(category.icon);
    setEditColor(category.color);
  };

  const handleEdit = async (e: React.FormEvent, category: CategoryDef) => {
    e.preventDefault();
    const name = editName.trim();
    if (!name) {
      toast.error("Enter a category name");
      return;
    }
    if (
      categories.some(
        (c) => c.id !== category.id && c.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      toast.error(`A category named "${name}" already exists`);
      return;
    }
    const next: CategoryDef[] = categories.map((c) =>
      c.id === category.id
        ? {
            ...c,
            name,
            icon: editIcon,
            color: editColor,
            rules: parseFormula(editRules),
          }
        : c
    );
    if (await persist(next, "Category updated")) {
      setEditingId(null);
      if (name !== category.name) onCategoryRenamed?.(category.name, name);
    }
  };

  const handleRemove = async (category: CategoryDef) => {
    const ok = await confirm({
      title: "Delete category",
      message: `Delete "${category.name}"? Expenses that matched it will fall back to the default tag icon.`,
      destructive: true,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await persist(
      categories.filter((c) => c.id !== category.id),
      "Category deleted"
    );
  };

  const handleRestoreDefaults = async () => {
    const ok = await confirm({
      title: "Restore default categories",
      message: "Replace all custom categories, icons, colors, and formulas with the defaults?",
      destructive: true,
      confirmLabel: "Restore defaults",
    });
    if (!ok) return;
    const defaults = getDefaultCategories();
    const previousById = new Map(categories.map((c) => [c.id, c]));
    if (await persist(defaults, "Default categories restored")) {
      setEditingId(null);
      setAdding(false);
      for (const category of defaults) {
        const old = previousById.get(category.id);
        if (old && old.name !== category.name) {
          onCategoryRenamed?.(old.name, category.name);
        }
      }
    }
  };

  return (
    <Card id="categories">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tags className="size-4 text-primary" />
          Categories
        </CardTitle>
        <CardDescription>
          Customize each category&apos;s icon, color, and formula. Checked in this order — the first match wins.
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Add category"
            onClick={openAdd}
            disabled={busy || adding}
            className="h-8 text-xs"
          >
            <Plus className="size-3.5" />
            Add
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        {adding && (
          <form
            onSubmit={handleAdd}
            className="space-y-3 rounded-xl border border-primary/40 bg-card p-3 ring-4 ring-primary/5"
          >
            <p className="text-xs font-semibold">New category</p>
            <CategoryFormulaFields
              idPrefix="new-category"
              name={newName}
              setName={setNewName}
              rulesText={newRules}
              setRulesText={setNewRules}
              icon={newIcon}
              setIcon={setNewIcon}
              color={newColor}
              setColor={setNewColor}
              disabled={busy}
            />
            <div className="flex items-center gap-2">
              <Button
                type="submit"
                disabled={busy || !newName.trim()}
                className="h-10 flex-1"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Add category
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdding(false)}
                disabled={busy}
                className="h-10 flex-1"
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        {categories.length === 0 && !adding ? (
          <p className="rounded-xl border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
            No categories yet — add one or restore defaults
          </p>
        ) : (
          <div className="space-y-2">
            {categories.map((category) => {
              const { Icon } = CATEGORY_ICONS[category.icon] ?? CATEGORY_ICONS.tag;
              const { tint } = CATEGORY_COLORS[category.color] ?? CATEGORY_COLORS.slate;
              const isEditing = editingId === category.id;

              return (
                <div
                  key={category.id}
                  className={cn(
                    "rounded-xl border p-3 transition-colors",
                    isEditing
                      ? "border-primary/40 bg-card ring-4 ring-primary/5"
                      : "border-border/70 bg-muted/20"
                  )}
                >
                  {isEditing ? (
                    <form onSubmit={(e) => handleEdit(e, category)} className="space-y-3">
                      <CategoryFormulaFields
                        idPrefix={`edit-category-${category.id}`}
                        name={editName}
                        setName={setEditName}
                        rulesText={editRules}
                        setRulesText={setEditRules}
                        icon={editIcon}
                        setIcon={setEditIcon}
                        color={editColor}
                        setColor={setEditColor}
                        disabled={busy}
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          type="submit"
                          disabled={busy || !editName.trim()}
                          className="h-10 flex-1"
                        >
                          {busy ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Check className="size-4" />
                          )}
                          Save category
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setEditingId(null)}
                          disabled={busy}
                          className="h-10 flex-1"
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-xl",
                            tint
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{category.name}</p>
                          <p
                            className="truncate text-[11px] text-muted-foreground"
                            title={formatFormula(category.rules)}
                          >
                            {category.rules.length > 0
                              ? `Matches: ${formatFormula(category.rules)}`
                              : "Matches its own name"}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit category ${category.name}`}
                          title="Edit category"
                          disabled={busy}
                          onClick={() => startEdit(category)}
                          className="size-9 text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove category ${category.name}`}
                          title="Delete category"
                          disabled={busy}
                          onClick={() => handleRemove(category)}
                          className="size-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={handleRestoreDefaults}
          disabled={busy}
          className="mx-auto flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          <RotateCcw className="size-3.5" />
          Restore defaults
        </button>
      </CardContent>
    </Card>
  );
}
