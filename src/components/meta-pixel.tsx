"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { flushPendingMetaEvents, isPrivateTrackingPath, trackMetaPageView } from "@/lib/tracking";

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Fbq;
  loaded: boolean;
  version: string;
  disablePushState?: boolean;
};

type PixelWindow = Window & { fbq?: Fbq; _fbq?: Fbq };

/** Meta's base snippet, as code: defines the fbq queue and loads fbevents.js once. */
function ensureMetaPixel(pixelId: string) {
  const w = window as PixelWindow;
  if (w.fbq) return;

  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  // Only send the events this site fires: no automatic history or button tracking.
  fbq.disablePushState = true;
  w.fbq = fbq;
  w._fbq ??= fbq;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);

  fbq("set", "autoConfig", false, pixelId);
  fbq("init", pixelId);
}

/**
 * Meta (Facebook / Instagram) Pixel. Set NEXT_PUBLIC_META_PIXEL_ID to enable.
 *
 * Sends one PageView per page, including client-side navigations. Private pages
 * (a guest's own photo link, admin, staff, booth) are skipped so their URLs are never
 * sent to Meta, and the pixel isn't loaded at all until a public page is visited.
 */
export function MetaPixel() {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  const pathname = usePathname();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pixelId || !/^\d+$/.test(pixelId)) return;
    if (isPrivateTrackingPath(pathname)) return;
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;

    ensureMetaPixel(pixelId);
    trackMetaPageView();
    flushPendingMetaEvents();
  }, [pixelId, pathname]);

  return null;
}
