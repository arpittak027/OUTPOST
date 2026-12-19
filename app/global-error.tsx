"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-dvh items-center justify-center bg-[#0c0d12] p-6 text-zinc-100 antialiased">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121319] p-7 text-center shadow-2xl">
          <h1 className="text-xl font-semibold">This page couldn&apos;t load</h1>
          <p className="mt-2 text-sm text-zinc-400">
            A server error occurred while rendering this page.
            {error.digest ? ` (Error ${error.digest})` : ""}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="rounded-lg bg-[#f59e0b] px-4 py-2 text-sm font-semibold text-black hover:bg-[#ea580c] cursor-pointer"
            >
              Try again
            </button>
            <Link
              href="/"
              className="rounded-lg border border-white/12 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10"
            >
              Go home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
