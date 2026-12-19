"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import {
  Tldraw,
  atom,
  computed,
  createTLCurrentUser,
  createUserId,
  getUserPreferences,
  UserRecordType,
  DefaultToolbar,
  DefaultToolbarContent,
  DefaultNavigationPanel,
  inlineBase64AssetStore,
  defaultShapeUtils,
  defaultBindingUtils,
  type Editor,
  type TLEditorSnapshot,
  type TLComponents,
} from "tldraw";
import { useSync } from "@tldraw/sync";
import "tldraw/tldraw.css";
import { saveCanvasContent } from "@/actions/canvas";
import type { Prisma } from "@/lib/generated/prisma/client";
import { EntityTableShapeUtil } from "@/components/EntityTable/EntityTableShapeUtil";
import { AddEntityTableButton } from "@/components/EntityTable/AddEntityTableButton";
import { snapArrowBindingToRow } from "@/components/EntityTable/snapArrowToRow";
import { useWorkspaceEditors } from "@/components/WorkspaceEditorsContext";
import { useTldrawColorScheme } from "@/hooks/use-tldraw-color-scheme";
import { colorForUser } from "@/lib/utils";

const SAVE_DEBOUNCE_MS = 1000;
const SYNC_CONNECT_TIMEOUT_MS = 2500;
const shapeUtils = [EntityTableShapeUtil];
const rawSyncUrl = process.env.NEXT_PUBLIC_TLDRAW_SYNC_URL?.trim().replace(/\/+$/, "");
const SYNC_URL = rawSyncUrl || undefined;
const syncShapeUtils = [...defaultShapeUtils, ...shapeUtils];

const components: TLComponents = {
  StylePanel: null,
  PageMenu: null,
  MainMenu: null,
  NavigationPanel: DefaultNavigationPanel,
  Toolbar: () => (
    <DefaultToolbar orientation="horizontal">
      <DefaultToolbarContent />
      <AddEntityTableButton />
    </DefaultToolbar>
  ),
};

function useCanvasListeners(
  workspaceId: string,
  initialSnapshot: TLEditorSnapshot | null,
  setCanvasEditor: (editor: Editor | null) => void,
  latestSnapshotRef?: React.MutableRefObject<TLEditorSnapshot | null>
) {
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMount = (editor: Editor) => {
    setCanvasEditor(editor);

    if (initialSnapshot && editor.getCurrentPageShapeIds().size === 0) {
      try {
        editor.loadSnapshot(initialSnapshot);
      } catch {
        // Ignore incompatible or corrupted stored snapshots so the canvas still opens
      }
    }

    const flushSave = () => {
      try {
        const plainSnapshot = JSON.parse(
          JSON.stringify(editor.getSnapshot())
        ) as TLEditorSnapshot;
        if (latestSnapshotRef) {
          latestSnapshotRef.current = plainSnapshot;
        }
        void saveCanvasContent(workspaceId, plainSnapshot as unknown as Prisma.InputJsonValue).catch(() => {});
      } catch {
        // Ignore serialization errors if editor is already disposing
      }
    };

    const unlistenSave = editor.store.listen(
      () => {
        if (saveTimeout.current) clearTimeout(saveTimeout.current);
        saveTimeout.current = setTimeout(() => {
          saveTimeout.current = null;
          flushSave();
        }, SAVE_DEBOUNCE_MS);
      },
      { source: "user", scope: "document" }
    );

    const unlistenSnap = editor.store.listen(
      (entry) => {
        for (const record of Object.values(entry.changes.added)) {
          if (record.typeName === "binding" && record.type === "arrow") {
            snapArrowBindingToRow(editor, record);
          }
        }
      },
      { source: "user", scope: "all" }
    );

    return () => {
      unlistenSave();
      unlistenSnap();
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
        saveTimeout.current = null;
        flushSave();
      } else if (latestSnapshotRef) {
        try {
          latestSnapshotRef.current = JSON.parse(
            JSON.stringify(editor.getSnapshot())
          ) as TLEditorSnapshot;
        } catch {
          // Ignore serialization errors if editor is already disposing
        }
      }
      setCanvasEditor(null);
    };
  };

  return handleMount;
}

type TldrawUser = Parameters<typeof Tldraw>[0]["user"];
type SyncUsers = Parameters<typeof useSync>[0]["users"];

function SyncedCanvas({
  workspaceId,
  initialSnapshot,
  currentUser,
  users,
  syncUrl,
  initialColorScheme,
  latestSnapshotRef,
  onSyncFailed,
}: {
  workspaceId: string;
  initialSnapshot: TLEditorSnapshot | null;
  currentUser: TldrawUser;
  users: SyncUsers;
  syncUrl: string;
  initialColorScheme: "light" | "dark";
  latestSnapshotRef?: React.MutableRefObject<TLEditorSnapshot | null>;
  onSyncFailed: () => void;
}) {
  const { setCanvasEditor } = useWorkspaceEditors();
  const handleMount = useCanvasListeners(workspaceId, initialSnapshot, setCanvasEditor, latestSnapshotRef);
  const store = useSync({
    uri: `${syncUrl}/connect/outpost-${workspaceId}`,
    assets: inlineBase64AssetStore,
    shapeUtils: syncShapeUtils,
    bindingUtils: defaultBindingUtils,
    users,
  });

  useEffect(() => {
    if (store.status === "error") {
      onSyncFailed();
      return;
    }
    if (store.status === "loading") {
      const timer = setTimeout(onSyncFailed, SYNC_CONNECT_TIMEOUT_MS);
      return () => clearTimeout(timer);
    }
  }, [store.status, onSyncFailed]);

  return (
    <Tldraw
      store={store}
      user={currentUser}
      onMount={handleMount}
      components={components}
      colorScheme={initialColorScheme}
      shapeUtils={shapeUtils}
      licenseKey={process.env.NEXT_PUBLIC_TLDRAW_LICENSE_KEY}
    />
  );
}

function StandaloneCanvas({
  workspaceId,
  initialSnapshot,
  currentUser,
  initialColorScheme,
  latestSnapshotRef,
}: {
  workspaceId: string;
  initialSnapshot: TLEditorSnapshot | null;
  currentUser: TldrawUser;
  initialColorScheme: "light" | "dark";
  latestSnapshotRef?: React.MutableRefObject<TLEditorSnapshot | null>;
}) {
  const { setCanvasEditor } = useWorkspaceEditors();
  const handleMount = useCanvasListeners(workspaceId, initialSnapshot, setCanvasEditor, latestSnapshotRef);

  return (
    <Tldraw
      snapshot={initialSnapshot ?? undefined}
      user={currentUser}
      onMount={handleMount}
      components={components}
      colorScheme={initialColorScheme}
      shapeUtils={shapeUtils}
      licenseKey={process.env.NEXT_PUBLIC_TLDRAW_LICENSE_KEY}
    />
  );
}

export function CanvasEditor({
  workspaceId,
  initialSnapshot,
  latestSnapshotRef,
}: {
  workspaceId: string;
  initialSnapshot: TLEditorSnapshot | null;
  latestSnapshotRef?: React.MutableRefObject<TLEditorSnapshot | null>;
}) {
  const { user } = useUser();
  const { initialColorScheme, colorSchemeAtom } = useTldrawColorScheme();
  const [syncUnavailable, setSyncUnavailable] = useState(false);
  const handleSyncFailed = useCallback(() => setSyncUnavailable(true), []);
  const userId = user?.id;
  const userName = user?.fullName ?? user?.username ?? "Anonymous";
  const userImageUrl = user?.imageUrl ?? "";

  const users = useMemo(() => {
    if (!userId) return undefined;
    return {
      currentUser: atom(
        "currentUser",
        UserRecordType.create({
          id: createUserId(userId),
          name: userName,
          color: colorForUser(userId),
          imageUrl: userImageUrl,
        })
      ),
    };
  }, [userId, userName, userImageUrl]);

  const currentUser = useMemo(() => {
    if (!userId) return undefined;
    return createTLCurrentUser({
      userPreferences: computed("clerkUserPreferences", () => ({
        ...getUserPreferences(),
        id: userId,
        name: userName,
        color: colorForUser(userId),
        colorScheme: colorSchemeAtom.get(),
      })),
    });
  }, [userId, userName, colorSchemeAtom]);

  return (
    <div className="isolate h-full w-full relative [&_.tlui-layout__bottom]:bottom-4!">
      {SYNC_URL && !syncUnavailable ? (
        <SyncedCanvas
          workspaceId={workspaceId}
          initialSnapshot={initialSnapshot}
          currentUser={currentUser}
          users={users}
          syncUrl={SYNC_URL}
          initialColorScheme={initialColorScheme}
          latestSnapshotRef={latestSnapshotRef}
          onSyncFailed={handleSyncFailed}
        />
      ) : (
        <StandaloneCanvas
          workspaceId={workspaceId}
          initialSnapshot={initialSnapshot}
          currentUser={currentUser}
          initialColorScheme={initialColorScheme}
          latestSnapshotRef={latestSnapshotRef}
        />
      )}
    </div>
  );
}
