import { WorkspaceShell } from "@/features/workspace/WorkspaceShell";
import { AdventuresWorkspace } from "@/features/workspace/AdventuresWorkspace";
export default async function AdventuresPage({ searchParams }: { searchParams: Promise<{ adventure?: string }> }) {
  const { adventure } = await searchParams;
  return <WorkspaceShell><AdventuresWorkspace key={adventure ?? "all"} adventureId={adventure} /></WorkspaceShell>;
}
