type TrackingWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
  fbq?: (...args: unknown[]) => void;
};

/**
 * Pages whose URL is a private access link (a guest's own photos) or staff-only.
 * Never send these to third-party trackers: the URL alone grants access to the photos.
 */
export function isPrivateTrackingPath(pathname: string) {
  if (pathname.startsWith("/gallery/event/")) return false;
  return /^\/(gallery|admin|staff|booth)(\/|$)/.test(pathname);
}

function onPrivatePage() {
  return typeof window === "undefined" || isPrivateTrackingPath(window.location.pathname);
}

/** Google Analytics event. Queued in dataLayer if gtag.js hasn't loaded yet. */
export function trackGaEvent(name: string, params: Record<string, unknown> = {}) {
  if (onPrivatePage()) return;
  const w = window as TrackingWindow;
  if (w.gtag) {
    w.gtag("event", name, params);
    return;
  }
  // gtag.js reads queued commands from dataLayer; entries must be Arguments objects.
  w.dataLayer = w.dataLayer || [];
  const gtagQueue = function () {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  } as (...args: unknown[]) => void;
  gtagQueue("event", name, params);
}

const pendingMetaCalls: unknown[][] = [];

function callMeta(...args: unknown[]) {
  if (onPrivatePage()) return;
  const fbq = (window as TrackingWindow).fbq;
  if (fbq) fbq(...args);
  else if (pendingMetaCalls.length < 50) pendingMetaCalls.push(args);
}

/** Sends Meta calls made before the pixel was set up. Called by <MetaPixel />. */
export function flushPendingMetaEvents() {
  const fbq = (window as TrackingWindow).fbq;
  if (!fbq) return;
  for (const args of pendingMetaCalls.splice(0)) fbq(...args);
}

/** Meta Pixel standard event, e.g. "Lead" or "CompleteRegistration". */
export function trackMetaEvent(name: string, params: Record<string, unknown> = {}) {
  callMeta("track", name, params);
}

/** Meta Pixel custom event (shows under Custom events in Events Manager). */
export function trackMetaCustomEvent(name: string, params: Record<string, unknown> = {}) {
  callMeta("trackCustom", name, params);
}

export function trackMetaPageView() {
  callMeta("track", "PageView");
}
