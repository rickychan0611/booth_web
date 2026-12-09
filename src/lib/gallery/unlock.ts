import type { SupabaseClient } from "@supabase/supabase-js";
import { uuidSchema } from "@/lib/validation";

/** httpOnly cookie that remembers a device which already unlocked event galleries. */
export const GALLERY_UNLOCK_COOKIE = "vibo_gallery_unlock";

/** Sessions shown to visitors who have not entered an email yet. */
export const FREE_PREVIEW_SESSIONS = 2;

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function unlockCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  };
}

/** Returns the token if the cookie value is a well-formed device token, otherwise null. */
export function parseUnlockToken(value: string | null | undefined) {
  if (!value) return null;
  return uuidSchema.safeParse(value).success ? value : null;
}

/** The email a device unlocked with, or null when the device has not unlocked. */
export async function readUnlockedEmail(supabase: SupabaseClient, cookieValue: string | null | undefined) {
  const token = parseUnlockToken(cookieValue);
  if (!token) return null;

  const { data, error } = await supabase
    .from("gallery_unlock_devices")
    .select("email")
    .eq("token", token)
    .maybeSingle();
  if (error) {
    // Fail closed (show the preview) rather than break the gallery, e.g. before the
    // gallery_unlock_devices migration has been applied.
    console.error("Could not read gallery unlock", error.message);
    return null;
  }
  return (data?.email as string | undefined) ?? null;
}

/** Records (or refreshes) a lead for an event. Opt-in only ever turns on, never off. */
export async function recordGalleryLead(
  supabase: SupabaseClient,
  lead: { eventId: string; email: string; marketingOptIn?: boolean },
) {
  const row = { event_id: lead.eventId, email: lead.email, marketing_opt_in: true };
  const { error } = lead.marketingOptIn
    ? await supabase.from("gallery_leads").upsert(row, { onConflict: "event_id,email" })
    : await supabase
        .from("gallery_leads")
        .upsert({ ...row, marketing_opt_in: false }, { onConflict: "event_id,email", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
