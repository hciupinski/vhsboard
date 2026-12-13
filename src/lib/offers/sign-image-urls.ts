import { supabase } from "../supabase";
import { OfferRepositoryError } from "./offer-repository-error";
import { readCachedImageUrls } from "./image-url-cache";

const signatureLifetimeSeconds = 3600;

async function signPaths(paths: string[]) {
  const { data, error } = await supabase.storage
    .from("offer-images")
    .createSignedUrls(paths, signatureLifetimeSeconds);
  if (error || !Array.isArray(data)) {
    throw new OfferRepositoryError("Nie udało się pobrać obrazów oferty.", { cause: error });
  }
  const urls = new Map<string, string>();
  for (const row of data) {
    if (typeof row?.path !== "string" || typeof row.signedUrl !== "string" || row.error) continue;
    try {
      if (new URL(row.signedUrl).protocol === "https:") urls.set(row.path, row.signedUrl);
    } catch {
      // Malformed rows leave the corresponding image placeholder in place.
    }
  }
  return urls;
}

export const resolveOfferImageUrls = (scope: "public" | "admin", paths: string[]) =>
  readCachedImageUrls(scope, paths, signPaths);
