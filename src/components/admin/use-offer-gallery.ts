import { useQuery } from "@tanstack/react-query";
import { listOfferImages } from "@/lib/images/repository";
import { offerImageQueryStaleTime } from "@/lib/offers/image-url-cache";
import type { OfferImageCategory } from "@/lib/offers/types";

export const adminGalleryKey = (offerId?: string) => ["admin-offer-gallery", offerId] as const;

export function useOfferGallery(offerId: string | undefined, category: OfferImageCategory) {
  return useQuery({
    queryKey: adminGalleryKey(offerId),
    queryFn: () => listOfferImages(offerId!),
    enabled: Boolean(offerId),
    staleTime: offerImageQueryStaleTime,
    retry: false,
    select: (rows) =>
      rows
        .filter((image) => (image.category ?? "gallery") === category)
        .sort((a, b) => a.position - b.position),
  });
}
