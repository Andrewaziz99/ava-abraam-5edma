import Link from "next/link";
import type { ReactNode } from "react";
import { cn, focusRing } from "@/lib/cn";

export type PageHeaderProps = {
  /** The page's single h1. Pass user-entered names as-is; they render with dir="auto". */
  title: string;
  /** Optional back link, e.g. { href: "/classes", label: t("class.back") }. */
  back?: { href: string; label: string };
  /** Buttons at the end of the title row. */
  actions?: ReactNode;
};

export function PageHeader({ title, back, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-1">
      {back && (
        <Link
          href={back.href}
          className={cn(
            "inline-flex min-h-11 items-center gap-1 self-start rounded-lg pe-2 text-base text-primary hover:underline print:hidden",
            focusRing,
          )}
        >
          {/* Chevron points to the start side: left in LTR, mirrored to the right in RTL. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 rtl:-scale-x-100"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span dir="auto">{back.label}</span>
        </Link>
      )}
      <div className="flex min-h-11 items-center gap-3">
        <h1 dir="auto" title={title} className="min-w-0 flex-1 truncate text-2xl font-bold">
          {title}
        </h1>
        {actions && <div className="flex shrink-0 items-center gap-2 print:hidden">{actions}</div>}
      </div>
    </header>
  );
}
