import type { ComponentProps } from "react";
import { cn, focusRing } from "@/lib/cn";

type Variant = "default" | "outline" | "ghost" | "destructive";
type Size = "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  default: "bg-primary text-primary-foreground hover:bg-primary-hover",
  outline: "border border-input bg-card text-primary hover:bg-background",
  ghost: "bg-transparent text-foreground hover:bg-border/60",
  destructive: "bg-danger text-white hover:bg-danger/90",
};

// All sizes keep touch targets ≥ 44 px (design-spec §5, §7).
const sizes: Record<Size, string> = {
  md: "h-11 min-w-11 px-4",
  lg: "h-12 min-w-12 px-5",
  icon: "size-11",
};

export type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  /** Shows a spinner and disables the button (e.g. while saving). */
  loading?: boolean;
};

export function Button({
  variant = "default",
  size = "md",
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-base font-semibold transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-50",
        focusRing,
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5 motion-safe:animate-spin"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="12" cy="12" r="9" className="opacity-25" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}
