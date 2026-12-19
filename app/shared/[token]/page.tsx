import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Block } from "@blocknote/core";
import type { TLEditorSnapshot } from "tldraw";
import { describeServerError } from "@/lib/db-error";
import { prisma } from "@/lib/prisma";
import { getEntitlements, workspaceOwnerId, workspaceOwnerSelect } from "@/lib/billing";
import { RouteErrorState } from "@/components/RouteErrorState";
import { SharedWorkspaceShell } from "./_components/SharedWorkspaceShell";

// Shared links are private-by-obscurity, so keep them out of search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Public, no sign-in: anyone with the token sees a read-only copy of the doc and canvas.
export default async function SharedPage({ params }: PageProps<"/shared/[token]">) {
  const { token } = await params;

  let workspace;
  let canViewShared = false;
  try {
    workspace = await prisma.workspace.findUnique({
      where: { shareToken: token },
      select: {
        name: true,
        ...workspaceOwnerSelect,
        doc: { select: { content: true } },
        canvas: { select: { content: true } },
      },
    });
    if (workspace) {
      canViewShared = (await getEntitlements(workspaceOwnerId(workspace))).publicSharing;
    }
  } catch (error) {
    console.error("[shared] Failed to load shared workspace:", error);
    return <RouteErrorState title="Could not load shared workspace" message={describeServerError(error)} />;
  }

  if (!workspace || !canViewShared) notFound();

  return (
    <SharedWorkspaceShell
      workspaceName={workspace.name}
      docContent={(workspace.doc?.content as Block[] | null) ?? null}
      canvasSnapshot={(workspace.canvas?.content as TLEditorSnapshot | null) ?? null}
    />
  );
}
