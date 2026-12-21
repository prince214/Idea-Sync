import type { IdeaStatus } from "@/lib/types";

export const KANBAN_COLUMNS: {
  status: IdeaStatus;
  title: string;
  showDropZone: boolean;
}[] = [
  { status: "new", title: "NEW", showDropZone: false },
  { status: "refined", title: "REFINED", showDropZone: false },
  { status: "in_progress", title: "IN PROGRESS", showDropZone: false },
  { status: "done", title: "DONE", showDropZone: false },
];