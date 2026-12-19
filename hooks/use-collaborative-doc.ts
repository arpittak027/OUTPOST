"use client";

import { useEffect, useState } from "react";
import * as Y from "yjs";
import { SupabaseYjsProvider } from "@/lib/supabase-yjs-provider";
import { fromBase64 } from "@/lib/base64";

// Creates the shared Yjs doc for a workspace and connects it to Realtime. Returns null until
// the provider is ready, so the editor only mounts once it has the saved + peers' latest state.
export function useCollaborativeDoc(workspaceId: string, initialState: string | null) {
  const [collab, setCollab] = useState<{ doc: Y.Doc; provider: SupabaseYjsProvider } | null>(null);
  // Only the first saved state matters — later server refreshes (e.g. after a rename) must not
  // reconnect the editor.
  const [savedState] = useState(initialState);

  useEffect(() => {
    let active = true;
    const doc = new Y.Doc();
    if (savedState) {
      try {
        Y.applyUpdate(doc, fromBase64(savedState));
      } catch {
        // Ignore corrupt stored state and fall back to JSON content
      }
    }
    const provider = new SupabaseYjsProvider(
      doc,
      workspaceId,
      () => {
        if (active) setCollab({ doc, provider });
      },
      Boolean(savedState)
    );

    return () => {
      active = false;
      provider.destroy();
      doc.destroy();
    };
  }, [workspaceId, savedState]);

  return collab;
}
