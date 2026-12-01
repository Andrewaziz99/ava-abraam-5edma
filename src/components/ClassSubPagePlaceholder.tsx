import { getTranslations } from "next-intl/server";
import { PageHeader } from "./PageHeader";

/**
 * Temporary body for /classes/[classId]/{members,categories,attendance,dashboard}.
 * TASK-006 (members), TASK-007 (categories), TASK-008 (attendance) and TASK-010 (dashboard) replace it.
 * Access is enforced by Firestore rules once those pages read data; this page shows nothing private.
 */
export async function ClassSubPagePlaceholder({
  classId,
  section,
}: {
  classId: string;
  section: "tabs.members" | "tabs.categories" | "att.title" | "dash.title";
}) {
  const t = await getTranslations();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t(section)}
        back={{ href: `/classes/${encodeURIComponent(classId)}`, label: t("class.back") }}
      />
      <p className="text-base text-muted-foreground">{t("common.comingSoon")}</p>
    </div>
  );
}
