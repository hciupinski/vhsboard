import { resolveOfferImageUrls } from "./sign-image-urls";
import { supabase } from "../supabase";
import { mapOfferDetailRow, mapOfferListRow } from "./mapper";
import { publishedOfferSeoRowSchema } from "./schema";
import type { OfferKind, PublicOffer, PublishedOfferSeoRecord } from "./types";
import { readOfferImageRows } from "./image-rows";
import { OfferRepositoryError } from "./offer-repository-error";

export { OfferRepositoryError } from "./offer-repository-error";

const PUBLISHED_STATUS = "published";
const LIST_COLUMNS =
  "id,slug,offer_kind,activity,title,subtitle,short_description,location,start_date,end_date,duration_days,duration_days_confirmed,duration_nights,audience,group_size_min,group_size_max,price_from,currency,booking_url,show_last_places_badge,hero_image,status";
const DETAIL_COLUMNS = `${LIST_COLUMNS},description`;
const SEO_COLUMNS = "slug,updated_at,offer_kind";

const rethrowAsRepositoryError = (error: unknown, message: string): never => {
  if (error instanceof OfferRepositoryError) {
    throw error;
  }

  throw new OfferRepositoryError(message, { cause: error });
};

const ensureRows = (data: unknown, message: string): unknown[] => {
  if (!Array.isArray(data)) {
    throw new OfferRepositoryError(message);
  }

  return data;
};

const getStringField = (value: unknown, field: string): string | null => {
  if (typeof value !== "object" || value === null || !(field in value)) {
    return null;
  }

  const fieldValue = Object.entries(value).find(([key]) => key === field)?.[1];
  return typeof fieldValue === "string" && fieldValue.length > 0 ? fieldValue : null;
};

const extractImagePaths = (rows: unknown[], field: string): string[] =>
  rows.flatMap((row) => {
    const path = getStringField(row, field);
    return path === null ? [] : [path];
  });

export const resolvePublishedImageUrls = (paths: string[]) =>
  resolveOfferImageUrls("public", paths);

export const listPublishedOffers = async (kind: OfferKind = "trip"): Promise<PublicOffer[]> => {
  try {
    const { data, error } = await supabase
      .from("offers")
      .select(
        kind === "day_camp"
          ? `${LIST_COLUMNS},term0start:description->terms->0->>startDate,term0end:description->terms->0->>endDate,term1start:description->terms->1->>startDate,term1end:description->terms->1->>endDate`
          : LIST_COLUMNS,
      )
      .eq("status", PUBLISHED_STATUS)
      .eq("offer_kind", kind)
      .in("activity", kind === "trip" ? ["surf", "snow"] : ["wake", "snow"]);

    if (error) {
      throw new OfferRepositoryError("Nie udało się pobrać opublikowanych ofert.", {
        cause: error,
      });
    }

    const rows = ensureRows(data, "Nie udało się odczytać opublikowanych ofert.");
    const signedUrls = await resolvePublishedImageUrls(extractImagePaths(rows, "hero_image"));

    return rows.map((row) => mapOfferListRow(row, signedUrls));
  } catch (error) {
    return rethrowAsRepositoryError(error, "Nie udało się pobrać opublikowanych ofert.");
  }
};

export const listPublishedOfferSeoRecords = async (): Promise<PublishedOfferSeoRecord[]> => {
  try {
    const { data, error } = await supabase
      .from("offers")
      .select(SEO_COLUMNS)
      .eq("status", PUBLISHED_STATUS)
      .in("activity", ["surf", "snow", "wake"]);

    if (error) {
      throw new OfferRepositoryError("Nie udało się pobrać danych SEO ofert.", { cause: error });
    }

    return ensureRows(data, "Nie udało się odczytać danych SEO ofert.").map((row) => {
      const parsed = publishedOfferSeoRowSchema.parse(row);
      return { slug: parsed.slug, updatedAt: parsed.updated_at, offerKind: parsed.offer_kind };
    });
  } catch (error) {
    return rethrowAsRepositoryError(error, "Nie udało się pobrać danych SEO ofert.");
  }
};

export const getPublishedOfferBySlug = async (
  slug: string,
  kind: OfferKind = "trip",
): Promise<PublicOffer | null> => {
  try {
    const { data: offerData, error: offerError } = await supabase
      .from("offers")
      .select(DETAIL_COLUMNS)
      .eq("slug", slug)
      .eq("status", PUBLISHED_STATUS)
      .eq("offer_kind", kind)
      .in("activity", kind === "trip" ? ["surf", "snow"] : ["wake", "snow"])
      .maybeSingle();

    if (offerError) {
      throw new OfferRepositoryError("Nie udało się pobrać oferty.", { cause: offerError });
    }

    if (offerData === null) {
      return null;
    }

    const { data: imageData, error: imageError } = await readOfferImageRows(
      getStringField(offerData, "id") ?? "",
    );

    if (imageError) {
      throw new OfferRepositoryError("Nie udało się pobrać obrazów oferty.", { cause: imageError });
    }

    const imageRows = ensureRows(imageData, "Nie udało się odczytać obrazów oferty.");
    const paths = [
      ...extractImagePaths([offerData], "hero_image"),
      ...extractImagePaths(imageRows, "storage_path"),
    ];
    const signedUrls = await resolvePublishedImageUrls(paths);

    return mapOfferDetailRow(offerData, imageRows, signedUrls);
  } catch (error) {
    return rethrowAsRepositoryError(error, "Nie udało się pobrać oferty.");
  }
};
