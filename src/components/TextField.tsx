import { useId, type ComponentProps, type ReactNode } from "react";
import { cn, focusRing } from "@/lib/cn";

export type TextFieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: ReactNode;
  /** Already-translated error text. Sets aria-invalid and is linked via aria-describedby. */
  error?: string;
  /** Already-translated helper text, e.g. "At least 8 characters". */
  hint?: string;
  id?: string;
};

/** Label + input + hint/error (design-spec §3 SCR-001, §7). Pass `dir="ltr"` for email/password. */
export function TextField({ label, error, hint, id, className, ...props }: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={inputId} className="text-base font-semibold">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-11 w-full rounded-lg border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error ? "border-danger" : "border-input",
          focusRing,
        )}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-sm break-words text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1 text-sm text-danger">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="mt-1 size-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}
