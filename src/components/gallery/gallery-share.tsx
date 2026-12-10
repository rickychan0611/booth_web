import { readGalleryCache, writeGalleryCache } from "@/components/gallery/gallery-cache";
import { buildShareCaption } from "@/lib/social";

export type GalleryAsset = {
  id: string;
  kind: string;
  contentType: string;
  viewUrl: string;
  downloadUrl: string;
};

export type NativeShareOutcome = "shared" | "cancelled" | "unsupported";

function assetFilename(asset: GalleryAsset) {
  if (asset.kind === "video") return "vibo-session.mp4";
  if (asset.contentType.includes("png")) return "vibo-photo.png";
  return "vibo-photo.jpg";
}

export function shareTextForAsset(asset: GalleryAsset, eventName: string, hashtag?: string | null) {
  return buildShareCaption({
    eventName,
    hashtag,
    isVideo: asset.kind === "video" || asset.contentType.startsWith("video/"),
  });
}

/**
 * Copies the caption so guests can paste it on Instagram/Facebook, which drop shared text.
 * Resolves false instead of throwing (no clipboard API, permission denied, page not focused).
 */
export async function copyShareCaption(caption: string): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(caption);
    return true;
  } catch {
    return false;
  }
}

export function shareFileUrl(galleryToken: string, assetId: string) {
  return `/api/gallery/${galleryToken}/assets/${assetId}`;
}

export async function loadShareFile(galleryToken: string, asset: GalleryAsset): Promise<File | null> {
  const cacheKey = `share-file:${galleryToken}:${asset.id}`;
  const cached = readGalleryCache<File>(cacheKey);
  if (cached) return cached;
  try {
    const response = await fetch(shareFileUrl(galleryToken, asset.id));
    if (!response.ok) {
      return null;
    }

    const blob = await response.blob();
    const file = new File([blob], assetFilename(asset), {
      type: asset.contentType || blob.type || "application/octet-stream",
    });
    writeGalleryCache(cacheKey, file);
    return file;
  } catch {
    return null;
  }
}

export async function tryNativeShareAsset({
  eventName,
  shareText,
  sharePageUrl,
  shareFile,
}: {
  eventName: string;
  shareText: string;
  sharePageUrl: string;
  shareFile?: File | null;
}): Promise<NativeShareOutcome> {
  if (typeof navigator.share !== "function") {
    return "unsupported";
  }

  try {
    if (shareFile && navigator.canShare?.({ files: [shareFile] })) {
      await navigator.share({
        title: eventName,
        text: shareText,
        files: [shareFile],
      });
      return "shared";
    }

    await navigator.share({
      title: eventName,
      text: shareText,
      url: sharePageUrl,
    });
    return "shared";
  } catch (shareError) {
    if (shareError instanceof Error && shareError.name === "AbortError") {
      return "cancelled";
    }
    return "unsupported";
  }
}
