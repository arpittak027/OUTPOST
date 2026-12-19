import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { checkUser } from "@/actions/check-user";
import { describeServerError } from "@/lib/db-error";
import { prisma } from "@/lib/prisma";
import { getWorkspaceScope } from "@/lib/workspace-scope";
import { withLastActivity, workspaceCardSelect } from "@/lib/workspace-status";
import { Button } from "@/components/ui/button";
import { RouteErrorState } from "@/components/RouteErrorState";
import { WorkspaceDialog } from "@/components/WorkspaceDialog";
import { WorkspaceBoard } from "./_components/WorkspaceBoard";

export default async function WorkspacesPage() {
  let user = null;
  try {
    user = await checkUser();
  } catch (error) {
    console.error("[workspaces] checkUser failed:", error);
    return <RouteErrorState title="Could not load workspaces" message={describeServerError(error)} />;
  }
  if (!user) redirect("/sign-in");

  let orgName = "Personal";
  let workspaces: Awaited<
    ReturnType<
      typeof prisma.workspace.findMany<{
        select: typeof workspaceCardSelect & { position: true };
      }>
    >
  > = [];
  try {
    const scope = await getWorkspaceScope(user.id);
    orgName = scope.orgName;
    workspaces = await prisma.workspace.findMany({
      where: scope.where,
      select: { ...workspaceCardSelect, position: true },
      orderBy: { position: "asc" },
    });
  } catch (error) {
    console.error("[workspaces] Failed to load workspaces:", error);
    return <RouteErrorState title="Could not load workspaces" message={describeServerError(error)} />;
  }

  return (
    <div className="p-8">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{orgName}</p>
          <h1 className="text-2xl font-semibold">All workspaces</h1>
        </div>
        <WorkspaceDialog
          trigger={
            <Button className="gap-2">
              <Plus className="size-4" />
              New workspace
            </Button>
          }
        />
      </div>

      {workspaces.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 py-16 text-center text-sm text-muted-foreground">
          No workspaces yet. Start one from the dashboard or with New workspace.
        </p>
      ) : (
        <WorkspaceBoard workspaces={workspaces.map(withLastActivity)} />
      )}
    </div>
  );
}
