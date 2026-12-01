import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";

// Minimal landing page so the auth flow has somewhere to go. TASK-005 replaces it with the real list.
export default async function ClassesPage() {
  const t = await getTranslations("classes");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("title")} />
      <EmptyState title={t("empty.title")} body={t("empty.body")} />
    </div>
  );
}
