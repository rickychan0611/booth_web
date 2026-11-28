// Browser memory only: a full reload still requests fresh gallery data.
const CACHE_TTL = 2 * 60 * 1000;
const MAX_ENTRIES = 100;
const entries = new Map<string, { expiresAt: number; value: unknown }>();

export function readGalleryCache<T>(key: string): T | undefined {
  const entry = entries.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    entries.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function writeGalleryCache(key: string, value: unknown) {
  entries.delete(key);
  entries.set(key, { expiresAt: Date.now() + CACHE_TTL, value });
  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!);
}

export function clearGalleryCache() {
  entries.clear();
}

export async function fetchGalleryData<T>(url: string): Promise<T> {
  const cached = readGalleryCache<Promise<T>>(url);
  if (cached) return cached;

  const request = (async () => {
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Gallery not found");
    return data as T;
  })();
  writeGalleryCache(url, request);
  try {
    return await request;
  } catch (error) {
    if (entries.get(url)?.value === request) entries.delete(url);
    throw error;
  }
}
