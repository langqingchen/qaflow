import { DefectDetailModule } from "@/components/modules/defect-detail-module";

export default async function DefectDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DefectDetailModule defectId={id} />;
}
