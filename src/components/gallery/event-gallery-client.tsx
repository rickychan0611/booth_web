"use client";

import { ImageIcon, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearGalleryCache, fetchGalleryData, readGalleryCache, writeGalleryCache } from "@/components/gallery/gallery-cache";
import { GalleryUnlockCard } from "@/components/gallery/gallery-unlock-card";
import { trackGaEvent, trackMetaCustomEvent } from "@/lib/tracking";

const PAGE_SIZE = 20;

type GalleryPreview = {
  contentType: string;
  viewUrl: string;
  width: number | null;
  height: number | null;
};

type GallerySession = {
  ticketId: string;
  queueNumber: number;
  name: string | null;
  phoneNumber: string | null;
  /** Null on locked backdrop tiles: shown as a picture only. */
  galleryUrl: string | null;
  usedAt: string | null;
  createdAt: string;
  assetCount: number;
  preview: GalleryPreview | null;
};

type Pagination = {
  page: number;
  pageSize: number;
  totalSessions: number;
  latestQueueNumber?: number;
  totalPages: number;
  totalAssets: number;
};

type EventGalleryData = {
  event: { name: string };
  locked?: boolean;
  sessions: GallerySession[];
  pagination: Pagination;
};

type EventGalleryView = EventGalleryData & { search: string };

export function EventGalleryClient({ eventId }: { eventId: string }) {
  const [eventName, setEventName] = useState("Event gallery");
  const [sessions, setSessions] = useState<GallerySession[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [sourcePhotoNumber, setSourcePhotoNumber] = useState<number | undefined>(undefined);
  const [deletingTicketId, setDeletingTicketId] = useState<string | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const restoredViewRef = useRef(false);
  const loadedRequestRef = useRef("");
  const loadedSessionsRef = useRef<{ search: string; sessions: GallerySession[] }>({ search: "", sessions: [] });

  const loadEventGallery = useCallback(async (requestedPage: number, searchQuery: string) => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: String(PAGE_SIZE),
      });
      if (searchQuery) params.set("search", searchQuery);

      const data = await fetchGalleryData<EventGalleryData>(`/api/gallery/event/${eventId}?${params.toString()}`);
      if (requestId !== requestIdRef.current) return;

      const previous = loadedSessionsRef.current;
      const merged = requestedPage === 1 || previous.search !== searchQuery
        ? data.sessions
        : [...previous.sessions, ...data.sessions];
      const nextSessions = Array.from(new Map(merged.map((session) => [session.ticketId, session])).values());
      loadedSessionsRef.current = { search: searchQuery, sessions: nextSessions };
      // Only remember unlocked views, so the gate is re-checked with the server each visit.
      if (!data.locked) {
        writeGalleryCache(`event-view:${eventId}`, { ...data, sessions: nextSessions, search: searchQuery });
      }
      setIsLocked(Boolean(data.locked));
      loadedRequestRef.current = `${eventId}:${requestedPage}:${searchQuery}`;
      setEventName(data.event.name);
      setSessions(nextSessions);
      setPagination(data.pagination);
      setPage(data.pagination.page);
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      setError(loadError instanceof Error ? loadError.message : "Event gallery not found");
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false);
    }
  }, [eventId]);

  // Guests arrive from their photo page via "Explore More Event Photos" (?from=photo).
  // Count the click here, then drop the flag so a refresh doesn't count it again.
  // ?photo=<number> says which guest photo page they came from; remembered for this tab
  // (sessionStorage) so it is still known if they reload before entering their email.
  useEffect(() => {
    const url = new URL(window.location.href);
    const storageKey = `vibo-source-photo:${eventId}`;
    const photoParam = Number(url.searchParams.get("photo"));
    if (Number.isInteger(photoParam) && photoParam > 0) {
      window.sessionStorage.setItem(storageKey, String(photoParam));
    }
    const remembered = Number(window.sessionStorage.getItem(storageKey));
    const timeout = window.setTimeout(() => {
      if (Number.isInteger(remembered) && remembered > 0) setSourcePhotoNumber(remembered);
    }, 0);

    if (url.searchParams.get("from") === "photo") {
      const photo = Number.isInteger(photoParam) && photoParam > 0 ? photoParam : undefined;
      trackGaEvent("explore_event_photos_click", { event_id: eventId, photo_number: photo });
      trackMetaCustomEvent("ExploreEventPhotos", { event_id: eventId, photo_number: photo });
    }
    if (url.searchParams.has("from") || url.searchParams.has("photo")) {
      url.searchParams.delete("from");
      url.searchParams.delete("photo");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    return () => window.clearTimeout(timeout);
  }, [eventId]);

  useEffect(() => {
    async function loadAdminSession() {
      const response = await fetch("/api/admin/auth");
      if (!response.ok) return;
      const data = await response.json();
      setIsAdmin(Boolean(data.isAdmin));
    }

    void loadAdminSession();
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextSearch = search.trim();
      if (nextSearch === debouncedSearch) return;

      setDebouncedSearch(nextSearch);
      setPage(1);
      setSessions([]);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search, debouncedSearch]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!restoredViewRef.current) {
        restoredViewRef.current = true;
        const saved = readGalleryCache<EventGalleryView>(`event-view:${eventId}`);
        if (saved) {
          loadedRequestRef.current = `${eventId}:${saved.pagination.page}:${saved.search}`;
          loadedSessionsRef.current = { search: saved.search, sessions: saved.sessions };
          setEventName(saved.event.name);
          setSessions(saved.sessions);
          setPagination(saved.pagination);
          setPage(saved.pagination.page);
          setSearch(saved.search);
          setDebouncedSearch(saved.search);
          setIsLoading(false);
          return;
        }
      }
      if (loadedRequestRef.current === `${eventId}:${page}:${debouncedSearch}`) return;
      void loadEventGallery(page, debouncedSearch);
    }, 0);

    return () => {
      window.clearTimeout(timeout);
      requestIdRef.current += 1;
    };
  }, [eventId, page, debouncedSearch, loadEventGallery]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || isLoading || !pagination || page >= pagination.totalPages) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPage((current) => Math.min(current + 1, pagination.totalPages));
        }
      },
      { rootMargin: "600px 0px" },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [isLoading, page, pagination]);

  const totalSessions = pagination?.totalSessions ?? 0;
  // Show the last photo number as the session count (falls back to the row count).
  const sessionCount = pagination?.latestQueueNumber || totalSessions;
  const isSearching = debouncedSearch.length > 0;
  const photos = sessions.filter(
    (session): session is GallerySession & { preview: GalleryPreview } =>
      session.preview?.contentType.startsWith("image/") === true &&
      Boolean(session.preview.viewUrl),
  );

  // Locked backdrop tiles have no link, so count only the sessions the visitor can open.
  const openableSessions = sessions.filter((session) => session.galleryUrl).length;
  const hiddenSessionCount = isLocked ? totalSessions : Math.max(0, totalSessions - openableSessions);
  const showGate = isLocked && !isAdmin && hiddenSessionCount > 0;

  // While the gate is up the page can't scroll; the gallery stays visible behind it.
  useEffect(() => {
    if (!showGate) return;
    const { documentElement, body } = document;
    const previous = [documentElement.style.overflow, body.style.overflow];
    documentElement.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      documentElement.style.overflow = previous[0];
      body.style.overflow = previous[1];
    };
  }, [showGate]);

    function handleUnlocked() {
    clearGalleryCache();
    loadedRequestRef.current = "";
    loadedSessionsRef.current = { search: "", sessions: [] };
    setIsLocked(false);
    setPage(1);
    void loadEventGallery(1, "");
  }

  async function deleteSession(session: GallerySession) {
    if (!window.confirm(`Permanently delete all ${session.assetCount} files in photo #${session.queueNumber}?`)) {
      return;
    }

    setDeletingTicketId(session.ticketId);
    setError("");
    try {
      const response = await fetch(`/api/admin/sessions/${session.ticketId}/assets`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not delete gallery files");

      clearGalleryCache();
      loadedSessionsRef.current.sessions = loadedSessionsRef.current.sessions.filter((item) => item.ticketId !== session.ticketId);
      setSessions((current) => current.filter((item) => item.ticketId !== session.ticketId));
      setPagination((current) => current ? {
        ...current,
        totalSessions: Math.max(0, current.totalSessions - 1),
        totalAssets: Math.max(0, current.totalAssets - data.deletedFileCount),
      } : current);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete gallery files");
    } finally {
      setDeletingTicketId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f2ef] px-4 py-8 text-neutral-950 sm:px-8">
      <div className="mx-auto w-full max-w-[1500px]">
        <header className="mb-8 text-center sm:text-left">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Event gallery</p>
            <h1 className="mt-1 text-3xl font-bold">{eventName}</h1>
            {!isLoading && !error ? (
              <p className="mt-2 text-neutral-600">
                {sessionCount} session{sessionCount === 1 ? "" : "s"}
              </p>
            ) : null}
          </div>
        </header>

        <label className={isLocked ? "hidden" : "mb-10 block"}>
          <span className="sr-only">Search by photo number or phone number</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by photo # or phone number"
              className="h-11 w-full rounded-md border border-neutral-300 bg-white pl-10 pr-4 text-sm outline-none focus:border-neutral-950"
            />
          </div>
        </label>

        {isLoading && sessions.length === 0 ? (
          <p className="text-center text-neutral-600">Loading event gallery...</p>
        ) : null}
        {error ? <p className="rounded-md bg-rose-50 p-4 text-rose-800">{error}</p> : null}

        {!isLoading && !error && sessions.length === 0 ? (
          <section className="rounded-md bg-white p-8 text-center shadow-sm">
            <ImageIcon className="mx-auto text-neutral-400" size={42} />
            <h2 className="mt-3 text-xl font-bold">{isSearching ? "No matching galleries" : "No photos yet"}</h2>
            <p className="mt-2 text-neutral-600">
              {isSearching
                ? "Try a different photo number or phone number."
                : "Guest galleries will appear here after the booth uploads photos for this event."}
            </p>
          </section>
        ) : null}

        <section aria-label="Event photos" className="grid grid-cols-2 items-start gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
          {photos.map((session, index) => {
            const image = (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={session.preview.viewUrl}
                alt={`Photo ${session.queueNumber}`}
                width={session.preview.width ?? 1200}
                height={session.preview.height ?? 800}
                loading={index < 12 ? "eager" : "lazy"}
                decoding="async"
                className="block h-auto w-full"
              />
            );

            return (
              <article
                key={session.ticketId}
                className="event-gallery-tile relative min-w-0 overflow-hidden rounded-md bg-neutral-200/60"
                style={{ animationDelay: `${Math.min(index, 18) * 45}ms` }}
              >
                {session.galleryUrl ? (
                  <Link
                    href={session.galleryUrl}
                    aria-label={`View photo ${session.queueNumber}`}
                    className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950"
                  >
                    {image}
                  </Link>
                ) : (
                  image
                )}
                <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/65 px-3 py-1 text-base font-extrabold leading-tight text-white backdrop-blur-sm sm:text-lg">
                  #{session.queueNumber}
                </span>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => void deleteSession(session)}
                    disabled={deletingTicketId === session.ticketId}
                    aria-label={`Delete all files in photo ${session.queueNumber}`}
                    className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-rose-600/90 text-white shadow hover:bg-rose-700 disabled:opacity-60"
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </article>
            );
          })}
        </section>

        {showGate ? (
          <>
            {/*
              White fade over the bottom half of the screen; the gallery shows through above it.
              Its own top-level fixed layer with an explicit z-index and GPU layer, so mobile
              Safari can't paint the animated tiles over it (it did when nested in the
              scrolling dialog layer).
            */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-x-0 bottom-0 z-40 h-1/2 transform-gpu bg-gradient-to-t from-white/90 via-white/70 to-transparent"
            />
          <div className="fixed inset-0 z-50 overflow-y-auto">
            {/* Padding leaves room for the card's shadow; only very short screens scroll. */}
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Continue to the event gallery"
              className="relative grid min-h-full place-items-center px-4 py-12"
            >
              <GalleryUnlockCard
                eventId={eventId}
                sourcePhotoNumber={sourcePhotoNumber}
                onUnlocked={handleUnlocked}
              />
            </div>
          </div>
          </>
        ) : null}

        <div ref={loadMoreRef} className="grid h-24 place-items-center" aria-live="polite">
          {isLoading && sessions.length > 0 ? (
            <span
              aria-label="Loading more photos"
              className="h-7 w-7 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-800"
            />
          ) : null}
        </div>
      </div>
    </main>
  );
}
