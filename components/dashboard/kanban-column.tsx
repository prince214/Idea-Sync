"use client";

import { useDroppable } from "@dnd-kit/core";
import { MoreHorizontal, Plus, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { IdeaTicket, IdeaStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DraggableIdeaCard } from "@/components/dashboard/draggable-idea-card";

type KanbanColumnProps = {
  status: IdeaStatus;
  title: string;
  tickets: IdeaTicket[];
  showDropZone: boolean;
  isDragging: boolean;
  showSparkle?: boolean;
  onOpenTicket?: (ticket: IdeaTicket) => void;
  onAddTicket?: () => void;
  onDeleteTicket?: (ticket: IdeaTicket) => Promise<boolean>;
};

export function KanbanColumn({
  status,
  title,
  tickets,
  showDropZone,
  isDragging,
  showSparkle,
  onOpenTicket,
  onAddTicket,
  onDeleteTicket,
}: KanbanColumnProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: status,
    data: { status },
  });

  return (
    <section className="flex h-full min-h-0 w-[min(100%,19rem)] shrink-0 flex-col">
      <header className="mb-3 flex shrink-0 items-center gap-2 px-1">
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground">
          {title}
        </h2>
        <Badge variant="secondary" className="h-5 min-w-5 justify-center px-1.5">
          {tickets.length}
        </Badge>
        <div className="ml-auto flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            type="button"
            className="text-muted-foreground"
            onClick={onAddTicket}
          >
            <Plus className="size-3.5" />
            <span className="sr-only">Add idea</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground"
                />
              }
            >
              <MoreHorizontal className="size-3.5" />
              <span className="sr-only">Column options</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Sort by date</DropdownMenuItem>
              <DropdownMenuItem>Collapse column</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/5 bg-board-column p-2 transition-colors",
          isOver && "border-sky-500/40 bg-sky-500/5"
        )}
      >
        <div className="scrollbar-board min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain pr-0.5">
          <div className="flex flex-col gap-2.5 pb-1">
            {tickets.map((ticket) => (
              <DraggableIdeaCard
                key={ticket.id}
                ticket={ticket}
                onOpen={onOpenTicket}
                onDelete={onDeleteTicket}
              />
            ))}
            {showSparkle && <ColumnSparkle />}
          </div>
        </div>

        {(showDropZone || isDragging) && status !== "refined" && (
          <div
            className={cn(
              "mt-2 flex h-16 shrink-0 items-center justify-center rounded-lg border border-dashed text-center text-xs text-muted-foreground",
              isOver
                ? "border-sky-500/50 bg-sky-500/10 text-sky-300"
                : "border-white/10 bg-black/10"
            )}
          >
            Drop here to move
          </div>
        )}
      </div>
    </section>
  );
}

function ColumnSparkle() {
  return (
    <div className="pointer-events-none flex justify-end px-2 pt-6 opacity-25">
      <Sparkles className="size-8 text-sky-300/80" aria-hidden />
    </div>
  );
}