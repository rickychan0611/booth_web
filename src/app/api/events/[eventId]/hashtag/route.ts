import { NextResponse } from "next/server";
import { handleRouteError, jsonError } from "@/lib/api";
import { getAdminUser, isSameOriginMutation } from "@/lib/auth/admin";
import { mergeEventBranding } from "@/lib/events/branding";
import { eventHashtag, normalizeHashtag } from "@/lib/social";
import { createServiceClient } from "@/lib/supabase/server";
import { eventHashtagSchema, uuidSchema } from "@/lib/validation";

/** Admin: set or clear the event hashtag guests' share captions use (stored in events.branding). */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  try {
    if (!isSameOriginMutation(request)) return jsonError("Invalid request origin", 403);
    if (!(await getAdminUser())) return jsonError("Administrator sign-in required", 401);

    const { eventId } = await context.params;
    uuidSchema.parse(eventId);

    const body = eventHashtagSchema.parse(await request.json());
    const override = normalizeHashtag(body.hashtag);
    if (body.hashtag.replace(/[\s#]/g, "") && !override) {
      return jsonError("Use letters and numbers only", 400);
    }

    const supabase = createServiceClient();
    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id, name, branding")
      .eq("id", eventId)
      .single();

    if (eventError || !event) {
      return jsonError("Event not found", 404);
    }

    const branding = mergeEventBranding(event.branding, { eventHashtag: override ?? undefined });
    if (!override) {
      delete branding.eventHashtag;
    }

    const { error: updateError } = await supabase
      .from("events")
      .update({ branding })
      .eq("id", eventId);

    if (updateError) {
      throw new Error(updateError.message);
    }

    return NextResponse.json({
      override,
      hashtag: eventHashtag(event.name, override),
      branding,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
