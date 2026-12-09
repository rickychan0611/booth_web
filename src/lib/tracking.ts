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

/**
 * The page path reported to Google Analytics. A guest's own photo link is replaced by a
 * generic "/gallery/photo" so the private link never reaches Google. Query strings are
 * dropped. Keep in sync with GA_SANITIZE_SNIPPET below.
 */
export function gaPagePath(pathname: string) {
  if (pathname.startsWith("/gallery/event/")) return pathname;
  if (pathname.startsWith("/gallery/") && pathname.length > "/gallery/".length) return "/gallery/photo";
  return pathname;
}

/** Same rule as gaPagePath, as plain JS for the inline GA config script. */
export const GA_SANITIZE_SNIPPET = `
  function viboGaPath(p) {
    if (p.indexOf('/gallery/event/') === 0) return p;
    if (p.indexOf('/gallery/') === 0 && p.length > '/gallery/'.length) return '/gallery/photo';
    return p;
  }
  function viboGaContext() {
    var ref = document.referrer || '';
    if (ref.indexOf(location.origin) === 0) {
      try { ref = location.origin + viboGaPath(new URL(ref).pathname); } catch (e) { ref = location.origin; }
    }
    return { page_location: location.origin + viboGaPath(location.pathname), page_referrer: ref };
  }
`;

function gaPageContext() {
  let referrer = document.referrer || "";
  if (referrer.startsWith(window.location.origin)) {
    try {
      referrer = window.location.origin + gaPagePath(new URL(referrer).pathname);
    } catch {
      referrer = window.location.origin;
    }
  }
  return {
    page_location: window.location.origin + gaPagePath(window.location.pathname),
    page_referrer: referrer,
  };
}

function gtagCall(...args: unknown[]) {
  const w = window as TrackingWindow;
  if (w.gtag) {
    w.gtag(...args);
    return;
  }
  // gtag.js reads queued commands from dataLayer; entries must be Arguments objects.
  w.dataLayer = w.dataLayer || [];
  const gtagQueue = function () {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  } as (...queued: unknown[]) => void;
  gtagQueue(...args);
}

/**
 * Google Analytics event. Works on every page, including a guest's photo page: the page
 * address sent with it is the sanitized one from gaPagePath. Queued until gtag.js loads.
 */
export function trackGaEvent(name: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  gtagCall("event", name, { ...gaPageContext(), ...params });
}

/**
 * Updates the page address GA uses for every later hit (including its automatic ones)
 * and sends a page_view. Called on client-side navigations by <GaPageViews />.
 */
export function trackGaPageView() {
  if (typeof window === "undefined") return;
  const context = gaPageContext();
  gtagCall("set", context);
  gtagCall("event", "page_view", { ...context, page_title: document.title });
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
