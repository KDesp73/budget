"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  DEFAULT_CATEGORIES,
  resolveCategory,
  type CategoryDef,
  type ResolvedCategory,
} from "@/lib/categories";

type CategoriesContextValue = {
  categories: CategoryDef[];
  setCategories: (next: CategoryDef[]) => void;
  resolve: (name: string) => ResolvedCategory;
};

const fallbackResolve = (name: string) => resolveCategory(name, DEFAULT_CATEGORIES);

const CategoriesContext = createContext<CategoriesContextValue>({
  categories: DEFAULT_CATEGORIES,
  setCategories: () => {},
  resolve: fallbackResolve,
});

export function CategoriesProvider({
  initialCategories,
  children,
}: {
  initialCategories: CategoryDef[];
  children: React.ReactNode;
}) {
  const [categories, setCategories] = useState<CategoryDef[]>(initialCategories);

  const resolve = useCallback(
    (name: string) => resolveCategory(name, categories),
    [categories]
  );

  const value = useMemo(
    () => ({ categories, setCategories, resolve }),
    [categories, resolve]
  );

  return (
    <CategoriesContext.Provider value={value}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories(): CategoriesContextValue {
  return useContext(CategoriesContext);
}
