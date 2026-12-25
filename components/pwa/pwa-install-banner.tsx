"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // Safari iOS
    ("standalone" in navigator &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true)
  );
}

export function PwaInstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [dismissed, setDismissed] = useState(false);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;

    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBip);
    if (isIos()) setShowIosHint(true);

    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  if (isStandalone() || dismissed) return null;

  if (deferred) {
    return (
      <div className="flex items-center justify-between gap-3 border-b border-sky-500/20 bg-sky-500/10 px-4 py-2 text-sm">
        <span className="text-sky-100">Install IdeaSync to share from other apps</span>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            type="button"
            className="h-8 gap-1.5 bg-sky-600 hover:bg-sky-500"
            onClick={() => {
              void deferred.prompt().then(() => setDeferred(null));
            }}
          >
            <Download className="size-3.5" />
            Install
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            type="button"
            className="text-muted-foreground"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>
    );
  }

  if (showIosHint) {
    return (
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-black/20 px-4 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Share2 className="size-3.5 shrink-0" />
          Tap Share → Add to Home Screen to install
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
        >
          <X className="size-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="border-b border-white/5 bg-black/15 px-4 py-2 text-center text-xs text-muted-foreground">
      Install: Chrome <span className="font-medium text-foreground">⋮</span> menu →{" "}
      <span className="text-foreground">Install app</span> or use the address-bar install icon
      after you have visited once or twice.
    </div>
  );
}