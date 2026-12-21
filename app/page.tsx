import { KanbanBoard } from "@/components/dashboard/kanban-board";

export default function Home() {
  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-background">
      <KanbanBoard />
    </div>
  );
}