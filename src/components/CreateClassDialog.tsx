"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth-context";
import { classHref } from "@/lib/class-url";
import { createClass } from "@/lib/data/classes";
import { dataErrorKey, type ErrorKey } from "@/lib/errors";
import {
  CLASS_NAME_COUNTER_FROM,
  CLASS_NAME_MAX,
  nameLength,
  validateName,
  type NameError,
} from "@/lib/names";
import { useOnline } from "@/lib/use-online";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { OfflineNotice } from "./OfflineNotice";
import { TextField } from "./TextField";

/** SCR-002 "Create class" dialog (US-004). On success it opens the new class (SCR-003). */
export function CreateClassDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const auth = useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<NameError | null>(null);
  const [formError, setFormError] = useState<ErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const online = useOnline();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal(); // focus lands on the first field
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function close() {
    setName("");
    setFieldError(null);
    setFormError(null);
    setSubmitting(false);
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const error = validateName(name, CLASS_NAME_MAX);
    setFieldError(error);
    setFormError(null);
    if (error || auth.status !== "signed-in") return;

    setSubmitting(true);
    try {
      const id = await createClass(auth.user.uid, name);
      router.push(classHref(id));
      close();
    } catch (e) {
      const key = dataErrorKey(e);
      // "Class not found" makes no sense while creating; show the generic message instead.
      setFormError(key === "class.notFound" ? "err.unknown" : key);
      setSubmitting(false);
    }
  }

  const length = nameLength(name);
  const fieldErrorText =
    fieldError === "err.name.required"
      ? t("err.name.required")
      : fieldError === "err.name.max"
        ? t("err.name.max", { n: CLASS_NAME_MAX })
        : undefined;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) close();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl bg-card p-6 text-foreground shadow-lg backdrop:bg-black/40"
    >
      <h2 id={titleId} className="text-lg font-bold">
        {t("classes.dialog.title")}
      </h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 flex flex-col gap-4">
        {formError && <Alert>{t(formError)}</Alert>}
        <OfflineNotice />
        <TextField
          label={t("classes.name")}
          name="className"
          dir="auto"
          autoComplete="off"
          placeholder={t("classes.namePlaceholder")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrorText}
          hint={length >= CLASS_NAME_COUNTER_FROM ? `${length}/${CLASS_NAME_MAX}` : undefined}
          disabled={submitting}
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={close} disabled={submitting}>
            {t("common.cancel")}
          </Button>
          {/* BUG-002 (temporary): no create while offline; the notice explains why. */}
          <Button type="submit" loading={submitting} disabled={!online}>
            {t("common.create")}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
