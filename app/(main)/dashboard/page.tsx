import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { KanbanSquare, Plus } from "lucide-react";
import { compareDesc } from "date-fns";
import { checkUser } from "@/actions/check-user";
import { describeServerError } from "@/lib/db-error";
import { prisma } from "@/lib/prisma";
import { getOrganizationName, scopeWhere } from "@/lib/workspace-scope";
import { withLastActivity, workspaceCardSelect } from "@/lib/workspace-status";
import { Button } from "@/components/ui/button";
import { RouteErrorState } from "@/components/RouteErrorState";
import { WorkspaceDialog } from "@/components/WorkspaceDialog";
import { RecentWorkspaces } from "./_components/RecentWorkspaces";
import { DashboardPrompt } from "./_components/DashboardPrompt";

const RECENT_COUNT = 4;

export default async function DashboardPage() {
  let user = null;
  let orgId: string | null | undefined;
  try {
    const [resolvedUser, session] = await Promise.all([checkUser(), auth()]);
    user = resolvedUser;
    orgId = session.orgId;
  } catch (error) {
    console.error("[dashboard] checkUser failed:", error);
    return <RouteErrorState title="Could not load dashboard" message={describeServerError(error)} />;
  }
  if (!user) redirect("/sign-in");

  let orgName = "Personal";
  let workspaces: Awaited<
    ReturnType<typeof prisma.workspace.findMany<{ select: typeof workspaceCardSelect }>>
  > = [];
  try {
    const [resolvedOrgName, rows] = await Promise.all([
      getOrganizationName(orgId),
      prisma.workspace.findMany({ where: scopeWhere(orgId, user.id), select: workspaceCardSelect }),
    ]);
    orgName = resolvedOrgName;
    workspaces = rows;
  } catch (error) {
    console.error("[dashboard] Failed to load workspaces:", error);
    return <RouteErrorState title="Could not load workspaces" message={describeServerError(error)} />;
  }

  const recent = workspaces
    .map(withLastActivity)
    .sort((a, b) => compareDesc(a.lastActivity, b.lastActivity))
    .slice(0, RECENT_COUNT);

  return (
    <div className="p-8">
      <DashboardPrompt />

      <section className="mx-auto max-w-6xl">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs text-muted-foreground">{orgName}</p>
            <h2 className="text-lg font-semibold">Recent workspaces</h2>
          </div>
          <div className="flex items-center gap-2">
            {workspaces.length > 0 && (
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground"
              >
                <Link href="/workspaces">
                  <KanbanSquare className="size-4" />
                  View board ({workspaces.length})
                </Link>
              </Button>
            )}
            <WorkspaceDialog
              trigger={
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Plus className="size-4" />
                  New workspace
                </Button>
              }
            />
          </div>
        </div>

        {workspaces.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border dark:border-white/10 py-10 text-center text-sm text-muted-foreground">
            No workspaces yet. Describe what you want to plan above to start
            one.
          </p>
        ) : (
          <RecentWorkspaces workspaces={recent} />
        )}
      </section>
    </div>
  );
}
