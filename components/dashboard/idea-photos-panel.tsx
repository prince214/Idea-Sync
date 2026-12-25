"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  photoKeyFromUrl,
  removeIdeaPhoto,
  uploadIdeaPhoto,
} from "@/lib/api/idea-photos-client";
import { MAX_IDEA_PHOTOS } from "@/lib/idea-photos";
import type { IdeaTicket } from "@/lib/types";

type LocalPhoto = {
  id: string;
  previewUrl: string;
  key: string | null;
  uploading?: boolean;
  file?: File;
};

export type IdeaPhotosPanelHandle = {
  uploadPendingFiles: (ideaId: string) => Promise<IdeaTicket | null>;
};

type IdeaPhotosPanelProps = {
  ideaId: string | null;
  initialPhotos: string[];
  onTicketUpdated: (ticket: IdeaTicket) => void;
  onError?: (message: string) => void;
};

export const IdeaPhotosPanel = forwardRef<
  IdeaPhotosPanelHandle,
  IdeaPhotosPanelProps
>(function IdeaPhotosPanel(
  { ideaId, initialPhotos, onTicketUpdated, onError },
  ref
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const pendingUrls = useRef<string[]>([]);

  const initialPhotosKey = `${ideaId ?? "create"}:${initialPhotos.join("\0")}`;

  const resetFromInitial = useCallback((urls: string[]) => {
    for (const url of pendingUrls.current) {
      URL.revokeObjectURL(url);
    }
    pendingUrls.current = [];
    setPhotos(
      urls.map((url, index) => ({
        id: `saved-${index}-${url}`,
        previewUrl: url,
        key: photoKeyFromUrl(url),
      }))
    );
  }, []);

  useEffect(() => {
    resetFromInitial(initialPhotos);
  }, [initialPhotosKey, initialPhotos, resetFromInitial]);

  useEffect(() => {
    return () => {
      for (const url of pendingUrls.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  function reportError(err: unknown) {
    const message =
      err instanceof Error ? err.message : "Photo action failed";
    onError?.(message);
  }

  const uploadPendingFiles = useCallback(
    async (targetIdeaId: string): Promise<IdeaTicket | null> => {
      const pending = photosRef.current.filter((p) => p.file && !p.key);
      if (pending.length === 0) return null;

      let last: IdeaTicket | null = null;
      for (const item of pending) {
        if (!item.file) continue;
        last = await uploadIdeaPhoto(targetIdeaId, item.file);
        onTicketUpdated(last);
      }
      if (last) {
        resetFromInitial(last.photos);
      }
      return last;
    },
    [onTicketUpdated, resetFromInitial]
  );

  useImperativeHandle(ref, () => ({ uploadPendingFiles }), [
    uploadPendingFiles,
  ]);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;

    const slots = MAX_IDEA_PHOTOS - photos.length;
    if (slots <= 0) {
      onError?.(`Maximum ${MAX_IDEA_PHOTOS} photos per idea`);
      return;
    }

    const batch = Array.from(files).slice(0, slots);

    for (const file of batch) {
      const previewUrl = URL.createObjectURL(file);
      pendingUrls.current.push(previewUrl);
      const localId = `local-${crypto.randomUUID()}`;

      setPhotos((prev) => [
        ...prev,
        { id: localId, previewUrl, key: null, uploading: Boolean(ideaId), file },
      ]);

      if (!ideaId) continue;

      try {
        const ticket = await uploadIdeaPhoto(ideaId, file);
        onTicketUpdated(ticket);
        const url = ticket.photos[ticket.photos.length - 1];
        const key = photoKeyFromUrl(url);
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === localId
              ? {
                  id: key ?? localId,
                  previewUrl: url,
                  key,
                  uploading: false,
                }
              : p
          )
        );
        URL.revokeObjectURL(previewUrl);
        pendingUrls.current = pendingUrls.current.filter((u) => u !== previewUrl);
      } catch (err) {
        reportError(err);
        setPhotos((prev) => prev.filter((p) => p.id !== localId));
        URL.revokeObjectURL(previewUrl);
        pendingUrls.current = pendingUrls.current.filter((u) => u !== previewUrl);
      }
    }
  }

  async function removePhoto(photo: LocalPhoto) {
    if (!ideaId || !photo.key) {
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      if (photo.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(photo.previewUrl);
        pendingUrls.current = pendingUrls.current.filter(
          (u) => u !== photo.previewUrl
        );
      }
      return;
    }

    setPhotos((prev) =>
      prev.map((p) => (p.id === photo.id ? { ...p, uploading: true } : p))
    );
    try {
      const ticket = await removeIdeaPhoto(ideaId, photo.key);
      onTicketUpdated(ticket);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    } catch (err) {
      reportError(err);
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photo.id ? { ...p, uploading: false } : p
        )
      );
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Photos</h3>
        <span className="text-xs text-muted-foreground">
          {photos.length}/{MAX_IDEA_PHOTOS}
          {photos.length > 0 ? " · first is card thumbnail" : ""}
        </span>
      </div>

      <PhotoGrid photos={photos} onRemove={(p) => void removePhoto(p)} />

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="sr-only"
        onChange={(e) => {
          void addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <Button
        type="button"
        variant="outline"
        className="w-full border-dashed border-white/15 bg-black/20"
        disabled={photos.length >= MAX_IDEA_PHOTOS}
        onClick={() => inputRef.current?.click()}
      >
        <ImagePlus className="size-4" />
        Add photos
      </Button>
      {!ideaId && photos.some((p) => p.file) ? (
        <p className="text-xs text-muted-foreground">
          Photos upload when you create the idea.
        </p>
      ) : null}
    </section>
  );
});

function PhotoGrid({
  photos,
  onRemove,
}: {
  photos: LocalPhoto[];
  onRemove: (photo: LocalPhoto) => void;
}) {
  if (photos.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-white/10 bg-black/15 px-4 py-8 text-center text-xs text-muted-foreground">
        No photos yet. Add reference images or screenshots.
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((photo, index) => (
        <li
          key={photo.id}
          className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-white/10 bg-black/30"
        >
          <Image
            src={photo.previewUrl}
            alt=""
            fill
            className="object-cover"
            sizes="200px"
            unoptimized={
              photo.previewUrl.startsWith("blob:") ||
              photo.previewUrl.startsWith("/api/media/")
            }
          />
          {index === 0 ? (
            <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
              Thumbnail
            </span>
          ) : null}
          {photo.uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50">
              <Loader2 className="size-5 animate-spin text-white" />
            </div>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              className={cn(
                "absolute right-1.5 top-1.5 opacity-0 transition-opacity group-hover:opacity-100",
                "bg-black/70 text-white hover:bg-destructive/90"
              )}
              onClick={() => onRemove(photo)}
              aria-label="Remove photo"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}