"use client";

import { useEffect } from "react";
import { RouteErrorState } from "@/components/RouteErrorState";

export default function AppError({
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
    <RouteErrorState
      title="Something went wrong"
      message={
        error.digest
          ? `A server error occurred (reference: ${error.digest}). Please reload or check your server environment.`
          : "An unexpected error occurred while loading this page."
      }
      onRetry={() => retry()}
    />
  );
}
