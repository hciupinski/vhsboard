import { OfferRepositoryError } from "./offer-repository-error";

const reuseWindowMs = 45 * 60 * 1000;
// A reused URL has at least 15 minutes left when returned to a query.
export const offerImageQueryStaleTime = 5 * 60 * 1000;

type Scope = "public" | "admin";
type Entry = { expiresAt: number; pending: Promise<string | undefined>; signedUrl?: string };
const entries = {
  public: new Map<string, Entry>(),
  admin: new Map<string, Entry>(),
};

export function clearOfferImageUrlCache(offerId?: string) {
  for (const cache of Object.values(entries)) {
    if (offerId === undefined) cache.clear();
    else {
      const prefix = `offers/${offerId}/`;
      for (const path of cache.keys()) {
        if (path.startsWith(prefix)) cache.delete(path);
      }
    }
  }
}

export function removeOfferImageUrl(path: string) {
  for (const cache of Object.values(entries)) cache.delete(path);
}

// A list/detail can combine old and newly signed paths. Preserve its earliest
// refresh deadline when the repository maps those URLs into React Query data.
const freshnessByResult = new WeakMap<Map<string, string>, number>();
export const imageUrlsFreshUntil = (urls: Map<string, string>) => freshnessByResult.get(urls);

export async function readCachedImageUrls(
  scope: Scope,
  paths: string[],
  signPaths: (paths: string[]) => Promise<Map<string, string>>,
) {
  const result = new Map<string, string>();
  if (typeof window === "undefined" || !paths.length) return result;
  const cache = entries[scope];
  const now = Date.now();
  for (const [path, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(path);
  }

  const requested = [...new Set(paths.filter(Boolean))];
  const missing = requested.filter((path) => !cache.has(path));
  if (missing.length) {
    const batch = signPaths(missing);
    for (const path of missing) {
      const entry: Entry = {
        expiresAt: now + reuseWindowMs,
        pending: batch.then((urls) => urls.get(path)),
      };
      cache.set(path, entry);
    }
  }

  const requestedEntries = requested.map((path) => ({ path, entry: cache.get(path)! }));
  await Promise.all(
    requestedEntries.map(async ({ path, entry }) => {
      try {
        const url = await entry.pending;
        if (cache.get(path) !== entry) return;
        if (url) entry.signedUrl = url;
        else cache.delete(path);
      } catch (error) {
        if (cache.get(path) === entry) cache.delete(path);
        if (error instanceof OfferRepositoryError) throw error;
        throw new OfferRepositoryError("Nie udało się pobrać obrazów oferty.", { cause: error });
      }
    }),
  );
  let freshUntil = Infinity;
  for (const { path, entry } of requestedEntries) {
    if (cache.get(path) === entry && entry.signedUrl && Date.now() < entry.expiresAt) {
      result.set(path, entry.signedUrl);
      freshUntil = Math.min(freshUntil, entry.expiresAt);
    }
  }
  if (result.size) freshnessByResult.set(result, freshUntil);
  return result;
}
