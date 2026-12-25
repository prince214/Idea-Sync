"use client";

import { useState } from "react";
import Image from "next/image";
import type { DraggableAttributes } from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import { GripVertical, Lightbulb } from "lucide-react";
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
};

export function IdeaCard({
  ticket,
  isDragging,
  dragHandleListeners,
  dragHandleAttributes,
  onOpen,
}: IdeaCardProps) {
  const { status } = ticket;

  return (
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