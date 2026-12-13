import { queryOptions } from "@tanstack/react-query";
import type { OfferKind, PublicOffer } from "./types";

function offerStaleTime({
  state,
}: {
  state: { data?: PublicOffer[] | PublicOffer | null | undefined; dataUpdatedAt: number };
}) {
  const offers = Array.isArray(state.data) ? state.data : state.data ? [state.data] : [];
  let duration = 45 * 60 * 1000;
  for (const offer of offers) {
    if (offer.imageUrlsFreshUntil !== undefined) {
      duration = Math.min(duration, offer.imageUrlsFreshUntil - state.dataUpdatedAt);
    }
  }
  return Math.max(0, duration);
}

export const publishedOffersQueryOptions = (kind: OfferKind = "trip") =>
  queryOptions({
    queryKey: ["published-offers", kind] as const,
    queryFn: async () => {
      const { listPublishedOffers } = await import("./public-repository");
      return listPublishedOffers(kind);
    },
    staleTime: offerStaleTime,
    refetchOnMount: "always",
  });

export const homeOffersQueryOptions = () =>
  queryOptions({
    queryKey: ["home-offers"] as const,
    queryFn: async () => {
      const { listPublishedOffers } = await import("./public-repository");
      const offers = await Promise.all([
        listPublishedOffers("trip"),
        listPublishedOffers("day_camp"),
      ]);
      return offers.flat();
    },
    staleTime: offerStaleTime,
    refetchOnMount: "always",
  });

export const offerDetailQueryOptions = (slug: string, kind: OfferKind = "trip", preview = false) =>
  queryOptions({
    queryKey: preview
      ? (["admin-preview-offer", kind, slug] as const)
      : (["published-offer", kind, slug] as const),
    queryFn: async () => {
      if (preview) {
        const { getAdminPreviewOfferBySlug } = await import("./admin-repository");
        return getAdminPreviewOfferBySlug(slug, kind);
      }

      const { getPublishedOfferBySlug } = await import("./public-repository");
      return getPublishedOfferBySlug(slug, kind);
    },
    staleTime: offerStaleTime,
    refetchOnMount: "always",
  });

export const publishedOfferQueryOptions = (slug: string, kind: OfferKind = "trip") =>
  offerDetailQueryOptions(slug, kind);
