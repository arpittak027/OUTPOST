"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Block } from "@blocknote/core";
import type { TLEditorSnapshot } from "tldraw";
import { Badge } from "@/components/ui/badge";
import { BrandMascot } from "@/components/BrandMascot";
import { ThemeToggle } from "@/components/ThemeProvider";
import {
  FocusModeButton,
  FocusModePill,
  useFocusModeShortcut,
} from "@/components/WorkspaceFocusControls";
import { DocViewer } from "@/components/DocEditorLoader";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

const CanvasViewer = dynamic(
  () => import("./CanvasViewer").then((m) => m.CanvasViewer),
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

export function SharedWorkspaceShell({
  workspaceName,
  docContent,
  canvasSnapshot,
}: {
  workspaceName: string;
  docContent: Block[] | null;
  canvasSnapshot: TLEditorSnapshot | null;
}) {
  const [isFocused, setIsFocused] = useState(false);
  const toggleFocusMode = useCallback(() => setIsFocused((v) => !v), []);

  useFocusModeShortcut(toggleFocusMode);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background">
      {isFocused && <FocusModePill onExit={toggleFocusMode} />}

      {!isFocused && (
        <header className="glass-header flex h-13 shrink-0 items-center justify-between px-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="flex size-7 shrink-0 items-center justify-center rounded-lg transition-transform hover:scale-105"
              title="Outpost"
            >
              <BrandMascot size={22} alt="Outpost" className="size-5.5" />
            </Link>
            <span className="text-sm font-semibold text-foreground truncate">
              {workspaceName}
            </span>
            <Badge
              variant="outline"
              className="border-amber-500/35 bg-amber-500/10 text-[10px] font-medium text-amber-700 dark:text-amber-300"
            >
              View only
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <FocusModeButton onClick={toggleFocusMode} />
            <Link
              href="/sign-up"
              className="h-8 px-3.5 bg-[#f59e0b] hover:bg-[#ea580c] text-black font-semibold text-xs rounded-lg shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] inline-flex items-center cursor-pointer"
            >
              Build with Outpost
            </Link>
          </div>
        </header>
      )}

      <ResizablePanelGroup orientation="horizontal" className="flex-1">
        <ResizablePanel defaultSize="40%" minSize="20%" className="h-full overflow-hidden">
          <div className="h-full overflow-y-auto px-2 py-6 bg-[#fcfcfb] dark:bg-[#0c0d12] custom-scrollbar">
            <DocViewer content={docContent} />
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="60%" minSize="20%" className="h-full overflow-hidden">
          <CanvasViewer snapshot={canvasSnapshot} />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
