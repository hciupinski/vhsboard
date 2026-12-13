import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const repository = vi.hoisted(() => ({
  getPublishedOfferBySlug: vi.fn(),
  listPublishedOffers: vi.fn(),
}));

vi.mock("./public-repository", () => repository);

import * as offerQueries from "./query-options";

const { publishedOfferQueryOptions, publishedOffersQueryOptions, homeOffersQueryOptions } =
  offerQueries;
const client = new QueryClient();

describe("public offer query options", () => {
  it("uses a stable list key and refetches after hydration", () => {
    const options = publishedOffersQueryOptions();

    expect(options.queryKey).toEqual(["published-offers", "trip"]);
    expect(options.refetchOnMount).toBe("always");
  });

  it("keeps a reused image's original refresh deadline across metadata refetches", async () => {
    const started = Date.now();
    const minute = 60_000;
    const client = new QueryClient();
    const options = publishedOffersQueryOptions();
    repository.listPublishedOffers.mockResolvedValue([
      { slug: "surf", imageUrlsFreshUntil: started + 45 * minute },
    ]);
    vi.useFakeTimers();
    try {
      vi.setSystemTime(started + 44 * minute);
      await client.fetchQuery(options);
      vi.setSystemTime(started + 45 * minute - 1);
      await client.fetchQuery(options);
      expect(repository.listPublishedOffers).toHaveBeenCalledTimes(1);
      vi.setSystemTime(started + 45 * minute);
      await client.fetchQuery(options);
      expect(repository.listPublishedOffers).toHaveBeenCalledTimes(2);
    } finally {
      client.clear();
      vi.useRealTimers();
    }
  });

  it("scopes the detail key and repository call to its slug", async () => {
    const offer = { slug: "atlantic-surf-week" };
    repository.getPublishedOfferBySlug.mockResolvedValue(offer);
    const options = publishedOfferQueryOptions("atlantic-surf-week");

    await expect(client.fetchQuery(options)).resolves.toEqual(offer);
    expect(options.queryKey).toEqual(["published-offer", "trip", "atlantic-surf-week"]);
    expect(repository.getPublishedOfferBySlug).toHaveBeenCalledWith("atlantic-surf-week", "trip");
  });

  it("keeps day-camp cache entries and calls separate from trips", async () => {
    const offer = { slug: "wakeboardowe-lato" };
    repository.listPublishedOffers.mockResolvedValue([offer]);
    repository.getPublishedOfferBySlug.mockResolvedValue(offer);

    const list = publishedOffersQueryOptions("day_camp");
    const detail = publishedOfferQueryOptions("wakeboardowe-lato", "day_camp");

    await expect(client.fetchQuery(list)).resolves.toEqual([offer]);
    await expect(client.fetchQuery(detail)).resolves.toEqual(offer);
    expect(list.queryKey).toEqual(["published-offers", "day_camp"]);
    expect(detail.queryKey).toEqual(["published-offer", "day_camp", "wakeboardowe-lato"]);
    expect(repository.listPublishedOffers).toHaveBeenCalledWith("day_camp");
    expect(repository.getPublishedOfferBySlug).toHaveBeenCalledWith(
      "wakeboardowe-lato",
      "day_camp",
    );
  });

  it("combines published trip and camp lists for the home page", async () => {
    repository.listPublishedOffers
      .mockResolvedValueOnce([{ slug: "atlantic-surf-week" }])
      .mockResolvedValueOnce([{ slug: "wakeboardowe-lato" }]);

    const options = homeOffersQueryOptions();

    await expect(client.fetchQuery(options)).resolves.toEqual([
      { slug: "atlantic-surf-week" },
      { slug: "wakeboardowe-lato" },
    ]);
    expect(options.queryKey).toEqual(["home-offers"]);
    expect(repository.listPublishedOffers).toHaveBeenCalledWith("trip");
    expect(repository.listPublishedOffers).toHaveBeenCalledWith("day_camp");
  });
});
