"use server";

import { getCurrentDbUser } from "@/lib/current-user";

// Looks up the local User row by clerkId, creating it on first sight.
// Plans and subscriptions live in Clerk, not here.
export async function checkUser() {
  return getCurrentDbUser();
}
