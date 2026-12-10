"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { failureReasonKey } from "@/lib/sync/status";
import { useSync } from "@/lib/sync/use-sync";
import { entryLabel, formatChangeTime, groupChanges } from "@/lib/sync-view";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";

export type SyncDetailsDialogProps = {
  open: boolean;
  onClose: () => void;
  /** D6: iPhone Safari, not installed. */
  iosHint: boolean;
};

/**
 * Sync details sheet (REQ-039, REQ-042): pending and failed changes, Retry / Discard, Sync now, and the iOS hint.
 * Native <dialog> like ConfirmDialog / the install steps dialog. Discard asks for confirmation first because
 * it reverts the servant's local change.
 */
export function SyncDetailsDialog({ open, onClose, iosHint }: SyncDetailsDialogProps) {
  const t = useTranslations();
  const sync = useSync();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [discardId, setDiscardId] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const groups = groupChanges(sync.pendingChanges, sync.failed);
  const nothing = groups.pending.length === 0 && groups.failed.length === 0;
  const discardEntry = discardId === null ? undefined : sync.failed.find((f) => f.id === discardId);
  const lastSynced = sync.lastSyncedAt === null ? "" : formatChangeTime(sync.lastSyncedAt);

  function confirmDiscard() {
    if (discardId !== null) sync.discard(discardId);
    setDiscardId(null);
  }

  return (
    <>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        // Esc and the backdrop tap close the sheet; the close event keeps the parent state in step.
        onClose={onClose}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl bg-card p-0 text-foreground shadow-lg backdrop:bg-black/40 print:hidden"
      >
        <div className="p-6">
          <h2 id={titleId} className="text-lg font-bold">
            {t("sync.details.title")}
          </h2>

          {nothing && <p className="mt-3 text-base text-muted-foreground">{t("sync.details.empty")}</p>}

          {groups.failed.length > 0 && (
            <section className="mt-4" aria-labelledby={`${titleId}-failed`}>
              <h3 id={`${titleId}-failed`} className="text-base font-bold text-danger">
                <span aria-hidden="true">⚠ </span>
                {t("sync.details.failedTitle", { count: sync.failed.length })}
              </h3>
              <ul className="mt-2 space-y-3">
                {groups.failed.map(({ entry, time }) => {
                  const label = entryLabel(entry);
                  return (
                    <li key={entry.id} className="rounded-lg border border-danger/40 bg-danger-soft p-3">
                      <p dir="auto" className="text-base font-semibold break-words">
                        {label ?? t("sync.details.unnamed")}
                      </p>
                      <p className="mt-1 text-sm break-words">{t(failureReasonKey(entry.code))}</p>
                      {time !== "" && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {t("sync.details.failedAt", { time })}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {sync.canRetry(entry.id) && (
                          <Button variant="outline" onClick={() => sync.retry(entry.id)}>
                            {t("common.retry")}
                          </Button>
                        )}
                        <Button variant="outline" onClick={() => setDiscardId(entry.id)}>
                          {t("sync.details.discard")}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {groups.failedHidden > 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("sync.details.more", { count: groups.failedHidden })}
                </p>
              )}
            </section>
          )}

          {groups.pending.length > 0 && (
            <section className="mt-4" aria-labelledby={`${titleId}-pending`}>
              <h3 id={`${titleId}-pending`} className="text-base font-bold">
                {t("sync.details.pendingTitle", { count: sync.pending })}
              </h3>
              <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
                {groups.pending.map(({ entry, time }) => {
                  const label = entryLabel(entry);
                  return (
                    <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-3 px-3 py-2">
                      <span dir="auto" className="min-w-0 text-base break-words">
                        {label ?? t("sync.details.unnamed")}
                      </span>
                      {time !== "" && <span className="text-sm text-muted-foreground">{time}</span>}
                    </li>
                  );
                })}
              </ul>
              {groups.pendingHidden > 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("sync.details.more", { count: groups.pendingHidden })}
                </p>
              )}
            </section>
          )}

          {lastSynced !== "" && (
            <p className="mt-4 text-sm text-muted-foreground">{t("sync.details.lastSynced", { time: lastSynced })}</p>
          )}

          {iosHint && <p className="mt-4 text-sm text-foreground">{t("sync.details.iosHint")}</p>}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={onClose}>
              {t("common.close")}
            </Button>
            <Button onClick={() => sync.syncNow()} disabled={!sync.online}>
              {t("sync.details.syncNow")}
            </Button>
          </div>
          {!sync.online && <p className="mt-2 text-end text-sm text-muted-foreground">{t("sync.details.needsConnection")}</p>}
        </div>
      </dialog>

      <ConfirmDialog
        open={discardEntry !== undefined}
        title={t("sync.discard.title")}
        body={t("sync.discard.body")}
        confirmLabel={t("sync.details.discard")}
        destructive
        onConfirm={confirmDiscard}
        onCancel={() => setDiscardId(null)}
      />
    </>
  );
}
