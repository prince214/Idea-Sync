import { NextResponse } from "next/server";
import { ingestAndroidShare } from "@/lib/share/ingest-share";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const { idea, photoUploadFailed, aiDrafted, aiError } =
      await ingestAndroidShare(form);

    const url = new URL("/", request.url);
    url.searchParams.set("shared", "1");
    url.searchParams.set("idea", idea.ticketCode);
    if (photoUploadFailed) {
      url.searchParams.set("photo", "failed");
    }
    if (!aiDrafted) {
      url.searchParams.set("ai", "fallback");
      if (aiError) {
        url.searchParams.set("aiError", aiError.slice(0, 100));
      }
    }

    return NextResponse.redirect(url, 303);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Share ingest failed";
    const url = new URL("/", request.url);
    url.searchParams.set("shared", "error");
    url.searchParams.set("message", message.slice(0, 120));
    return NextResponse.redirect(url, 303);
  }
}