import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearGalleryCache, fetchGalleryData, readGalleryCache, writeGalleryCache } from "./gallery-cache";

describe("gallery navigation cache", () => {
  beforeEach(() => {
    clearGalleryCache();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("reuses gallery requests on return visits and deduplicates concurrent loads", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ assets: ["photo"] }) });
    vi.stubGlobal("fetch", fetchMock);
    const [first, second] = await Promise.all([fetchGalleryData("/gallery/a"), fetchGalleryData("/gallery/a")]);
    expect(first).toEqual(second);
    expect(await fetchGalleryData("/gallery/a")).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await fetchGalleryData("/gallery/b");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fetches fresh data after two minutes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ assets: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    await fetchGalleryData("/gallery/a");
    vi.advanceTimersByTime(120_000);
    await fetchGalleryData("/gallery/a");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries failed requests instead of caching errors", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Unavailable" }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ assets: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchGalleryData("/gallery/a")).rejects.toThrow("Unavailable");
    await expect(fetchGalleryData("/gallery/a")).resolves.toEqual({ assets: [] });
  });

  it("clears cached views and requests after gallery changes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ assets: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    writeGalleryCache("event-view:a", { search: "42", pagination: { page: 3 } });
    expect(readGalleryCache("event-view:a")).toEqual({ search: "42", pagination: { page: 3 } });
    await fetchGalleryData("/gallery/a");
    clearGalleryCache();
    expect(readGalleryCache("event-view:a")).toBeUndefined();
    await fetchGalleryData("/gallery/a");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
