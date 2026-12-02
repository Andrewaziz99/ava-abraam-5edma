// Fixed class URLs (TASK-019): the class id travels in the query string, never in the path,
// so every class screen is one static document that can be cached for offline use.

export type ClassSection = "members" | "categories" | "attendance" | "dashboard";

/** `/class?c=<id>` for the hub, `/class/<section>?c=<id>` for a sub-page. */
export function classHref(classId: string, section?: ClassSection): string {
  const path = section ? `/class/${section}` : "/class";
  return `${path}?c=${encodeURIComponent(classId)}`;
}
