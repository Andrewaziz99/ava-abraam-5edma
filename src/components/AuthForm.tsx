"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { logIn, signUp } from "@/lib/auth";
import { authErrorKey, type ErrorKey } from "@/lib/errors";
import { cn, focusRing } from "@/lib/cn";
import { validateEmail, validatePassword } from "@/lib/validation";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { TextField } from "./TextField";

type Mode = "login" | "signup";
type FieldKey = "err.email.required" | "err.email.invalid" | "err.password.required" | "err.password.short";

/** SCR-001: one card, two modes (US-001, US-002). Validates on blur and on submit. */
export function AuthForm({ mode }: { mode: Mode }) {
  const t = useTranslations();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<FieldKey | null>(null);
  const [passwordError, setPasswordError] = useState<FieldKey | null>(null);
  const [formError, setFormError] = useState<ErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const eErr = validateEmail(email);
    const pErr = validatePassword(password, mode);
    setEmailError(eErr);
    setPasswordError(pErr);
    setFormError(null);
    if (eErr || pErr) return;

    // REQ-044: signing in or up needs the server. Say so instead of waiting for a network error.
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setFormError("err.auth.connectionNeeded");
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await (isSignup ? signUp(email, password) : logIn(email, password));
      // Stay in the submitting state; GuestGuard and this replace() both move us on.
      if (outcome === "reload") {
        // A different user than the previous one: the device was wiped, so start a fresh SDK (ADR-002 §6).
        window.location.replace("/classes");
      } else {
        router.replace("/classes");
      }
    } catch (error) {
      setFormError(authErrorKey(error, mode));
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h1 className="mb-4 text-2xl font-bold">{t(isSignup ? "auth.signup.title" : "auth.login.title")}</h1>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <Alert>{t(formError)}</Alert>}
        <TextField
          label={t("auth.email")}
          type="email"
          name="email"
          dir="ltr"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setEmailError(validateEmail(email))}
          error={emailError ? t(emailError) : undefined}
          disabled={submitting}
        />
        <TextField
          label={t("auth.password.label")}
          type="password"
          name="password"
          dir="ltr"
          autoComplete={isSignup ? "new-password" : "current-password"}
          hint={isSignup ? t("auth.password.hint") : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setPasswordError(validatePassword(password, mode))}
          error={passwordError ? t(passwordError) : undefined}
          disabled={submitting}
        />
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          {t(isSignup ? "auth.signup.submit" : "auth.login.submit")}
        </Button>
      </form>
      <p className="mt-4 text-center text-base">
        <Link
          href={isSignup ? "/login" : "/signup"}
          className={cn("inline-flex min-h-11 items-center rounded-lg px-2 text-primary hover:underline", focusRing)}
        >
          {t(isSignup ? "auth.toLogin" : "auth.toSignup")}
        </Link>
      </p>
    </section>
  );
}
