"use client";

import { useEffect } from "react";
import { useUser } from "@clerk/nextjs";
import * as Y from "yjs";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import type { Block } from "@blocknote/core";
import { CollaborationExtension } from "@blocknote/core/yjs";
import { saveDocContent } from "@/actions/doc";
import type { Prisma } from "@/lib/generated/prisma/client";
import { useCollaborativeDoc } from "@/hooks/use-collaborative-doc";
import { useWorkspaceEditors } from "@/components/WorkspaceEditorsContext";
import type { SupabaseYjsProvider } from "@/lib/supabase-yjs-provider";
import { toBase64 } from "@/lib/base64";
import { colorForUser } from "@/lib/utils";
import { outpostDarkTheme, outpostLightTheme } from "@/lib/blocknote-theme";
import { useResolvedTheme } from "@/components/ThemeProvider";

const SAVE_DEBOUNCE_MS = 1000;

type DocEditorProps = {
  workspaceId: string;
  initialContent: Block[] | null;
  initialState: string | null;
  latestStateRef?: React.MutableRefObject<{ state: string | null; content: Block[] | null }>;
};

export function DocEditor({ workspaceId, initialContent, initialState, latestStateRef }: DocEditorProps) {
  const { user } = useUser();
  const collab = useCollaborativeDoc(workspaceId, initialState);

  if (!collab || !user) {
    return (
      <div className="h-full flex flex-col justify-start items-start p-8 space-y-4 bg-[#fcfcfb] dark:bg-[#0c0d12]">
        <div className="h-6 w-44 rounded bg-black/[0.06] dark:bg-white/[0.05] animate-pulse" />
        <div className="h-4 w-72 rounded bg-black/[0.04] dark:bg-white/[0.03] animate-pulse" />
        <div className="h-4 w-60 rounded bg-black/[0.04] dark:bg-white/[0.03] animate-pulse" />
      </div>
    );
  }

  return (
    <CollaborativeEditor
      workspaceId={workspaceId}
      initialContent={initialContent}
      doc={collab.doc}
      provider={collab.provider}
      latestStateRef={latestStateRef}
      user={{ name: user.fullName ?? user.username ?? "Anonymous", color: colorForUser(user.id) }}
    />
  );
}

// Split out so the editor is only created once the shared doc is ready — BlockNote binds to
// the Yjs fragment at creation time.
function CollaborativeEditor({
  workspaceId,
  initialContent,
  doc,
  provider,
  latestStateRef,
  user,
}: Omit<DocEditorProps, "initialState"> & {
  doc: Y.Doc;
  provider: SupabaseYjsProvider;
  user: { name: string; color: string };
}) {
  const resolvedTheme = useResolvedTheme();
  const fragment = doc.getXmlFragment("document-store");
  const editor = useCreateBlockNote({
    extensions: [CollaborationExtension({ fragment, user, provider })],
    disableExtensions: ["history"],
  });

  // Publish the live editor so the Share dialog can export it.
  const { setDocEditor } = useWorkspaceEditors();
  useEffect(() => {
    setDocEditor(editor);
    return () => setDocEditor(null);
  }, [editor, setDocEditor]);

  // Docs saved before collaboration existed only have JSON — import it once into the shared doc.
  useEffect(() => {
    if (fragment.length === 0 && initialContent?.length) {
      editor.replaceBlocks(editor.document, initialContent);
    }
  }, [editor, fragment, initialContent]);

  // Save only our own edits (remote ones are saved by whoever made them). The server merges
  // the state, and also keeps a readable JSON copy for server-side features.
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const capture = () => {
      try {
        const state = toBase64(Y.encodeStateAsUpdate(doc));
        const content = JSON.parse(JSON.stringify(editor.document)) as Block[];
        if (latestStateRef) {
          latestStateRef.current = { state, content };
        }
        return { state, content };
      } catch {
        return null;
      }
    };
    const save = () => {
      timeout = undefined;
      const captured = capture();
      if (!captured) return;
      void saveDocContent(
        workspaceId,
        captured.state,
        captured.content as unknown as Prisma.InputJsonValue
      ).catch(() => {});
    };
    const handleUpdate = (_update: Uint8Array, origin: unknown) => {
      if (latestStateRef) {
        capture();
      }
      if (origin === provider) return;
      clearTimeout(timeout);
      timeout = setTimeout(save, SAVE_DEBOUNCE_MS);
    };

    doc.on("update", handleUpdate);
    return () => {
      doc.off("update", handleUpdate);
      // Flush a pending save rather than dropping the last edits when leaving the page.
      if (timeout) {
        clearTimeout(timeout);
        save();
      } else if (latestStateRef) {
        capture();
      }
    };
  }, [doc, editor, provider, workspaceId, latestStateRef]);

  return (
    <div className="h-full overflow-y-auto bg-[#fcfcfb] dark:bg-[#0c0d12] px-2 py-6 custom-scrollbar">
      <BlockNoteView
        editor={editor}
        theme={resolvedTheme === "light" ? outpostLightTheme : outpostDarkTheme}
      />
    </div>
  );
}
