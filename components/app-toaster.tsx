"use client";

import { useSyncExternalStore } from "react";
import { Toaster } from "sonner";

function subscribe(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getServerSnapshot() {
  return false;
}

export function AppToaster() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <Toaster
      className="budget-toaster"
      theme={isDark ? "dark" : "light"}
      position="top-center"
      richColors
      closeButton
      offset={{ top: "20px" }}
      mobileOffset={{ top: "calc(env(safe-area-inset-top, 0px) + 64px)" }}
      toastOptions={{
        style: {
          borderRadius: "0.875rem",
          fontFamily: "var(--font-sans)",
        },
      }}
    />
  );
}
