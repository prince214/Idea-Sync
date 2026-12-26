"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { IdeaCard } from "@/components/dashboard/idea-card";
import type { IdeaTicket } from "@/lib/types";

type DraggableIdeaCardProps = {
  ticket: IdeaTicket;
  onOpen?: (ticket: IdeaTicket) => void;
  onDelete?: (ticket: IdeaTicket) => Promise<boolean>;
};

export function DraggableIdeaCard({
  ticket,
  onOpen,
  onDelete,
}: DraggableIdeaCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: ticket.id,
      data: { ticket },
    });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div ref={setNodeRef} style={style}>
      <IdeaCard
        ticket={ticket}
        isDragging={isDragging}
        dragHandleAttributes={attributes}
        dragHandleListeners={listeners}
        onOpen={onOpen ? () => onOpen(ticket) : undefined}
        onDelete={onDelete ? () => onDelete(ticket) : undefined}
      />
    </div>
  );
}