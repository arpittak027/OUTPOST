"use client";

import dynamic from "next/dynamic";

export const CanvasEditor = dynamic(
  () => import("./CanvasEditor").then((m) => m.CanvasEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-background/60">
        <div className="glass-surface rounded-xl px-4 py-2 text-xs text-muted-foreground animate-pulse">
          Loading canvas...
        </div>
      </div>
    ),
  }
);
