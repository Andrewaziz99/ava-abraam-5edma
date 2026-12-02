import type { ReactNode } from "react";

export type EmptyStateProps = {
  /** Decorative icon (rendered aria-hidden). */
  icon?: ReactNode;
  title: string;
  body?: string;
  /** One action, e.g. a primary <Button>. */
  action?: ReactNode;
};

/** Empty = icon + one sentence + one action (design-spec §8). */
export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      {icon && (
        <div aria-hidden="true" className="text-muted-foreground [&_svg]:size-10">
          {icon}
        </div>
      )}
      <p className="text-lg font-semibold break-words">{title}</p>
      {body && <p className="text-base break-words text-muted-foreground">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
