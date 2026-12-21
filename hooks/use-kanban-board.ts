"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { filterIdeas, groupByStatus } from "@/lib/ideas-utils";
import type { IdeaStatus, IdeaTicket, SourceTag } from "@/lib/types";

export type SaveIdeaInput = {
  title: string;
  description: string;
  source: SourceTag;
  status: IdeaStatus;
  techTags: string[];
  sourceUrl?: string | null;
};

async function readIdeaResponse(res: Response) {
  return (await res.json()) as { idea?: IdeaTicket; error?: string };
}

export function useKanbanBoard() {
  const [tickets, setTickets] = useState<IdeaTicket[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadIdeas = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/ideas", { cache: "no-store" });
      const data = (await res.json()) as {
        ideas?: IdeaTicket[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load ideas");
      }
      setTickets(data.ideas ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ideas");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadIdeas();
  }, [loadIdeas]);

  const filtered = useMemo(
    () => filterIdeas(tickets, query),
    [tickets, query]
  );

  const columns = useMemo(() => groupByStatus(filtered), [filtered]);

  const replaceTicket = useCallback((idea: IdeaTicket) => {
    setTickets((prev) => {
      const i = prev.findIndex((t) => t.id === idea.id);
      if (i === -1) return [idea, ...prev];
      const next = [...prev];
      next[i] = idea;
      return next;
    });
  }, []);

  const moveTicket = useCallback(
    async (ticketId: string, status: IdeaStatus) => {
      const previous = tickets;
      setTickets((prev) =>
        prev.map((ticket) =>
          ticket.id === ticketId ? { ...ticket, status } : ticket
        )
      );

      try {
        const res = await fetch(`/api/ideas/${encodeURIComponent(ticketId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const data = await readIdeaResponse(res);
        if (!res.ok || !data.idea) {
          throw new Error(data.error ?? "Failed to update idea");
        }
        replaceTicket(data.idea);
      } catch {
        setTickets(previous);
      }
    },
    [tickets, replaceTicket]
  );

  const createTicket = useCallback(
    async (input: SaveIdeaInput): Promise<IdeaTicket | null> => {
      try {
        const res = await fetch("/api/ideas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await readIdeaResponse(res);
        if (!res.ok || !data.idea) {
          throw new Error(data.error ?? "Failed to create idea");
        }
        setTickets((prev) => [data.idea!, ...prev]);
        return data.idea;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create idea");
        return null;
      }
    },
    []
  );

  const updateTicket = useCallback(
    async (
      ticketId: string,
      input: Partial<SaveIdeaInput>
    ): Promise<IdeaTicket | null> => {
      const previous = tickets;
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId ? ({ ...t, ...input } as IdeaTicket) : t
        )
      );

      try {
        const res = await fetch(`/api/ideas/${encodeURIComponent(ticketId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await readIdeaResponse(res);
        if (!res.ok || !data.idea) {
          throw new Error(data.error ?? "Failed to update idea");
        }
        replaceTicket(data.idea);
        return data.idea;
      } catch (err) {
        setTickets(previous);
        setError(err instanceof Error ? err.message : "Failed to update idea");
        return null;
      }
    },
    [tickets, replaceTicket]
  );

  const deleteTicket = useCallback(async (ticketId: string): Promise<boolean> => {
    const previous = tickets;
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
    try {
      const res = await fetch(`/api/ideas/${encodeURIComponent(ticketId)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to delete idea");
      }
      return true;
    } catch (err) {
      setTickets(previous);
      setError(err instanceof Error ? err.message : "Failed to delete idea");
      return false;
    }
  }, [tickets]);

  const getTicketById = useCallback(
    (id: string) => tickets.find((t) => t.id === id),
    [tickets]
  );

  return {
    query,
    setQuery,
    columns,
    moveTicket,
    createTicket,
    updateTicket,
    deleteTicket,
    replaceTicket,
    getTicketById,
    filteredCount: filtered.length,
    isLoading,
    error,
    reload: loadIdeas,
  };
}