// Maps Firebase error codes to message keys (architecture §2 "Errors", REQ-005).
// Pure: no Firebase import, so it is unit-testable. Callers translate with `t(key)`.

/** Message keys that need no ICU arguments, so `t(key)` always works. */
export type ErrorKey =
  | "err.auth.invalid"
  | "err.auth.emailUsed"
  | "err.auth.tooMany"
  | "err.auth.connectionNeeded"
  | "err.email.invalid"
  | "err.password.short"
  | "err.network"
  | "err.offline"
  | "err.unknown"
  | "err.config.body"
  | "data.notOnDevice"
  | "class.notFound";

/** Thrown by our own auth helpers when the Firebase env vars are missing. */
export const CONFIG_MISSING_CODE = "app/config-missing";

/**
 * Thrown by the cache-aware reads (TASK-016a) when a document or class is not in the device cache and the server
 * cannot be reached. Pages show `data.notOnDevice`, never "Class not found".
 */
export const NOT_ON_DEVICE_CODE = "app/not-on-device";

/** Extracts a string `code` from a FirebaseError-like value, or "" for anything else. */
export function errorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "";
}

/**
 * Auth errors. Login never says which field was wrong (REQ-005): wrong password,
 * unknown user, bad email and disabled account all give the same generic message.
 */
export function authErrorKey(error: unknown, mode: "login" | "signup"): ErrorKey {
  const code = errorCode(error);

  switch (code) {
    case CONFIG_MISSING_CODE:
      return "err.config.body";
    case "auth/network-request-failed":
      return "err.auth.connectionNeeded"; // REQ-044: signing in or up needs a connection
    case "auth/too-many-requests":
      return "err.auth.tooMany";
  }

  if (mode === "login") {
    switch (code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
      case "auth/invalid-email":
      case "auth/user-disabled":
      case "auth/missing-password":
        return "err.auth.invalid";
    }
  } else {
    switch (code) {
      case "auth/email-already-in-use":
        return "err.auth.emailUsed";
      case "auth/weak-password":
        return "err.password.short";
      case "auth/invalid-email":
        return "err.email.invalid";
    }
  }

  return "err.unknown";
}

/** Firestore errors: a class that is missing or not yours looks the same (US-005). */
export function dataErrorKey(error: unknown): ErrorKey {
  switch (errorCode(error)) {
    case NOT_ON_DEVICE_CODE:
      return "data.notOnDevice";
    case "permission-denied":
    case "not-found":
      return "class.notFound";
    case "unavailable":
    case "deadline-exceeded":
      return "err.network";
    default:
      return "err.unknown";
  }
}
