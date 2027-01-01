export type IdeaStatus = "new" | "refined" | "in_progress" | "done";

export type SourceTag =
  | "youtube"
  | "instagram"
  | "github"
  | "facebook"
  | "linkedin"
  | "other";

export type Priority = "high" | "med" | "low";

export type IdeaTicket = {
  id: string;
  /** Public code shown in the UI, e.g. IDEA-100 */
  ticketCode: string;
  status: IdeaStatus;
  title: string;
  description: string;
  source: SourceTag;
  techTags: string[];
  thumbnail: string;
  /** Ordered photo URLs (`/api/media/...`); first entry drives the card thumbnail. */
  photos: string[];
  /** Original capture / ticket creation time (immutable when status changes). */
  createdAt: string;
  updatedAt: string;
  progressLabel?: string;
  sourceUrl?: string;
  summaryBullets?: { title: string; detail: string }[];
};