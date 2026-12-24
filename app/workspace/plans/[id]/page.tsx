import { PlanDetailModule } from "@/components/modules/plan-detail-module";

export default async function PlanDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PlanDetailModule planId={id} />;
}
