"use client";

import { Search } from "lucide-react";
import { AppIcon } from "@/components/brand/app-icon";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";

type DashboardHeaderProps = {
  query: string;
  onQueryChange: (value: string) => void;
};

export function DashboardHeader({ query, onQueryChange }: DashboardHeaderProps) {
  return (
    <header className="shrink-0 border-b border-white/5 bg-background/80 px-4 py-4 backdrop-blur-sm md:px-6">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3 lg:min-w-[240px]">
          <AppIcon
            size={40}
            priority
            className="size-10 shrink-0 border border-white/10 shadow-sm shadow-sky-500/10"
          />
          <div>
            <h1 className="text-lg font-semibold tracking-tight">IdeaSync</h1>
            <p className="text-xs text-muted-foreground">
              Software Engineer&apos;s Idea Pipeline
            </p>
          </div>
        </div>

        <div className="relative flex-1 lg:max-w-xl lg:mx-auto">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search ideas, tags, tech stacks…"
            className="h-10 border-white/10 bg-muted/30 pl-9 pr-20"
          />
          <div className="pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-0.5">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </div>
        </div>

        <div className="flex items-center gap-2 lg:min-w-[140px] lg:justify-end">
          <Avatar size="sm">
            <AvatarFallback className="bg-secondary text-xs">DA</AvatarFallback>
          </Avatar>
          <span className="text-sm text-muted-foreground">@dev_alex</span>
        </div>
      </div>
    </header>
  );
}