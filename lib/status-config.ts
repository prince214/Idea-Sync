import type { IdeaStatus } from "@/lib/types";

export const STATUS_OPTIONS: {
  value: IdeaStatus;
  label: string;
  dotClass: string;
}[] = [
  { value: "new", label: "New", dotClass: "bg-sky-400" },
  { value: "refined", label: "Refined", dotClass: "bg-violet-400" },
  {
    value: "in_progress",
    label: "In Progress",
    dotClass: "bg-amber-400",
  },
  { value: "done", label: "Done", dotClass: "bg-emerald-400" },
];

export function statusLabel(status: IdeaStatus): string {
  return STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status;
}

export function nextStatus(status: IdeaStatus): IdeaStatus | null {
  const order: IdeaStatus[] = ["new", "refined", "in_progress", "done"];
  const i = order.indexOf(status);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
}