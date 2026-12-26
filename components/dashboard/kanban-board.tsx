"use client";

import type { ReactNode } from "react";
import { Suspense, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { KANBAN_COLUMNS } from "@/lib/kanban-config";
import type { IdeaStatus } from "@/lib/types";
import { useKanbanBoard } from "@/hooks/use-kanban-board";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { KanbanColumn } from "@/components/dashboard/kanban-column";
import { IdeaCard } from "@/components/dashboard/idea-card";
import { IdeaEditorModal } from "@/components/dashboard/idea-editor-modal";
import type { IdeaTicket } from "@/lib/types";
import type { SaveIdeaInput } from "@/hooks/use-kanban-board";
import { ShareImportNotice } from "@/components/dashboard/share-import-notice";
import { PwaInstallBanner } from "@/components/pwa/pwa-install-banner";

type EditorTarget =
  | { mode: "closed" }
  | { mode: "create"; status: IdeaStatus }
  | { mode: "edit"; id: string };

const COLUMN_IDS = new Set<string>([
  "new",
  "refined",
  "in_progress",
  "done",
]);

function isIdeaStatus(value: string): value is IdeaStatus {
  return COLUMN_IDS.has(value);
}

export function KanbanBoard() {
  const {
    query,
    setQuery,
    columns,
    moveTicket,
    createTicket,
    updateTicket,
    deleteTicket,
    replaceTicket,
    getTicketById,
    isLoading,
    error,
    reload,
  } = useKanbanBoard();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorTarget>({ mode: "closed" });

  const editorOpen = editor.mode !== "closed";
  const editorTicket =
    editor.mode === "edit" ? getTicketById(editor.id) ?? null : null;
  const createDefaultStatus =
    editor.mode === "create" ? editor.status : "new";

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const activeTicket = activeId ? getTicketById(activeId) : undefined;

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const ticketId = String(active.id);
    const overId = String(over.id);

    if (isIdeaStatus(overId)) {
      void moveTicket(ticketId, overId);
      return;
    }

    const overTicket = getTicketById(overId);
    if (overTicket) {
      void moveTicket(ticketId, overTicket.status);
    }
  }

  const isDragging = activeId !== null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <DashboardHeader query={query} onQueryChange={setQuery} />
      <PwaInstallBanner />
      <Suspense fallback={null}>
        <ShareImportNotice onReload={reload} />
      </Suspense>

      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <BoardArea>
          {isLoading ? (
            <BoardState message="Loading ideas…" />
          ) : error ? (
            <BoardState message={error} actionLabel="Retry" onAction={() => void reload()} />
          ) : (
            <BoardColumns
              columns={columns}
              isDragging={isDragging}
              onOpenTicket={(ticket) =>
                setEditor({ mode: "edit", id: ticket.id })
              }
              onAddTicket={(status) =>
                setEditor({ mode: "create", status })
              }
              onDeleteTicket={async (ticket) => {
                const ok = await deleteTicket(ticket.id);
                if (ok && editor.mode === "edit" && editor.id === ticket.id) {
                  setEditor({ mode: "closed" });
                }
                return ok;
              }}
            />
          )}
        </BoardArea>

        {editor.mode !== "closed" ? (
          <IdeaEditorModal
            mode={editor.mode === "create" ? "create" : "edit"}
            ticket={editorTicket}
            defaultStatus={createDefaultStatus}
            open={
              editor.mode === "create" ||
              (editor.mode === "edit" && editorTicket !== null)
            }
            onOpenChange={(open) => {
              if (!open) setEditor({ mode: "closed" });
            }}
            onSave={async (input: SaveIdeaInput) => {
              if (editor.mode === "create") {
                return createTicket(input);
              }
              if (editor.mode === "edit") {
                return updateTicket(editor.id, input);
              }
              return null;
            }}
            onTicketUpdated={replaceTicket}
            onDelete={
              editor.mode === "edit"
                ? async () => deleteTicket(editor.id)
                : undefined
            }
          />
        ) : null}

        <DragOverlay dropAnimation={null}>
          {activeTicket ? <IdeaCard ticket={activeTicket} /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function BoardState({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <main className="flex min-h-0 flex-1 items-center justify-center p-8">
      <div className="max-w-md text-center">
        <p className="text-sm text-muted-foreground">{message}</p>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="mt-4 text-sm font-medium text-sky-400 hover:text-sky-300"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </main>
  );
}

function BoardArea({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
  );
}

function BoardColumns({
  columns,
  isDragging,
  onOpenTicket,
  onAddTicket,
  onDeleteTicket,
}: {
  columns: ReturnType<typeof useKanbanBoard>["columns"];
  isDragging: boolean;
  onOpenTicket: (ticket: IdeaTicket) => void;
  onAddTicket: (status: IdeaStatus) => void;
  onDeleteTicket: (ticket: IdeaTicket) => Promise<boolean>;
}) {
  return (
    <main className="scrollbar-board min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
      <div className="mx-auto flex h-full min-h-0 max-w-[1600px] items-stretch gap-4 px-4 py-5 md:px-6">
        {KANBAN_COLUMNS.map((column) => (
          <KanbanColumn
            key={column.status}
            status={column.status}
            title={column.title}
            tickets={columns[column.status]}
            showDropZone={column.showDropZone}
            isDragging={isDragging}
            showSparkle={column.status === "done"}
            onOpenTicket={onOpenTicket}
            onAddTicket={() => onAddTicket(column.status)}
            onDeleteTicket={onDeleteTicket}
          />
        ))}
      </div>
    </main>
  );
}