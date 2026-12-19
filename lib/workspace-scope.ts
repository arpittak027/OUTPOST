import { cache } from "react";
import { auth, clerkClient } from "@clerk/nextjs/server";
import type { Prisma } from "@/lib/generated/prisma/client";
import { TtlCache } from "@/lib/ttl-cache";

const orgNameCache = new TtlCache<string>(60_000);

// The active org's workspaces, or the user's personal ones when no org is selected.
export function scopeWhere(orgId: string | null | undefined, userId: string): Prisma.WorkspaceWhereInput {
  return orgId ? { clerkOrgId: orgId } : { clerkOrgId: null, creatorId: userId };
}

export const getOrganizationName = cache(async (orgId: string | null | undefined): Promise<string> => {
  if (!orgId) return "Personal";
  const cached = orgNameCache.get(orgId);
  if (cached) return cached;

  try {
    const name = (await (await clerkClient()).organizations.getOrganization({ organizationId: orgId })).name;
    orgNameCache.set(orgId, name);
    return name;
  } catch {
    return "Organization";
  }
});

// What the dashboard and the board list, plus the name to show above it.
export async function getWorkspaceScope(userId: string) {
  const { orgId } = await auth();
  const orgName = await getOrganizationName(orgId);
  return { orgName, where: scopeWhere(orgId, userId) };
}
