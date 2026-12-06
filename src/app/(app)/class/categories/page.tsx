"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { ClassIdGate } from "@/components/ClassIdGate";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { OfflineNotice } from "@/components/OfflineNotice";
import { PageHeader } from "@/components/PageHeader";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/lib/auth-context";
import { cn, focusRing } from "@/lib/cn";
import { classHref } from "@/lib/class-url";
import { addCategory, deleteCategory, listCategories, renameCategory, type CategoryItem } from "@/lib/data/categories";
import { getClass } from "@/lib/data/classes";
import { dataErrorKey, type ErrorKey } from "@/lib/errors";
import {
  CATEGORY_NAME_COUNTER_FROM,
  CATEGORY_NAME_MAX,
  isDuplicateName,
  nameLength,
  normalizeName,
  sortByName,
  validateName,
  type NameError,
} from "@/lib/names";
import { useOnline } from "@/lib/use-online";

type State =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; key: ErrorKey }
  | { status: "ready"; categories: CategoryItem[] };

type FieldError = NameError | "categories.duplicate";

/** "Class not found" makes no sense for a write on a row that is on screen; show the generic error. */
function writeErrorKey(error: unknown): ErrorKey {
  const key = dataErrorKey(error);
  return key === "class.notFound" ? "err.unknown" : key;
}

/** Categories (US-008, US-009) at /class/categories?c=<id>. */
export default function CategoriesPage() {
  return <ClassIdGate>{(classId) => <CategoriesView classId={classId} />}</ClassIdGate>;
}

/** Add, locale-sorted list, inline rename, delete with cascade. */
function CategoriesView({ classId }: { classId: string }) {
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
  const [addError, setAddError] = useState<FieldError | null>(null);
  const [adding, setAdding] = useState(false);

  // Inline rename
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editError, setEditError] = useState<FieldError | null>(null);
  const [renaming, setRenaming] = useState(false);

  // Delete
  const [pendingDelete, setPendingDelete] = useState<CategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // BUG-002 (temporary, v0.1.1): write actions are disabled while offline; v0.2 offline sync replaces this.
  const online = useOnline();

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    // Read the class first: a missing or foreign class shows "Class not found" (US-005 S2),
    // while a categories query alone would just return an empty list.
    getClass(classId)
      .then((c) => {
        if (!c) return null;
        return listCategories(classId, uid);
      })
      .then(
        (categories) => {
          if (cancelled) return;
          setState(categories ? { status: "ready", categories } : { status: "not-found" });
        },
        (error: unknown) => {
          if (cancelled) return;
          const key = dataErrorKey(error);
          setState(key === "class.notFound" ? { status: "not-found" } : { status: "error", key });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [classId, uid, attempt]);

  const sorted = useMemo(
    () => (state.status === "ready" ? sortByName(state.categories, locale) : []),
    [state, locale],
  );

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  function updateCategories(fn: (categories: CategoryItem[]) => CategoryItem[]) {
    setState((s) => (s.status === "ready" ? { status: "ready", categories: fn(s.categories) } : s));
  }

  function fieldErrorText(error: FieldError | null): string | undefined {
    if (error === "err.name.required") return t("err.name.required");
    if (error === "err.name.max") return t("err.name.max", { n: CATEGORY_NAME_MAX });
    if (error === "categories.duplicate") return t("categories.duplicate");
    return undefined;
  }

  function checkName(value: string, exceptId?: string): FieldError | null {
    const error = validateName(value, CATEGORY_NAME_MAX);
    if (error) return error;
    const list = state.status === "ready" ? state.categories : [];
    return isDuplicateName(value, list, exceptId) ? "categories.duplicate" : null;
  }

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding || !uid) return;
    const error = checkName(newName);
    setAddError(error);
    if (error) return;

    setAdding(true);
    try {
      const category = await addCategory(classId, uid, newName);
      updateCategories((list) => [...list, category]);
      setNewName("");
    } catch (e) {
      toast.error(t(writeErrorKey(e)));
    } finally {
      setAdding(false);
      addRef.current?.focus(); // keep focus so the next name can be typed right away
    }
  }

  function startEdit(category: CategoryItem) {
    setEditingId(category.id);
    setEditValue(category.name);
    setEditError(null);
  }

  function cancelEdit() {
    if (renaming) return;
    setEditingId(null);
    setEditError(null);
  }

  async function saveEdit(category: CategoryItem) {
    if (renaming) return;
    const error = checkName(editValue, category.id);
    setEditError(error);
    if (error) return;
    if (normalizeName(editValue) === category.name) {
      setEditingId(null);
      return;
    }
    setRenaming(true);
    try {
      const stored = await renameCategory(classId, category.id, editValue);
      updateCategories((list) => list.map((c) => (c.id === category.id ? { ...c, name: stored } : c)));
      setEditingId(null);
    } catch (e) {
      toast.error(t(writeErrorKey(e))); // stay in edit mode and keep the typed value
    } finally {
      setRenaming(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || !uid || deleting) return;
    if (!online) {
      toast.error(t("err.offline"));
      setPendingDelete(null);
      return;
    }
    const category = pendingDelete;
    setDeleting(true);
    try {
      await deleteCategory(classId, uid, category.id);
      updateCategories((list) => list.filter((c) => c.id !== category.id));
      setPendingDelete(null);
    } catch (e) {
      // The cascade is safe to retry: the category is still listed, so the user can tap Delete again.
      toast.error(t(writeErrorKey(e)));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const backHref = classHref(classId);
  const header = <PageHeader title={t("tabs.categories")} back={{ href: backHref, label: t("class.backToClass") }} />;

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
      <OfflineNotice />

      <form onSubmit={onAdd} noValidate className="flex items-start gap-2">
        <TextField
          ref={addRef}
          className="min-w-0 flex-1"
          label={t("categories.name")}
          name="categoryName"
          dir="auto"
          autoComplete="off"
          placeholder={t("categories.namePlaceholder")}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          error={fieldErrorText(addError)}
          hint={addLength >= CATEGORY_NAME_COUNTER_FROM ? `${addLength}/${CATEGORY_NAME_MAX}` : undefined}
        />
        {/* mt-[1.875rem] aligns the button with the input under the label (26 px line + 4 px gap). */}
        <Button type="submit" loading={adding} disabled={!online} className="mt-[1.875rem]">
          {t("common.add")}
        </Button>
      </form>

      {sorted.length === 0 ? (
        <EmptyState
          title={t("categories.empty")}
          action={<Button onClick={() => addRef.current?.focus()}>{t("categories.add")}</Button>}
        />
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {sorted.map((c) => (
            <li key={c.id} className="border-b border-border last:border-b-0">
              {editingId === c.id ? (
                <div className="flex flex-col gap-2 p-2 sm:flex-row sm:items-start">
                  <TextField
                    className="min-w-0 sm:flex-1"
                    label={<span className="sr-only">{t("categories.rename.title")}</span>}
                    name="renameCategory"
                    dir="auto"
                    autoComplete="off"
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void saveEdit(c);
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancelEdit();
                      }
                    }}
                    error={fieldErrorText(editError)}
                    disabled={renaming}
                  />
                  <div className="flex gap-2">
                    <Button loading={renaming} disabled={!online} onClick={() => void saveEdit(c)}>
                      {t("common.save")}
                    </Button>
                    <Button variant="outline" disabled={renaming} onClick={cancelEdit}>
                      {t("common.cancel")}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-14 items-center gap-1 ps-4 pe-2">
                  <span dir="auto" className="min-w-0 flex-1 py-2 text-base break-words">
                    {c.name}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("common.rename.aria", { name: c.name })}
                    disabled={!online}
                    onClick={() => startEdit(c)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("common.deleteItem.aria", { name: c.name })}
                    disabled={!online}
                    onClick={() => setPendingDelete(c)}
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
        title={t("categories.delete.title", { name: pendingDelete?.name ?? "" })}
        body={t("categories.delete.body")}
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
