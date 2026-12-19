"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeProvider";

const emptySubscribe = () => () => {};
const isApplePlatform = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform);
const isAppleOnServer = () => false;

/**
 * Returns the platform-appropriate focus shortcut label ("⌘." or "Ctrl+.").
 */
export function useFocusShortcutLabel(): string {
  const isApple = useSyncExternalStore(emptySubscribe, isApplePlatform, isAppleOnServer);
  return isApple ? "⌘." : "Ctrl+.";
}

/**
 * Listens globally (in capture phase so canvas/doc editors don't swallow it) for Cmd+. / Ctrl+.
 */
export function useFocusModeShortcut(onToggle: () => void) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key === ".") {
        e.preventDefault();
        onToggle();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [onToggle]);
}

export function FocusModeButton({ onClick }: { onClick: () => void }) {
  const shortcut = useFocusShortcutLabel();
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={onClick}
      title={`Enter focus mode (${shortcut})`}
      aria-label={`Enter focus mode (${shortcut})`}
      className="h-8 gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
    >
      <Maximize2 className="size-3.5" />
      <span className="hidden lg:inline">Focus</span>
    </Button>
  );
}

export function FocusModePill({
  onExit,
  extraControls,
}: {
  onExit: () => void;
  extraControls?: React.ReactNode;
}) {
  const shortcut = useFocusShortcutLabel();
  return (
    <div className="glass-panel pointer-events-auto absolute top-2.5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full px-2 py-1 text-xs shadow-lg opacity-85 transition-opacity hover:opacity-100">
      {extraControls}
      <ThemeToggle className="size-6.5 rounded-full" />
      <button
        type="button"
        onClick={onExit}
        title={`Exit focus mode (${shortcut})`}
        className="inline-flex h-6.5 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-foreground hover:bg-foreground/8 transition-colors cursor-pointer"
      >
        <Minimize2 className="size-3 text-primary" />
        <span>Exit focus</span>
        <kbd className="hidden sm:inline rounded border border-border bg-muted/70 px-1 py-0.2 font-mono text-[10px] text-muted-foreground">
          {shortcut}
        </kbd>
      </button>
    </div>
  );
}
