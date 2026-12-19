"use client";

import Link from "next/link";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RouteErrorState({
  title = "Unable to load this page",
  message,
  onRetry,
  homeHref = "/",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  homeHref?: string;
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121319] p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="text-xl font-semibold text-zinc-100">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">{message}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button
            type="button"
            onClick={() => (onRetry ? onRetry() : window.location.reload())}
            className="gap-2 bg-[#f59e0b] text-black hover:bg-[#ea580c]"
          >
            <RotateCw className="size-4" />
            Reload
          </Button>
          <Button asChild variant="outline" className="border-white/12 bg-white/5 text-zinc-200 hover:bg-white/10">
            <Link href={homeHref}>Go home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
