import { NextResponse } from "next/server";
import { hostCookieName, unlockCookieOptions } from "@/lib/gallery/unlock";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Host link: /host/<event-slug>. Remembers this device as the event's host (cookie, no
 * email, no lead recorded) and opens the full event gallery.
 */
export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await context.params;
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase();

  if (!/^[a-z0-9-]{1,120}$/.test(slug)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const { data: event } = await createServiceClient()
    .from("events")
    .select("id, slug")
    .eq("slug", slug)
    .maybeSingle();

  if (!event?.slug) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const response = NextResponse.redirect(new URL(`/gallery/event/${event.id}`, request.url));
  response.cookies.set(hostCookieName(event.id), event.slug, unlockCookieOptions());
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
