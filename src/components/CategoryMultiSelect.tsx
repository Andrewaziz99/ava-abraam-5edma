"use client";

import { cn, focusRing } from "@/lib/cn";

type Option = { id: string; name: string };

type Props = {
  /** Visible label, shown before the summary (e.g. "Category"). */
  label: string;
  /** Collapsed summary text (e.g. "All categories", a name, "2 selected"). */
  summary: string;
  options: readonly Option[];
  selected: readonly string[];
  onToggle: (id: string) => void;
  disabled?: boolean;
  /** Optional first row that clears the selection (dashboard: "All categories"). */
  clear?: { label: string; onClear: () => void };
  className?: string;
};

/** Multi-select built on `<details>` + a checkbox list (CR-001, CR-002). Targets are at least 44px; logical CSS only. */
export function CategoryMultiSelect({ label, summary, options, selected, onToggle, disabled, clear, className }: Props) {
  return (
    <details className={cn("group min-w-0", className)}>
      <summary
        className={cn(
          "flex h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-base text-foreground [&::-webkit-details-marker]:hidden",
          disabled && "pointer-events-none opacity-50",
          focusRing,
        )}
        aria-disabled={disabled || undefined}
      >
        <span className="min-w-0 truncate">
          <span className="text-sm font-semibold">{label}: </span>
          {summary}
        </span>
        <span aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="mt-1 flex flex-col rounded-lg border border-input bg-card p-1">
        {clear && (
          <button
            type="button"
            className={cn(
              "flex min-h-11 items-center rounded-md px-3 text-start text-base font-semibold text-primary hover:bg-background disabled:opacity-50",
              focusRing,
            )}
            disabled={disabled || selected.length === 0}
            onClick={clear.onClear}
          >
            {clear.label}
          </button>
        )}
        {options.map((c) => (
          <label
            key={c.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-base hover:bg-background"
          >
            <input
              type="checkbox"
              className={cn("size-5 shrink-0 accent-primary", focusRing)}
              checked={selected.includes(c.id)}
              disabled={disabled}
              onChange={() => onToggle(c.id)}
            />
            <span dir="auto" className="min-w-0 break-words">
              {c.name}
            </span>
          </label>
        ))}
      </div>
    </details>
  );
}
