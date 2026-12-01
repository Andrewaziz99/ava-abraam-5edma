import { ClassSubPagePlaceholder } from "@/components/ClassSubPagePlaceholder";

// Placeholder: TASK-007 fills this in.
export default async function CategoriesPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  return <ClassSubPagePlaceholder classId={classId} section="tabs.categories" />;
}
