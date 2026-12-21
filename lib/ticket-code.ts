const PREFIX = "IDEA-";
/** First assigned number (displays as IDEA-100). */
export const FIRST_TICKET_NUMBER = 100;

export function formatTicketCode(sequence: number): string {
  return `${PREFIX}${String(sequence).padStart(3, "0")}`;
}

export function parseTicketCodeNumber(code: string): number | null {
  if (!code.startsWith(PREFIX)) return null;
  const n = Number.parseInt(code.slice(PREFIX.length), 10);
  return Number.isFinite(n) ? n : null;
}

/** @deprecated Use stored `ticketCode` on ideas. */
export function legacyTicketCodeFromId(id: string): string {
  const digits = id.replace(/\D/g, "");
  const n = digits ? Number.parseInt(digits, 10) : id.length * 17;
  return formatTicketCode(100 + (n % 900));
}

export async function allocateNextTicketCode(db: {
  prepare: D1Database["prepare"];
}): Promise<string> {
  const row = await db
    .prepare(
      `SELECT ticket_code FROM ideas
       WHERE ticket_code IS NOT NULL
       ORDER BY CAST(SUBSTR(ticket_code, 6) AS INTEGER) DESC
       LIMIT 1`
    )
    .first<{ ticket_code: string }>();

  if (!row?.ticket_code) {
    return formatTicketCode(FIRST_TICKET_NUMBER);
  }

  const current = parseTicketCodeNumber(row.ticket_code);
  const next = (current ?? FIRST_TICKET_NUMBER - 1) + 1;
  return formatTicketCode(next);
}