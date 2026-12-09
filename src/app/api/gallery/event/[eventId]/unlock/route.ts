import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handleRouteError, jsonError } from "@/lib/api";
import { isSameOriginMutation } from "@/lib/auth/admin";
import {
  GALLERY_UNLOCK_COOKIE,
  parseUnlockToken,
  readUnlockedEmail,
  recordGalleryLead,
  unlockCookieOptions,
} from "@/lib/gallery/unlock";
import { createServiceClient } from "@/lib/supabase/server";
import { galleryUnlockSchema, uuidSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  try {
    if (!isSameOriginMutation(request)) return jsonError("Invalid request origin", 403);

    const { eventId } = await context.params;
    uuidSchema.parse(eventId);
    const body = galleryUnlockSchema.parse(await request.json());

    const supabase = createServiceClient();
    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id")
      .eq("id", eventId)
      .maybeSingle();
    if (eventError) throw new Error(eventError.message);
    if (!event) return jsonError("Event not found", 404);

    await recordGalleryLead(supabase, {
      eventId,
      email: body.email,
      marketingOptIn: body.marketingOptIn,
      sourcePhotoNumber: body.sourcePhotoNumber,
    });

    // Reuse this device's token if it already has a valid one; otherwise issue a new one.
    const cookieValue = (await cookies()).get(GALLERY_UNLOCK_COOKIE)?.value;
    let token = (await readUnlockedEmail(supabase, cookieValue)) ? parseUnlockToken(cookieValue) : null;
    if (!token) {
      const { data: device, error: deviceError } = await supabase
        .from("gallery_unlock_devices")
        .insert({ email: body.email })
        .select("token")
        .single();
      if (deviceError || !device) throw new Error(deviceError?.message ?? "Could not unlock gallery");
      token = device.token as string;
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(GALLERY_UNLOCK_COOKIE, token, unlockCookieOptions());
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
