import { cn } from "@/lib/utils";
import { SOURCE_STYLES } from "@/lib/source-styles";
import type { SourceTag } from "@/lib/types";

type SourceBadgeProps = {
  source: SourceTag;
  className?: string;
};

export function SourceBadge({ source, className }: SourceBadgeProps) {
  const style = SOURCE_STYLES[source];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        style.className,
        className
      )}
    >
      {style.label}
    </span>
  );
}