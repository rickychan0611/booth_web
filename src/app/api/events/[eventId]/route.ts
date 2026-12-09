import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  type S3Client,
} from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { handleRouteError, jsonError } from "@/lib/api";
import { getAdminUser, isSameOriginMutation } from "@/lib/auth/admin";
import { readEventBranding } from "@/lib/events/branding";
import { createR2Client, r2BucketName } from "@/lib/r2/client";
import { createServiceClient } from "@/lib/supabase/server";
import { updateEventSchema, uuidSchema } from "@/lib/validation";

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  try {
    const { eventId } = await context.params;
    uuidSchema.parse(eventId);

    const body = updateEventSchema.parse(await request.json());
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("events")
      .update({
        name: body.name,
        slug: slugify(body.name),
      })
      .eq("id", eventId)
      .select("*")
      .single();

    if (error || !data) {
      return jsonError("Event not found", 404);
    }

    return NextResponse.json({ event: data });
  } catch (error) {
    return handleRouteError(error);
  }
}

async function listKeysWithPrefix(r2: S3Client, bucket: string, prefix: string) {
  const keys: string[] = [];
  let continuationToken: string | undefined;

  do {
    const page = await r2.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );
    for (const object of page.Contents ?? []) {
      if (object.Key) keys.push(object.Key);
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);

  return keys;
}

async function deleteKeys(r2: S3Client, bucket: string, keys: string[]) {
  // DeleteObjects accepts at most 1000 keys per request.
  for (let start = 0; start < keys.length; start += 1000) {
    const batch = keys.slice(start, start + 1000);
    const result = await r2.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      }),
    );
    if (result.Errors?.length) {
      const first = result.Errors[0];
      throw new Error(
        `Unable to delete ${result.Errors.length} stored file(s): ${first.Key ?? "unknown"} (${first.Message ?? first.Code ?? "error"})`,
      );
    }
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  try {
    if (!isSameOriginMutation(request)) return jsonError("Invalid request origin", 403);
    if (!(await getAdminUser())) return jsonError("Administrator sign-in required", 401);

    const { eventId } = await context.params;
    uuidSchema.parse(eventId);

    const supabase = createServiceClient();
    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id, branding")
      .eq("id", eventId)
      .single();
    if (eventError || !event) return jsonError("Event not found", 404);

    const { data: assets, error: assetError } = await supabase
      .from("photo_assets")
      .select("r2_key")
      .eq("event_id", eventId);
    if (assetError) throw new Error(assetError.message);

    const r2 = createR2Client();
    const bucket = r2BucketName();

    // Everything uploaded for an event lives under events/<id>/; also include
    // keys recorded in the database in case any were stored elsewhere.
    const keys = new Set(await listKeysWithPrefix(r2, bucket, `events/${eventId}/`));
    for (const asset of assets ?? []) keys.add(asset.r2_key);
    const bannerKey = readEventBranding(event.branding).galleryBannerR2Key;
    if (bannerKey) keys.add(bannerKey);

    // Remove stored files first: if this fails, the event stays and can be retried.
    await deleteKeys(r2, bucket, [...keys]);

    // Cascades to tickets, photo_assets and queue_actions.
    const { error: deleteError } = await supabase.from("events").delete().eq("id", eventId);
    if (deleteError) throw new Error(deleteError.message);

    return NextResponse.json({ deletedEventId: eventId, deletedFileCount: keys.size });
  } catch (error) {
    return handleRouteError(error);
  }
}
