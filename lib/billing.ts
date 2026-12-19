import { cache } from "react";
import { clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { FREE_MONTHLY_PROMPTS } from "@/lib/plan-limits";
import { TtlCache } from "@/lib/ttl-cache";

// Paid prompt allowances come from Clerk plan features (checked in order), per member for team plans.
const PROMPT_FEATURES = [
  { feature: "agent_prompts_2000", perMember: 2000 },
  { feature: "agent_prompts_500", perMember: 500 },
];

// Everything is scoped to an "owner": a Clerk org id for org workspaces, or a Clerk user id for
// personal ones. Clerk prefixes its ids, so they can't collide.
export const workspaceOwnerSelect = { clerkOrgId: true, creator: { select: { clerkId: true } } } as const;

export function workspaceOwnerId(workspace: { clerkOrgId: string | null; creator: { clerkId: string } }) {
  return workspace.clerkOrgId ?? workspace.creator.clerkId;
}

export const getWorkspaceOwnerId = cache(async (workspaceId: string) => {
  const workspace = await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: workspaceOwnerSelect });
  return workspaceOwnerId(workspace);
});

const CLERK_BILLING_TIMEOUT_MS = 1200;
const ENTITLEMENTS_TTL_MS = 60_000;

export type Entitlements = {
  isPaid: boolean;
  promptLimit: number;
  unlimitedWorkspaces: boolean;
  publicSharing: boolean;
  pdfExport: boolean;
};

const entitlementsCache = new TtlCache<Entitlements>(ENTITLEMENTS_TTL_MS);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

// The owner's plan features, looked up from Clerk on the server and cached briefly to avoid
// blocking page navigations and agent prompts on repeated Clerk Billing API round-trips.
export const getEntitlements = cache(async (ownerId: string): Promise<Entitlements> => {
  const cached = entitlementsCache.get(ownerId);
  if (cached) return cached;

  const clerk = await clerkClient();
  const isOrg = ownerId.startsWith("org_");
  const features = new Set<string>();
  let resolvedFromClerk = false;

  try {
    const subscription = await withTimeout(
      isOrg
        ? clerk.billing.getOrganizationBillingSubscription(ownerId)
        : clerk.billing.getUserBillingSubscription(ownerId),
      CLERK_BILLING_TIMEOUT_MS
    );
    resolvedFromClerk = true;
    for (const item of subscription.subscriptionItems) {
      // past_due keeps access while Clerk retries the payment.
      if (item.status === "active" || item.status === "past_due") {
        item.plan?.features.forEach((feature) => features.add(feature.slug));
      }
    }
  } catch {
    // No subscription (or Clerk unreachable/timed out): treat as the free plan.
  }

  const paid = PROMPT_FEATURES.find(({ feature }) => features.has(feature));
  let promptLimit = FREE_MONTHLY_PROMPTS;
  if (paid) {
    try {
      const members = isOrg
        ? ((await withTimeout(
            clerk.organizations.getOrganization({ organizationId: ownerId, includeMembersCount: true }),
            CLERK_BILLING_TIMEOUT_MS
          )).membersCount ?? 1)
        : 1;
      promptLimit = paid.perMember * members;
    } catch {
      promptLimit = paid.perMember;
    }
  }

  const result: Entitlements = {
    isPaid: !!paid,
    promptLimit,
    unlimitedWorkspaces: features.has("unlimited_workspaces"),
    publicSharing: features.has("public_sharing"),
    pdfExport: features.has("pdf_export"),
  };

  // Only cache settled Clerk responses so transient timeouts recover immediately on retry.
  if (resolvedFromClerk) {
    entitlementsCache.set(ownerId, result);
  }

  return result;
});

function startOfMonthUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

// This month's prompts against the owner's allowance.
export async function getPromptUsage(ownerId: string) {
  const [{ promptLimit, isPaid }, used] = await Promise.all([
    getEntitlements(ownerId),
    prisma.agentPrompt.count({ where: { ownerId, createdAt: { gte: startOfMonthUtc() } } }),
  ]);
  return { used, limit: promptLimit, isPaid };
}

export async function recordPrompt(ownerId: string, userId: string, workspaceId: string) {
  await prisma.agentPrompt.create({ data: { ownerId, userId, workspaceId } });
}
