import type { RoleView, WorkspaceSnapshot } from "@/lib/types";

export function getActorForView(
  snapshot: WorkspaceSnapshot | null,
  roleView: RoleView
): { id: string; name: string } {
  const member = snapshot?.members.find((item) => item.role === roleView);
  return {
    id: member?.id ?? "visitor",
    name: member?.name ?? "演示访客"
  };
}
