"use client";

import { useState } from "react";
import Image from "next/image";
import type { DraggableAttributes } from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import { GripVertical, Lightbulb, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { descriptionPreview } from "@/lib/description-html";
import { formatCreatedDateLong } from "@/lib/format-created";
import type { IdeaTicket } from "@/lib/types";
import { CreatedRelative } from "@/components/dashboard/created-relative";
import { SourceBadge } from "@/components/dashboard/source-badge";
import { TechTags } from "@/components/dashboard/tech-tags";

type IdeaCardProps = {
  ticket: IdeaTicket;
  isDragging?: boolean;
  dragHandleListeners?: SyntheticListenerMap;
  dragHandleAttributes?: DraggableAttributes;
  onOpen?: () => void;
  onDelete?: () => Promise<boolean>;
};

export function IdeaCard({
  ticket,
  isDragging,
  dragHandleListeners,
  dragHandleAttributes,
  onOpen,
  onDelete,
}: IdeaCardProps) {
  const { status } = ticket;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!onDelete) return;
    setDeleting(true);
    try {
      const ok = await onDelete();
      if (ok) setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
    <article
      className={cn(
        "group relative flex gap-2 rounded-lg border border-board-card-border bg-board-card p-2.5 shadow-sm transition-shadow hover:border-white/15",
        isDragging && "opacity-40 shadow-none",
        onOpen && "cursor-pointer"
      )}
    >
      <button
        type="button"
        className="mt-0.5 flex shrink-0 cursor-grab touch-none text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing"
        aria-label="Drag idea"
        {...dragHandleAttributes}
        {...dragHandleListeners}
      >
        <GripVertical className="size-4" />
      </button>

      {onDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="absolute top-1.5 right-1.5 z-10 text-muted-foreground opacity-70 transition-opacity hover:text-destructive md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          aria-label={`Delete ${ticket.ticketCode}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setConfirmDelete(true);
          }}
        >
          <Trash2 className="size-3.5" />
        </Button>
      ) : null}

      <div
        className={cn("min-w-0 flex-1 space-y-2", onOpen && "cursor-pointer")}
        role={onOpen ? "button" : undefined}
        tabIndex={onOpen ? 0 : undefined}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (!onOpen) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
      >
        <div className="flex gap-2">
          <IdeaCardThumbnail
            key={`${ticket.id}-${ticket.photos[0] ?? "none"}`}
            ticket={ticket}
          />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <span className="font-mono text-[10px] font-medium leading-none tracking-wide text-muted-foreground">
              {ticket.ticketCode}
            </span>
            <SourceBadge source={ticket.source} />
          </div>
        </div>

        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
          {ticket.title}
        </h3>

        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {status === "in_progress" && ticket.progressLabel
            ? `${descriptionPreview(ticket.description)} — ${ticket.progressLabel}`
            : descriptionPreview(ticket.description)}
        </p>

        <TechTags tags={ticket.techTags} />

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2 text-[10px] text-muted-foreground">
          <span>{formatCreatedDateLong(ticket.createdAt)}</span>
          <CreatedRelative createdAt={ticket.createdAt} />
        </footer>
      </div>
    </article>

    {onDelete ? (
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {ticket.ticketCode}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the card from your board. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => void handleDelete()}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    ) : null}
    </>
  );
}

function IdeaCardThumbnail({ ticket }: { ticket: IdeaTicket }) {
  const [imageFailed, setImageFailed] = useState(false);
  const hasPhoto = ticket.photos.length > 0;

  if (!hasPhoto || imageFailed) {
    return (
      <div
        className="flex h-14 w-[4.5rem] shrink-0 items-center justify-center rounded-md border border-white/5 bg-muted/30 text-sky-400/80"
        aria-hidden
      >
        <Lightbulb className="size-6" strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <div className="relative h-14 w-[4.5rem] shrink-0 overflow-hidden rounded-md border border-white/5 bg-muted/30">
      <Image
        src={ticket.thumbnail}
        alt=""
        width={72}
        height={56}
        className="h-full w-full object-cover"
        unoptimized={ticket.thumbnail.startsWith("/api/media/")}
        onError={() => setImageFailed(true)}
      />
    </div>
  );
}