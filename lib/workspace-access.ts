import { cache } from "react";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { workspaceOwnerSelect } from "@/lib/billing";
import { TtlCache } from "@/lib/ttl-cache";

type WorkspaceOwnership = {
  clerkOrgId: string | null;
  creator: { clerkId: string };
};

const membershipCache = new TtlCache<string[]>(30_000);

const getOrganizationMembershipIds = cache(async (userId: string): Promise<string[]> => {
  const cached = membershipCache.get(userId);
  if (cached) return cached;

  const clerk = await clerkClient();
  const { data: memberships } = await clerk.users.getOrganizationMembershipList({ userId, limit: 100 });
  const ids = memberships.map((m) => m.organization.id);
  membershipCache.set(userId, ids);
  return ids;
});

/**
 * Checks whether `userId` (with active `orgId`) can access a pre-fetched workspace row,
 * reusing fast local JWT claims before falling back to Clerk org membership lookup.
 */
export async function hasWorkspaceAccess(
  workspace: WorkspaceOwnership | null | undefined,
  userId: string | null | undefined,
  orgId: string | null | undefined
): Promise<boolean> {
  if (!userId || !workspace) return false;
  if (!workspace.clerkOrgId) return workspace.creator.clerkId === userId;
  if (workspace.clerkOrgId === orgId) return true;

  const membershipIds = await getOrganizationMembershipIds(userId);
  return membershipIds.includes(workspace.clerkOrgId);
}

// Org workspaces are open to every member of that org; personal (org-less) ones only to their creator.
export const canAccessWorkspace = cache(async (workspaceId: string) => {
  const [{ userId, orgId }, workspace] = await Promise.all([
    auth(),
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: workspaceOwnerSelect,
    }),
  ]);
  return hasWorkspaceAccess(workspace, userId, orgId);
});
