"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn, focusRing } from "@/lib/cn";

type ToastKind = "success" | "error";
type ToastItem = { id: number; kind: ToastKind; message: string };
type ToastApi = { success: (message: string) => void; error: (message: string) => void };

const ToastContext = createContext<ToastApi | null>(null);

const DURATION_MS: Record<ToastKind, number> = { success: 3000, error: 6000 };
const regionClass = "flex w-full flex-col items-center gap-2";

/** Usage: `const toast = useToast(); toast.success(t("att.saveOk"));` (message must already be translated). */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((item) => item.id !== id));
  }, []);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = ++nextId.current;
    setItems((list) => [...list.slice(-2), { id, kind, message }]);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({ success: (m) => push("success", m), error: (m) => push("error", m) }),
    [push],
  );

  // The live regions always exist so screen readers announce inserted toasts (design-spec §7).
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 pb-[env(safe-area-inset-bottom)] print:hidden">
        <div role="status" aria-live="polite" className={regionClass}>
          {items
            .filter((i) => i.kind === "success")
            .map((i) => (
              <ToastView key={i.id} item={i} onDismiss={dismiss} />
            ))}
        </div>
        <div role="alert" className={regionClass}>
          {items
            .filter((i) => i.kind === "error")
            .map((i) => (
              <ToastView key={i.id} item={i} onDismiss={dismiss} />
            ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const t = useTranslations("common");

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(item.id), DURATION_MS[item.kind]);
    return () => clearTimeout(timer);
  }, [item.id, item.kind, onDismiss]);

  return (
    <div
      className={cn(
        "pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-xl ps-4 text-base text-white shadow-lg",
        item.kind === "success" ? "bg-success" : "bg-danger",
      )}
    >
      <span aria-hidden="true">{item.kind === "success" ? "✓" : "✕"}</span>
      <p className="flex-1 py-3">{item.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label={t("close")}
        className={cn("inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl", focusRing)}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
