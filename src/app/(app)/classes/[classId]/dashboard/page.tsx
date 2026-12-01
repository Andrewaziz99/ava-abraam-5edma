import { ClassSubPagePlaceholder } from "@/components/ClassSubPagePlaceholder";

// Placeholder: TASK-010 fills this in.
export default async function DashboardPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  return <ClassSubPagePlaceholder classId={classId} section="dash.title" />;
}
