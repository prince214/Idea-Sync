import { cn } from "@/lib/utils";

type TechTagsProps = {
  tags: string[];
  className?: string;
};

export function TechTags({ tags, className }: TechTagsProps) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {tags.map((tag) => (
        <span
          key={tag}
          className="text-[10px] font-medium text-muted-foreground"
        >
          #{tag}
        </span>
      ))}
    </div>
  );
}