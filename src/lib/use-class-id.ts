"use client";

import { useSearchParams } from "next/navigation";
import { isDocId } from "@/lib/names";

/**
 * The class id from `?c=<id>`, or null when it is missing or malformed.
 * Must be rendered inside a <Suspense> boundary (Next requirement for static prerendering).
 */
export function useClassId(): string | null {
  const c = useSearchParams().get("c");
  return isDocId(c) ? c : null;
}
