import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

/**
 * Looks up the local User row using local JWT verification (`auth()`) first,
 * falling back to Clerk's remote `currentUser()` API only on first sign-in.
 */
export const getCurrentDbUser = cache(async () => {
  const { userId } = await auth();
  if (!userId) return null;

  const existing = await prisma.user.findUnique({
    where: { clerkId: userId },
  });
  if (existing) return existing;

  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const email = clerkUser.emailAddresses[0]?.emailAddress;
  if (!email) return null;

  const existingByEmail = await prisma.user.findUnique({
    where: { email },
  });

  if (existingByEmail) {
    return prisma.user.update({
      where: { email },
      data: {
        clerkId: clerkUser.id,
        name:
          `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() ||
          existingByEmail.name,
        imageUrl: clerkUser.imageUrl || existingByEmail.imageUrl,
      },
    });
  }

  try {
    return await prisma.user.create({
      data: {
        clerkId: clerkUser.id,
        email,
        name: `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() || null,
        imageUrl: clerkUser.imageUrl,
      },
    });
  } catch {
    // Handle concurrent first-load race conditions where another request created the row first.
    return prisma.user.findUnique({ where: { clerkId: clerkUser.id } });
  }
});
