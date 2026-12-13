import type { Query, QueryClient } from "@tanstack/react-query";
import { offerImageQueryStaleTime } from "./image-url-cache";
import type { OfferImage, PublicOffer } from "./types";

function containsUrl(offer: PublicOffer, url: string) {
  return (
    offer.heroImageUrl === url ||
    offer.resortMap?.signedUrl === url ||
    [
      offer.images,
      offer.storyImages,
      offer.accommodationImages,
      offer.trainingImages,
      offer.resortImages,
    ].some((images) => images?.some((image) => image.signedUrl === url))
  );
}

function ownsStaleUrl({ queryKey, state }: Query, url: string) {
  const age = Date.now() - state.dataUpdatedAt;
  // Even a reused signature has at least 15 minutes left on delivery.
  if (!state.data || age < offerImageQueryStaleTime) return false;
  switch (queryKey[0]) {
    case "admin-offer-images":
      return [...(state.data as Map<string, string>).values()].includes(url);
    case "admin-offer-gallery":
      return (state.data as OfferImage[]).some((image) => image.signedUrl === url);
    case "published-offers":
    case "home-offers":
    case "published-offer":
    case "admin-preview-offer": {
      const offers = [state.data as PublicOffer | PublicOffer[]].flat();
      return offers.some(
        (offer) => (offer.imageUrlsFreshUntil ?? Infinity) <= Date.now() && containsUrl(offer, url),
      );
    }
    default:
      return false;
  }
}

export function recoverExpiredOfferImages(client: QueryClient) {
  // One recovery per query result, even if several lazy images fail together
  // or the refetch fails. Never sign a URL supplied by the DOM directly.
  const attempted = new WeakMap<Query, number>();
  function onError(event: Event) {
    if (!(event.target instanceof HTMLImageElement)) return;
    const url = event.target.getAttribute("src");
    if (!url) return;
    void client.refetchQueries(
      {
        type: "active",
        predicate: (query) => {
          if (attempted.get(query) === query.state.dataUpdateCount || !ownsStaleUrl(query, url)) {
            return false;
          }
          attempted.set(query, query.state.dataUpdateCount);
          return true;
        },
      },
      { cancelRefetch: false },
    );
  }
  document.addEventListener("error", onError, true);
  return () => document.removeEventListener("error", onError, true);
}
