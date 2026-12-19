"use client";

import { useEffect, useMemo, useState } from "react";
import { atom } from "tldraw";
import { useResolvedTheme } from "@/components/ThemeProvider";

/**
 * Keeps tldraw's color scheme synced with Next.js theme without remounting the editor.
 */
export function useTldrawColorScheme() {
  const resolvedTheme = useResolvedTheme();
  const [initialColorScheme] = useState<"light" | "dark">(() => resolvedTheme);
  const colorSchemeAtom = useMemo(
    () => atom<"light" | "dark">("outpostColorScheme", initialColorScheme),
    [initialColorScheme]
  );

  useEffect(() => {
    colorSchemeAtom.set(resolvedTheme);
  }, [colorSchemeAtom, resolvedTheme]);

  return { initialColorScheme, colorSchemeAtom };
}
