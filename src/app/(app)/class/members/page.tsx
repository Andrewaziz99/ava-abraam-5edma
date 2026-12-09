"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { ClassIdGate } from "@/components/ClassIdGate";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/lib/auth-context";
import { cn, focusRing } from "@/lib/cn";
import { classHref } from "@/lib/class-url";
import { getClass } from "@/lib/data/classes";
import { addMember, deleteMember, listMembers, renameMember, type MemberItem } from "@/lib/data/members";
import { dataErrorKey, type ErrorKey } from "@/lib/errors";
import {
  MEMBER_NAME_COUNTER_FROM,
  MEMBER_NAME_MAX,
  nameLength,
  normalizeName,
  sortByName,
  validateName,
  type NameError,
} from "@/lib/names";
import { useSync } from "@/lib/sync";
import { sameItems } from "@/lib/write-plan";

type State =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; members: MemberItem[] };

/** "Class not found" makes no sense for a write on a row that is on screen; show the generic error. */
function writeErrorKey(error: unknown): ErrorKey {
  const key = dataErrorKey(error);
  return key === "class.notFound" ? "err.unknown" : key;
}

/** SCR-003 Members (US-006, US-007) at /class/members?c=<id>. */
export default function MembersPage() {
  return <ClassIdGate>{(classId) => <MembersView classId={classId} />}</ClassIdGate>;
}

/** Add, locale-sorted list, inline rename, delete with cascade. */
function MembersView({ classId }: { classId: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const toast = useToast();
  const auth = useAuth();
  const uid = auth.status === "signed-in" ? auth.user.uid : null;

  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // Add form
  const addRef = useRef<HTMLInputElement>(null);
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<NameError | null>(null);

  // Inline rename
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editError, setEditError] = useState<NameError | null>(null);

  // Delete (only the read of the cascade is awaited; the writes are queued, ADR-002 §2)
  const [pendingDelete, setPendingDelete] = useState<MemberItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Increases after an acknowledged or rolled-back write: refetch so a rejected change disappears.
  const { dataVersion } = useSync();

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    // The members query alone cannot tell "not your class" from "empty class", so read the class first:
    // a missing or foreign class is permission-denied (US-005 S2) and shows "Class not found".
    getClass(classId)
      .then((c) => {
        if (!c) return null;
        return listMembers(classId, uid);
      })
      .then(
        (members) => {
          if (cancelled) return;
          setState((s) => {
            if (!members) return { status: "not-found" };
            // Same list as on screen: keep the same state object (no re-render, no dependent refetch).
            return s.status === "ready" && sameItems(s.members, members) ? s : { status: "ready", members };
          });
        },
        (error: unknown) => {
          if (cancelled) return;
          const key = dataErrorKey(error);
          // A failed background refetch keeps the list that is on screen.
          setState((s) =>
            s.status === "ready" ? s : key === "class.notFound" ? { status: "not-found" } : { status: "error", key },
          );
        },
      );
    return () => {
      cancelled = true;
    };
  }, [classId, uid, attempt, dataVersion]);

  const sorted = useMemo(
    () => (state.status === "ready" ? sortByName(state.members, locale) : []),
    [state, locale],
  );

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  function updateMembers(fn: (members: MemberItem[]) => MemberItem[]) {
    setState((s) => (s.status === "ready" ? { status: "ready", members: fn(s.members) } : s));
  }

  function nameErrorText(error: NameError | null): string | undefined {
    if (error === "err.name.required") return t("err.name.required");
    if (error === "err.name.max") return t("err.name.max", { n: MEMBER_NAME_MAX });
    return undefined;
  }

  // Writes are queued on the device and tracked (ADR-002 §2): they return at once, online or offline.
  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uid) return;
    const error = validateName(newName, MEMBER_NAME_MAX);
    setAddError(error);
    if (error) return;

    try {
      const member = addMember(classId, uid, newName);
      updateMembers((list) => [...list, member]);
      setNewName("");
    } catch (e) {
      toast.error(t(writeErrorKey(e)));
    }
    addRef.current?.focus(); // keep focus so the next name can be typed right away
  }

  function startEdit(member: MemberItem) {
    setEditingId(member.id);
    setEditValue(member.name);
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError(null);
  }

  function saveEdit(member: MemberItem) {
    const error = validateName(editValue, MEMBER_NAME_MAX);
    setEditError(error);
    if (error) return;
    if (normalizeName(editValue) === member.name) {
      setEditingId(null);
      return;
    }
    try {
      const stored = renameMember(classId, member.id, editValue);
      updateMembers((list) => list.map((m) => (m.id === member.id ? { ...m, name: stored } : m)));
      setEditingId(null);
    } catch (e) {
      toast.error(t(writeErrorKey(e))); // stay in edit mode and keep the typed value
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || !uid || deleting) return;
    const member = pendingDelete;
    setDeleting(true);
    try {
      // Only the read of the sessions to clean is awaited (cache when offline); the writes are queued, not awaited.
      await deleteMember(classId, uid, member.id, member.name);
      updateMembers((list) => list.filter((m) => m.id !== member.id));
      setPendingDelete(null);
    } catch (e) {
      // Nothing was queued: the member is still listed, so the user can tap Delete again.
      toast.error(t(writeErrorKey(e)));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const backHref = classHref(classId);
  const header = <PageHeader title={t("tabs.members")} back={{ href: backHref, label: t("class.backToClass") }} />;

  if (state.status === "loading") {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <span className="sr-only">{t("common.loading")}</span>
        <div aria-hidden="true" className="flex flex-col gap-2">
          <div className="h-8 w-2/3 rounded-lg bg-border/60 motion-safe:animate-pulse" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-border/60 motion-safe:animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (state.status === "not-found") {
    return (
      <EmptyState
        title={t("class.notFound")}
        action={
          <Link
            href="/classes"
            className={cn(
              "inline-flex h-12 items-center justify-center rounded-lg border border-input bg-card px-4 text-base font-semibold text-primary hover:bg-background",
              focusRing,
            )}
          >
            {t("class.back")}
          </Link>
        }
      />
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <div className="flex flex-col items-start gap-3">
          <Alert>{t(state.key)}</Alert>
          <Button variant="outline" onClick={retry}>
            {t("common.retry")}
          </Button>
        </div>
      </div>
    );
  }

  const addLength = nameLength(newName);

  return (
    <div className="flex flex-col gap-4">
      {header}

      <form onSubmit={onAdd} noValidate className="flex items-start gap-2">
        <TextField
          ref={addRef}
          className="min-w-0 flex-1"
          label={t("members.name")}
          name="memberName"
          dir="auto"
          autoComplete="off"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          error={nameErrorText(addError)}
          hint={addLength >= MEMBER_NAME_COUNTER_FROM ? `${addLength}/${MEMBER_NAME_MAX}` : undefined}
        />
        {/* mt-[1.875rem] aligns the button with the input under the label (26 px line + 4 px gap). */}
        <Button type="submit" className="mt-[1.875rem]">
          {t("common.add")}
        </Button>
      </form>

      {sorted.length === 0 ? (
        <EmptyState
          title={t("members.empty")}
          action={<Button onClick={() => addRef.current?.focus()}>{t("members.add")}</Button>}
        />
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {sorted.map((m) => (
            <li key={m.id} className="border-b border-border last:border-b-0">
              {editingId === m.id ? (
                <div className="flex flex-col gap-2 p-2 sm:flex-row sm:items-start">
                  <TextField
                    className="min-w-0 sm:flex-1"
                    label={<span className="sr-only">{t("members.rename.title")}</span>}
                    name="renameMember"
                    dir="auto"
                    autoComplete="off"
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        saveEdit(m);
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancelEdit();
                      }
                    }}
                    error={nameErrorText(editError)}
                  />
                  <div className="flex gap-2">
                    <Button onClick={() => saveEdit(m)}>{t("common.save")}</Button>
                    <Button variant="outline" onClick={cancelEdit}>
                      {t("common.cancel")}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-14 items-center gap-1 ps-4 pe-2">
                  <span dir="auto" className="min-w-0 flex-1 py-2 text-base break-words">
                    {m.name}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("common.rename.aria", { name: m.name })}
                    onClick={() => startEdit(m)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("common.deleteItem.aria", { name: m.name })}
                    onClick={() => setPendingDelete(m)}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title={t("members.delete.title", { name: pendingDelete?.name ?? "" })}
        body={t("members.delete.body")}
        confirmLabel={t("common.delete")}
        destructive
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

function PencilIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </svg>
  );
}
