import { ClassSubPagePlaceholder } from "@/components/ClassSubPagePlaceholder";

// Placeholder: TASK-008 fills this in.
export default async function AttendancePage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  return <ClassSubPagePlaceholder classId={classId} section="att.title" />;
}
