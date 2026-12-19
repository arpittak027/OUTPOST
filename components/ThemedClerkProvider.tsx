"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/ui/themes";
import { useResolvedTheme } from "@/components/ThemeProvider";

/**
 * Keeps Clerk UI modals and controls aligned with the active Light or Dark theme.
 */
export function ThemedClerkProvider({ children }: { children: React.ReactNode }) {
  const resolvedTheme = useResolvedTheme();

  return (
    <ClerkProvider
      appearance={{
        theme: resolvedTheme === "light" ? undefined : dark,
        variables: { colorPrimary: "oklch(0.74 0.16 55)" },
      }}
    >
      {children}
    </ClerkProvider>
  );
}
