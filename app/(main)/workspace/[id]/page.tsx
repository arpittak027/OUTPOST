import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import type { Block } from "@blocknote/core";
import type { TLEditorSnapshot } from "tldraw";
import { describeServerError } from "@/lib/db-error";
import { prisma } from "@/lib/prisma";
import { hasWorkspaceAccess } from "@/lib/workspace-access";
import { getEntitlements, workspaceOwnerId, workspaceOwnerSelect } from "@/lib/billing";
import { RouteErrorState } from "@/components/RouteErrorState";
import { WorkspaceView, type ViewMode } from "./_components/WorkspaceView";

function parseViewMode(value: string | string[] | undefined): ViewMode {
  return value === "doc" || value === "canvas" ? value : "both";
}

export default async function WorkspacePage({
  params,
  searchParams,
}: PageProps<"/workspace/[id]">) {
  const [{ id }, { view: viewParam, prompt }] = await Promise.all([params, searchParams]);
  const view = parseViewMode(viewParam);

  let hasAccess = false;
  let workspace;
  let entitlements;
  try {
    const [{ userId, orgId }, fetchedWorkspace] = await Promise.all([
      auth(),
      prisma.workspace.findUnique({
        where: { id },
        select: {
          name: true,
          shareToken: true,
          ...workspaceOwnerSelect,
          doc: { select: { content: true, yjsState: true } },
          canvas: { select: { content: true } },
        },
      }),
    ]);

    workspace = fetchedWorkspace;
    if (workspace) {
      hasAccess = await hasWorkspaceAccess(workspace, userId, orgId);
      if (hasAccess) {
        entitlements = await getEntitlements(workspaceOwnerId(workspace));
      }
    }
  } catch (error) {
    console.error("[workspace] Failed to load workspace:", error);
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <RouteErrorState
          title="Could not load workspace"
          message={describeServerError(error)}
          homeHref="/dashboard"
        />
      </div>
    );
  }

  // 404 rather than 403 so outsiders can't tell whether a workspace id exists.
  if (!hasAccess || !workspace || !entitlements) notFound();

  return (
    <WorkspaceView
      workspaceId={id}
      initialName={workspace.name}
      shareToken={workspace.shareToken}
      entitlements={entitlements}
      initialView={view}
      initialPrompt={typeof prompt === "string" ? prompt : undefined}
      initialDocContent={workspace.doc?.content as Block[] | null}
      initialDocState={
        workspace.doc?.yjsState ? Buffer.from(workspace.doc.yjsState).toString("base64") : null
      }
      initialCanvasSnapshot={workspace.canvas?.content as TLEditorSnapshot | null}
    />
  );
}
