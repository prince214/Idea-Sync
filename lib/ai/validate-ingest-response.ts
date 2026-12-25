import type { ParsedIngestIdea } from "@/lib/ai/parsed-idea";

const URL_ONLY_HALLUCINATION =
  /short[- ]form|viral[- ]ready|auto[- ]caption|reel editor|video editor|direct publishing|scene detection/i;

/** Reject generic “build an Instagram tool” outputs when we only had a bare link. */
export function isLikelyUrlOnlyHallucination(
  result: ParsedIngestIdea,
  input: { hasSubstantiveContent: boolean; hasProviderMetadata?: boolean }
): boolean {
  if (input.hasProviderMetadata && /^open link to add details$/i.test(result.title)) {
    return true;
  }
  if (input.hasSubstantiveContent) return false;
  const blob = `${result.title}\n${result.descriptionHtml}`;
  return URL_ONLY_HALLUCINATION.test(blob);
}