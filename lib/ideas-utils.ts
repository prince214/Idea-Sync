import type { IdeaStatus, IdeaTicket } from "@/lib/types";

export function groupByStatus(
  tickets: IdeaTicket[]
): Record<IdeaStatus, IdeaTicket[]> {
  return {
    new: tickets.filter((t) => t.status === "new"),
    refined: tickets.filter((t) => t.status === "refined"),
    in_progress: tickets.filter((t) => t.status === "in_progress"),
    done: tickets.filter((t) => t.status === "done"),
  };
}

export function filterIdeas(tickets: IdeaTicket[], query: string): IdeaTicket[] {
  const q = query.trim().toLowerCase();
  if (!q) return tickets;
  return tickets.filter((ticket) => {
    const haystack = [
      ticket.title,
      ticket.description,
      ticket.source,
      ...ticket.techTags,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}