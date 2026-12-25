export type UrlMetadata = {
  title: string | null;
  description: string | null;
  author: string | null;
  tags: string[];
  /** Preview image URL from provider metadata (e.g. SocialAPIs). */
  imageUrl?: string | null;
};