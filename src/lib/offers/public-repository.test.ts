import { clearOfferImageUrlCache } from "./image-url-cache";
import { offerDetailRowSchema, offerImageRowSchema } from "./schema";
import { afterEach, describe, expect, it, vi } from "vitest";

const mockedSupabase = vi.hoisted(() => ({
  from: vi.fn(),
  storage: { from: vi.fn() },
}));

vi.mock("../supabase", () => ({ supabase: mockedSupabase }));

import {
  getPublishedOfferBySlug,
  listPublishedOfferSeoRecords,
  listPublishedOffers,
  OfferRepositoryError,
  resolvePublishedImageUrls,
} from "./public-repository";

const offerId = "a0f8e810-1df3-42d9-90df-2a1a69ad9a2c";
const heroPath = `offers/${offerId}/hero.jpg`;

const listRow = {
  id: offerId,
  slug: "atlantic-surf-week",
  activity: "surf",
  title: "Atlantycki tydzień surfingu",
  subtitle: "Siedem dni w Ericeirze.",
  short_description: "Poranne sesje, dobry surf house i kolacje po wodzie.",
  location: "Ericeira, Portugalia",
  start_date: "2026-06-12",
  end_date: "2026-06-18",
  duration_days: 7,
  group_size_min: 12,
  group_size_max: 18,
  price_from: 3100,
  currency: "PLN",
  booking_url: "https://zapisy.example/atlantic-surf-week",
  hero_image: heroPath,
  show_last_places_badge: false,
  status: "published",
};

const detailRow = {
  ...listRow,
  description: {
    paragraphs: ["Tekst o wyjeździe."],
    highlights: ["Dwie sesje dziennie"],
    included: ["Nocleg"],
    excluded: ["Lot"],
    schedule: [{ day: "Dzień 1", text: "Przyjazd." }],
  },
};

describe("public long content compatibility", () => {
  it("reads published long sections and preserves oversized legacy paragraphs", () => {
    const row = {
      ...detailRow,
      description: {
        ...detailRow.description,
        paragraphs: ["x".repeat(5001)],
        accommodation: { description: "x".repeat(5000) },
      },
    };
    const result = offerDetailRowSchema.parse(row);
    expect(result.description.paragraphs[0]).toHaveLength(5001);
    expect(result.description.accommodation?.description).toHaveLength(5000);
  });
  it("accepts non-empty short image alt text", () => {
    expect(
      offerImageRowSchema.safeParse({
        id: offerId,
        offer_id: offerId,
        storage_path: "image.webp",
        alt_text: "x",
        position: 0,
      }).success,
    ).toBe(true);
    expect(
      offerImageRowSchema.safeParse({
        id: offerId,
        offer_id: offerId,
        storage_path: "image.webp",
        alt_text: " ",
        position: 0,
      }).success,
    ).toBe(false);
  });
});

const imageRow = {
  id: "b1f8e810-1df3-42d9-90df-2a1a69ad9a2c",
  offer_id: offerId,
  storage_path: `offers/${offerId}/gallery.jpg`,
  alt_text: "Surfer na fali w Ericeirze",
  position: 0,
};

const createQuery = (result: { data: unknown; error: Error | null }) => {
  const query = Object.assign(Promise.resolve(result), {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    maybeSingle: vi.fn(),
  });
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.in.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.maybeSingle.mockReturnValue(query);
  return query;
};

const stubSignedUrls = (signedUrl = "https://signed.example/image.jpg") => {
  const createSignedUrls = vi.fn().mockResolvedValue({
    data: [{ path: heroPath, signedUrl }],
    error: null,
  });
  mockedSupabase.storage.from.mockReturnValue({ createSignedUrls });
  return createSignedUrls;
};

afterEach(() => {
  clearOfferImageUrlCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("public offer repository", () => {
  it("loads the gallery when the story-image migration has not been applied", async () => {
    const offerQuery = createQuery({ data: detailRow, error: null });
    const missingColumn = Object.assign(
      new Error("column offer_images.show_in_story does not exist"),
      { code: "42703" },
    );
    const newQuery = createQuery({ data: null, error: missingColumn });
    const legacyQuery = createQuery({ data: [imageRow], error: null });
    mockedSupabase.from
      .mockReturnValueOnce(offerQuery)
      .mockReturnValueOnce(newQuery)
      .mockReturnValueOnce(legacyQuery);
    stubSignedUrls();
    const offer = await getPublishedOfferBySlug("atlantic-surf-week");
    expect(offer?.images).toMatchObject([{ path: imageRow.storage_path }]);
    expect(legacyQuery.select).toHaveBeenCalledWith(
      "id,offer_id,storage_path,alt_text,category,position",
    );
  });
  it("returns only published slugs and timestamps for static SEO generation", async () => {
    const query = createQuery({
      data: [
        {
          slug: "atlantic-surf-week",
          updated_at: "2026-01-02T10:30:00.000Z",
        },
      ],
      error: null,
    });
    mockedSupabase.from.mockReturnValue(query);

    await expect(listPublishedOfferSeoRecords()).resolves.toEqual([
      { slug: "atlantic-surf-week", updatedAt: "2026-01-02T10:30:00.000Z", offerKind: "trip" },
    ]);
    expect(query.select).toHaveBeenCalledWith("slug,updated_at,offer_kind");
    expect(query.eq).toHaveBeenCalledWith("status", "published");
  });

  it("refetches published metadata on each list/detail visit and signs only new paths", async () => {
    const list = createQuery({ data: [listRow], error: null });
    const detail = createQuery({ data: detailRow, error: null });
    const images = createQuery({ data: [imageRow], error: null });
    mockedSupabase.from
      .mockReturnValueOnce(list)
      .mockReturnValueOnce(detail)
      .mockReturnValueOnce(images)
      .mockReturnValueOnce(list);
    const sign = vi.fn(async (paths: string[]) => ({
      data: paths.map((path) => ({ path, signedUrl: "https://signed.example/" + path })),
      error: null,
    }));
    mockedSupabase.storage.from.mockReturnValue({ createSignedUrls: sign });

    await listPublishedOffers();
    await getPublishedOfferBySlug(detailRow.slug);
    await listPublishedOffers();

    expect(list.select).toHaveBeenCalledTimes(2);
    expect(detail.select).toHaveBeenCalledOnce();
    expect(images.select).toHaveBeenCalledOnce();
    expect(sign.mock.calls.map(([paths]) => paths)).toEqual([[heroPath], [imageRow.storage_path]]);
  });

  it("lists only published offers without fetching long descriptions", async () => {
    const offerQuery = createQuery({ data: [listRow], error: null });
    mockedSupabase.from.mockReturnValue(offerQuery);
    const createSignedUrls = stubSignedUrls();

    const offers = await listPublishedOffers();
    const selectedColumns = offerQuery.select.mock.calls[0]?.[0];

    expect(offerQuery.select).toHaveBeenCalledOnce();
    expect(selectedColumns?.split(",")).not.toContain("description");
    expect(selectedColumns?.split(",")).toContain("show_last_places_badge");
    expect(offerQuery.eq).toHaveBeenCalledWith("status", "published");
    expect(offerQuery.eq).toHaveBeenCalledWith("offer_kind", "trip");
    expect(offerQuery.in).toHaveBeenCalledWith("activity", ["surf", "snow"]);
    expect(offers).toMatchObject([
      {
        slug: "atlantic-surf-week",
        showLastPlacesBadge: false,
        heroImageUrl: "https://signed.example/image.jpg",
        images: [],
      },
    ]);
    expect(createSignedUrls).toHaveBeenCalledWith([heroPath], 3600);
  });

  it("filters a detail lookup by published status and orders its gallery", async () => {
    const offerQuery = createQuery({ data: detailRow, error: null });
    const imageQuery = createQuery({ data: [imageRow], error: null });
    mockedSupabase.from.mockReturnValueOnce(offerQuery).mockReturnValueOnce(imageQuery);
    stubSignedUrls();

    const offer = await getPublishedOfferBySlug("atlantic-surf-week");

    expect(offerQuery.eq).toHaveBeenCalledWith("slug", "atlantic-surf-week");
    expect(offerQuery.eq).toHaveBeenCalledWith("status", "published");
    expect(offerQuery.eq).toHaveBeenCalledWith("offer_kind", "trip");
    expect(imageQuery.eq).toHaveBeenCalledWith("offer_id", offerId);
    expect(imageQuery.order).toHaveBeenCalledWith("position", { ascending: true });
    expect(offer?.images).toMatchObject([{ path: imageRow.storage_path, position: 0 }]);
  });

  it("returns null for a missing published offer", async () => {
    const offerQuery = createQuery({ data: null, error: null });
    mockedSupabase.from.mockReturnValue(offerQuery);

    await expect(getPublishedOfferBySlug("nieistniejaca-oferta")).resolves.toBeNull();
    expect(offerQuery.eq).toHaveBeenCalledWith("status", "published");
  });

  it("does not sign Storage paths during SSR", async () => {
    vi.stubGlobal("window", undefined);
    const createSignedUrls = stubSignedUrls();

    await expect(resolvePublishedImageUrls([heroPath])).resolves.toEqual(new Map());
    expect(createSignedUrls).not.toHaveBeenCalled();
  });

  it("returns image placeholders for a detail request during SSR", async () => {
    vi.stubGlobal("window", undefined);
    const offerQuery = createQuery({ data: detailRow, error: null });
    const imageQuery = createQuery({ data: [imageRow], error: null });
    mockedSupabase.from.mockReturnValueOnce(offerQuery).mockReturnValueOnce(imageQuery);
    const createSignedUrls = stubSignedUrls();

    const offer = await getPublishedOfferBySlug("atlantic-surf-week");

    expect(offer?.heroImageUrl).toBeNull();
    expect(offer?.images[0]?.signedUrl).toBeNull();
    expect(createSignedUrls).not.toHaveBeenCalled();
  });

  it("turns a malformed Storage signing result into a controlled image placeholder", async () => {
    const offerQuery = createQuery({ data: [listRow], error: null });
    mockedSupabase.from.mockReturnValue(offerQuery);
    stubSignedUrls("http://signed.example/image.jpg");

    const [offer] = await listPublishedOffers();

    expect(offer?.heroImageUrl).toBeNull();
  });

  it("wraps Supabase errors in a safe local error", async () => {
    const databaseError = new Error("database unavailable");
    const offerQuery = createQuery({ data: null, error: databaseError });
    mockedSupabase.from.mockReturnValue(offerQuery);

    await expect(listPublishedOffers()).rejects.toMatchObject({
      name: "OfferRepositoryError",
      message: "Nie udało się pobrać opublikowanych ofert.",
      cause: databaseError,
    });
    await expect(listPublishedOffers()).rejects.toBeInstanceOf(OfferRepositoryError);
  });
});
