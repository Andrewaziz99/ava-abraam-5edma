// Client-side input validation (architecture §7 V5). Pure functions; return a message key or null.
// The server side is Firebase Auth itself (it rejects bad emails and passwords under 6 characters).

export const PASSWORD_MIN = 8;
const EMAIL_MAX = 254;

export type EmailError = "err.email.required" | "err.email.invalid";
export type PasswordError = "err.password.required" | "err.password.short";

// Deliberately simple: one @, something on both sides, a dot in the domain, no spaces.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function validateEmail(value: string): EmailError | null {
  const email = value.trim();
  if (email === "") return "err.email.required";
  if (email.length > EMAIL_MAX || !EMAIL_SHAPE.test(email)) return "err.email.invalid";
  return null;
}

/**
 * Sign-up needs at least 8 characters. Login only needs a non-empty value, so an existing
 * account is never blocked by a client rule and the form never hints at the password policy.
 * Passwords are not trimmed: spaces are valid characters.
 */
export function validatePassword(value: string, mode: "login" | "signup"): PasswordError | null {
  if (value === "") return "err.password.required";
  if (mode === "signup" && value.length < PASSWORD_MIN) return "err.password.short";
  return null;
}
