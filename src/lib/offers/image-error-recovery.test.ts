import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { recoverExpiredOfferImages } from "./image-error-recovery";

const minute = 60_000;
const oldUrl = "https://example.test/a?token=old";
const nextUrl = "https://example.test/a?token=new";
const image = document.createElement("img");

function fail(src: string) {
  image.src = src;
  document.body.append(image);
  image.dispatchEvent(new Event("error"));
}

describe("expired offer images on a continuously open page", () => {
  const client = new QueryClient();
  afterEach(() => {
    image.remove();
    client.clear();
    vi.useRealTimers();
  });

  it.each([
    "published-offers",
    "home-offers",
    "published-offer",
    "admin-preview-offer",
    "admin-offer-gallery",
    "admin-offer-images",
  ])("renews only the owning active %s query once", async (key) => {
    vi.useFakeTimers();
    const start = Date.now();
    const data = (url: string): unknown => {
      const photo = { signedUrl: url };
      const imageUrlsFreshUntil = start + 45 * minute;
      if (key === "admin-offer-gallery") return [photo];
      if (key === "admin-offer-images") return new Map([["path", url]]);
      if (key === "published-offers" || key === "home-offers") {
        return [{ heroImageUrl: url, imageUrlsFreshUntil }];
      }
      return { accommodationImages: [photo], imageUrlsFreshUntil };
    };
    vi.setSystemTime(start + 44 * minute);
    const queryFn = vi.fn(async () => data(nextUrl));
    const observer = new QueryObserver(client, {
      queryKey: [key],
      queryFn,
      initialData: data(oldUrl),
      staleTime: Infinity,
    });
    const unsubscribe = observer.subscribe(() => {});
    const cleanup = recoverExpiredOfferImages(client);
    try {
      fail(oldUrl);
      vi.setSystemTime(start + 61 * minute);
      fail("https://example.test/unrelated");
      expect(queryFn).not.toHaveBeenCalled();
      fail(oldUrl);
      fail(oldUrl);
      await vi.advanceTimersByTimeAsync(0);
      expect(observer.getCurrentResult().data).toEqual(data(nextUrl));
      fail(nextUrl);
      expect(queryFn).toHaveBeenCalledTimes(1);
    } finally {
      cleanup();
      unsubscribe();
    }
  });

  it("does not repeatedly refetch after a rejected renewal", async () => {
    const queryFn = vi.fn().mockRejectedValue(new Error("denied"));
    const observer = new QueryObserver(client, {
      queryKey: ["admin-offer-gallery", "offer"],
      queryFn,
      retry: false,
      initialData: [{ signedUrl: oldUrl }],
      initialDataUpdatedAt: Date.now() - 61 * minute,
      staleTime: Infinity,
    });
    const unsubscribe = observer.subscribe(() => {});
    const cleanup = recoverExpiredOfferImages(client);
    try {
      fail(oldUrl);
      await vi.waitFor(() => expect(observer.getCurrentResult().isError).toBe(true));
      fail(oldUrl);
      expect(queryFn).toHaveBeenCalledTimes(1);
    } finally {
      cleanup();
      unsubscribe();
    }
  });
});
