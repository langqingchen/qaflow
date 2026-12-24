import { ExecutionModule } from "@/components/modules/execution-module";

export default async function ExecutionPage({
  searchParams
}: {
  searchParams: Promise<{ task?: string }>;
}) {
  const query = await searchParams;
  return <ExecutionModule initialTaskId={query.task} />;
}
