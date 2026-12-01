import { ClassSubPagePlaceholder } from "@/components/ClassSubPagePlaceholder";

// Placeholder: TASK-006 fills this in.
export default async function MembersPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  return <ClassSubPagePlaceholder classId={classId} section="tabs.members" />;
}
