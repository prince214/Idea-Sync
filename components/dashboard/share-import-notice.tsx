"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

type ShareImportNoticeProps = {
  onReload: () => void;
};

export function ShareImportNotice({ onReload }: ShareImportNoticeProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const shared = searchParams.get("shared");
    if (!shared) return;

    if (shared === "1") {
      const code = searchParams.get("idea");
      const photoFailed = searchParams.get("photo") === "failed";
      const aiFallback = searchParams.get("ai") === "fallback";
      const aiError = searchParams.get("aiError");
      void onReload();
      let suffix = "";
      if (photoFailed) suffix += " (screenshot upload failed)";
      if (aiFallback) {
        suffix += aiError
          ? ` (AI draft skipped: ${aiError})`
          : " (AI draft skipped — set GEMINI_API_KEY)";
      }
      setMessage(
        code ? `Added ${code}${suffix}.` : `Shared idea added.${suffix}`
      );
    } else if (shared === "error") {
      const err = searchParams.get("message");
      setMessage(err ? `Share failed: ${err}` : "Share failed.");
    }

    router.replace("/", { scroll: false });
  }, [searchParams, onReload, router]);

  if (!message) return null;

  return (
    <div className="mx-4 mt-3 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-center text-sm text-sky-200">
      {message}
    </div>
  );
}