import type { SourceTag } from "@/lib/types";

export const SOURCE_STYLES: Record<
  SourceTag,
  { label: string; className: string }
> = {
  youtube: {
    label: "#youtube",
    className: "border-red-500/30 bg-red-500/10 text-red-400",
  },
  instagram: {
    label: "#instagram",
    className: "border-pink-500/30 bg-pink-500/10 text-pink-400",
  },
  github: {
    label: "#github",
    className: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
  },
  facebook: {
    label: "#facebook",
    className: "border-blue-500/30 bg-blue-500/10 text-blue-400",
  },
  linkedin: {
    label: "#linkedin",
    className: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  },
  other: {
    label: "#other",
    className: "border-teal-500/30 bg-teal-500/10 text-teal-400",
  },
};

export const DEFAULT_THUMBNAIL: Record<SourceTag, string> = {
  youtube: "/ideas/thumb-youtube.svg",
  instagram: "/ideas/thumb-insta.svg",
  github: "/ideas/thumb-github.svg",
  facebook: "/ideas/thumb-generic.svg",
  linkedin: "/ideas/thumb-linkedin.svg",
  other: "/ideas/thumb-other.svg",
};