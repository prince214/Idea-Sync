"use client";

import { useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  Loader2,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { SourceBadge } from "@/components/dashboard/source-badge";
import {
  IdeaDescriptionEditor,
  type IdeaDescriptionEditorHandle,
} from "@/components/dashboard/idea-description-editor";
import { cn } from "@/lib/utils";
import { descriptionToHtml } from "@/lib/description-html";
import {
  formatCreatedDateLong,
  formatCreatedRelative,
} from "@/lib/format-created";
import {
  IdeaPhotosPanel,
  type IdeaPhotosPanelHandle,
} from "@/components/dashboard/idea-photos-panel";
import { STATUS_OPTIONS, nextStatus, statusLabel } from "@/lib/status-config";
import { SOURCE_STYLES } from "@/lib/source-styles";
import type { IdeaStatus, IdeaTicket, SourceTag } from "@/lib/types";
import { buttonVariants } from "@/components/ui/button";
import type { SaveIdeaInput } from "@/hooks/use-kanban-board";

const SOURCE_OPTIONS = Object.keys(SOURCE_STYLES) as SourceTag[];
const EMPTY_PHOTO_URLS: string[] = [];

type IdeaEditorModalProps = {
  mode: "create" | "edit";
  ticket: IdeaTicket | null;
  defaultStatus: IdeaStatus;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (input: SaveIdeaInput) => Promise<IdeaTicket | null>;
  onTicketUpdated?: (ticket: IdeaTicket) => void;
  onDelete?: () => Promise<boolean>;
};

export function IdeaEditorModal({
  mode,
  ticket,
  defaultStatus,
  open,
  onOpenChange,
  onSave,
  onTicketUpdated,
  onDelete,
}: IdeaEditorModalProps) {
  const editorRef = useRef<IdeaDescriptionEditorHandle>(null);
  const photosRef = useRef<IdeaPhotosPanelHandle>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<IdeaStatus>("new");
  const [source, setSource] = useState<SourceTag>("other");
  const [sourceUrl, setSourceUrl] = useState("");
  const [techTags, setTechTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editorKey, setEditorKey] = useState("new");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && ticket) {
      setTitle(ticket.title);
      setStatus(ticket.status);
      setSource(ticket.source);
      setSourceUrl(ticket.sourceUrl ?? "");
      setTechTags(ticket.techTags);
      setEditorKey(ticket.id);
    } else {
      setTitle("");
      setStatus(defaultStatus);
      setSource("other");
      setSourceUrl("");
      setTechTags([]);
      setEditorKey(`create-${defaultStatus}-${Date.now()}`);
    }
    setTagInput("");
    setPhotoError(null);
  }, [open, mode, ticket, defaultStatus]);

  const linkUrl = sourceUrl.trim();
  const advance = nextStatus(status);

  async function handleSave() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    setSaving(true);
    const input: SaveIdeaInput = {
      title: trimmedTitle,
      description: editorRef.current?.getHtml() ?? "<p></p>",
      source,
      status,
      techTags,
      sourceUrl: sourceUrl.trim() || null,
    };
    try {
      const saved = await onSave(input);
      if (!saved) return;

      if (photosRef.current) {
        try {
          const withPhotos = await photosRef.current.uploadPendingFiles(
            saved.id
          );
          if (withPhotos) onTicketUpdated?.(withPhotos);
        } catch (err) {
          setPhotoError(
            err instanceof Error ? err.message : "Failed to upload photos"
          );
          onTicketUpdated?.(saved);
          return;
        }
      }

      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!onDelete) return;
    setDeleting(true);
    const ok = await onDelete();
    setDeleting(false);
    setConfirmDelete(false);
    if (ok) onOpenChange(false);
  }

  function addTag() {
    const tag = tagInput.trim().replace(/^#/, "");
    if (!tag || techTags.includes(tag)) return;
    setTechTags((prev) => [...prev, tag]);
    setTagInput("");
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[min(92vh,880px)] w-[min(96vw,1100px)] max-w-none gap-0 overflow-hidden border-white/10 bg-[oklch(0.19_0.022_252)] p-0 sm:max-w-none"
        >
          <DialogTitle className="sr-only">
            {mode === "create" ? "New idea" : title || "Edit idea"}
          </DialogTitle>

          <header className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <div className="flex items-center gap-2">
              {mode === "edit" && ticket ? (
                <span className="font-mono text-xs text-muted-foreground">
                  {ticket.ticketCode}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">New idea</span>
              )}
              <SourceBadge source={source} />
            </div>
            <div className="flex items-center gap-1">
              {linkUrl ? (
                <a
                  href={linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "icon-sm",
                  })}
                >
                  <ExternalLink className="size-4" />
                </a>
              ) : null}
              {mode === "edit" && onDelete ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground"
                      />
                    }
                  >
                    <MoreHorizontal className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="size-3.5" />
                      Delete idea
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                onClick={() => onOpenChange(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
          </header>

          <div className="grid max-h-[calc(92vh-3.25rem)] overflow-y-auto lg:grid-cols-[1fr_280px]">
            <div className="space-y-5 border-white/10 p-5 lg:border-r">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Idea title"
                className="border-white/10 bg-black/20 text-xl font-semibold"
              />

              <section className="space-y-2">
                <h3 className="text-sm font-medium">Description</h3>
                <IdeaDescriptionEditor
                  ref={editorRef}
                  editorKey={editorKey}
                  contentHtml={
                    mode === "edit" && ticket
                      ? descriptionToHtml(ticket)
                      : "<p></p>"
                  }
                />
              </section>

              <IdeaPhotosPanel
                key={editorKey}
                ref={photosRef}
                ideaId={mode === "edit" && ticket ? ticket.id : null}
                initialPhotos={ticket?.photos ?? EMPTY_PHOTO_URLS}
                onTicketUpdated={(t) => onTicketUpdated?.(t)}
                onError={setPhotoError}
              />
              {photoError ? (
                <p className="text-xs text-destructive">{photoError}</p>
              ) : null}
            </div>

            <aside className="flex flex-col gap-5 p-5">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Status</Label>
                <Select
                  value={status}
                  onValueChange={(value) => {
                    if (value) setStatus(value as IdeaStatus);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{statusLabel(status)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={cn("size-2 rounded-full", opt.dotClass)}
                          />
                          {opt.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator className="bg-white/10" />

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Source</Label>
                <Select
                  value={source}
                  onValueChange={(value) => {
                    if (value) setSource(value as SourceTag);
                  }}
                >
                  <SelectTrigger className="w-full capitalize">
                    <SelectValue>{source}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCE_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s} className="capitalize">
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="Original link (optional)"
                  className="border-white/10 bg-black/20 text-xs"
                />
                {linkUrl ? (
                  <a
                    href={linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "w-full justify-center inline-flex items-center gap-2"
                    )}
                  >
                    Open Original Link
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Tech stack</Label>
                <div className="flex flex-wrap gap-1.5">
                  {techTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setTechTags((prev) => prev.filter((t) => t !== tag))
                      }
                      className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                      title="Remove tag"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1">
                  <Input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    placeholder="Add tag"
                    className="h-8 border-white/10 bg-black/20 text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={addTag}
                  >
                    <Plus className="size-3.5" />
                  </Button>
                </div>
              </div>

              {mode === "edit" && ticket ? (
                <div className="space-y-2 border-t border-white/10 pt-4">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-right text-foreground/90">
                      {formatCreatedDateLong(ticket.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">Last updated</span>
                    <span
                      className="text-right text-foreground/90"
                      title={formatCreatedDateLong(ticket.updatedAt)}
                    >
                      {formatCreatedRelative(ticket.updatedAt)}
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="mt-auto space-y-2 pt-4">
                <Button
                  className="w-full bg-violet-600 text-white hover:bg-violet-500"
                  type="button"
                  disabled={saving || !title.trim()}
                  onClick={() => void handleSave()}
                >
                  {saving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : mode === "create" ? (
                    "Create idea"
                  ) : (
                    "Save changes"
                  )}
                </Button>
                {mode === "edit" && advance ? (
                  <Button
                    variant="outline"
                    className="w-full"
                    type="button"
                    onClick={() => {
                      setStatus(advance);
                    }}
                  >
                    Move to {statusLabel(advance)} →
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  className="w-full"
                  type="button"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
              </div>
            </aside>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this idea?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the card from your board. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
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
    </>
  );
}