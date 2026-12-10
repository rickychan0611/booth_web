/** Vibo's social accounts, used in guest share captions and the photo page follow button. */
export const INSTAGRAM_HANDLE = "vibobooth";
export const INSTAGRAM_URL = "https://www.instagram.com/vibobooth/";
export const BRAND_HASHTAG = "vibobooth";
// No Facebook Page yet. When there is one, add it here and a follow button next to Instagram:
// export const FACEBOOK_PAGE_URL = "https://www.facebook.com/<page>";

const MAX_HASHTAG_LENGTH = 60;

/**
 * Turns free text into a hashtag body (without "#"): non letters/digits are dropped and words
 * are joined, each starting with a capital so the tag stays readable.
 * "7CD Xmas Party 2026" → "7CDXmasParty2026". Returns null when nothing usable is left.
 */
export function toHashtag(value: string | null | undefined): string | null {
  if (!value) return null;
  const tag = value
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")
    .slice(0, MAX_HASHTAG_LENGTH);
  return tag || null;
}

/**
 * Cleans an admin-entered hashtag (with or without "#"). Unlike toHashtag it keeps the
 * admin's own capitalisation, e.g. "#7cd_party" → "7cdparty".
 */
export function normalizeHashtag(value: string | null | undefined): string | null {
  if (!value) return null;
  const tag = value.replace(/[^\p{L}\p{N}]+/gu, "").slice(0, MAX_HASHTAG_LENGTH);
  return tag || null;
}

/** The event's hashtag: the admin's override if set, else one built from the event name. */
export function eventHashtag(eventName: string, override?: string | null): string | null {
  return normalizeHashtag(override) ?? toHashtag(eventName);
}

/** Preset caption guests post with their photo or video. */
export function buildShareCaption({
  eventName,
  hashtag,
  isVideo = false,
}: {
  eventName: string;
  hashtag?: string | null;
  isVideo?: boolean;
}) {
  const tags = [`#${BRAND_HASHTAG}`];
  if (hashtag && hashtag.toLowerCase() !== BRAND_HASHTAG) tags.push(`#${hashtag}`);
  const opener = isVideo ? `My video from ${eventName}! 🎥` : `Had a blast at ${eventName}! 📸`;
  return `${opener} Photo booth by @${INSTAGRAM_HANDLE} ${tags.join(" ")}`;
}
