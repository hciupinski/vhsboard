import { describe, expect, it } from "vitest";

import { mapOfferDetailRow, mapOfferListRow } from "./mapper";

const offerId = "a0f8e810-1df3-42d9-90df-2a1a69ad9a2c";

const completeOfferRow = {
  id: offerId,
  slug: "atlantic-surf-week",
  activity: "surf",
  title: "Atlantycki tydzień surfingu",
  subtitle: "Siedem dni w Ericeirze.",
  short_description: "Poranne sesje, dobry surf house i kolacje po wodzie.",
  description: {
    paragraphs: ["Tekst o wyjeździe."],
    highlights: ["Dwie sesje dziennie"],
    included: ["Nocleg"],
    excluded: ["Lot"],
    schedule: [{ day: "Dzień 1", text: "Przyjazd." }],
  },
  location: "Ericeira, Portugalia",
  start_date: "2026-06-12",
  end_date: "2026-06-18",
  duration_days: 7,
  group_size_min: 12,
  group_size_max: 18,
  price_from: 3100,
  currency: "PLN",
  booking_url: "https://zapisy.example/atlantic-surf-week",
  show_last_places_badge: false,
  hero_image: "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/hero.jpg",
  status: "published",
};

const completeImageRows = [
  {
    id: "b1f8e810-1df3-42d9-90df-2a1a69ad9a2c",
    offer_id: offerId,
    storage_path: "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/first.jpg",
    alt_text: "Surfer na fali w Ericeirze",
    position: 0,
  },
  {
    id: "c2f8e810-1df3-42d9-90df-2a1a69ad9a2c",
    offer_id: offerId,
    storage_path: "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/second.jpg",
    alt_text: "Ekipa z deskami na plaży",
    position: 1,
  },
];

describe("offer row mappers", () => {
  it("maps projected camp dates and rejects incomplete projections", () => {
    const row = {
      ...completeOfferRow,
      offer_kind: "day_camp",
      activity: "wake",
      group_size_min: null,
      group_size_max: null,
      term0start: "2026-11-01",
      term0end: "2026-11-05",
      term1start: "2026-12-01",
      term1end: "2026-12-05",
    };
    expect(mapOfferListRow(row, new Map())).toMatchObject({
      campTermDates: [
        { startDate: "2026-11-01", endDate: "2026-11-05" },
        { startDate: "2026-12-01", endDate: "2026-12-05" },
      ],
    });
    expect(() => mapOfferListRow({ ...row, term1end: null }, new Map())).toThrow();
  });
  it("rejects discontinued combined offers in public lists and details", () => {
    const row = { ...completeOfferRow, activity: "combo" };
    expect(() => mapOfferListRow(row, new Map())).toThrow();
    expect(() => mapOfferDetailRow(row, [], new Map())).toThrow();
  });

  it("preserves saved attraction icons for a published offer", () => {
    const row = {
      ...completeOfferRow,
      description: { ...completeOfferRow.description, highlightIcons: ["utensils"] },
    };
    expect(mapOfferDetailRow(row, [], new Map()).content).toMatchObject({
      highlightIcons: ["utensils"],
    });
  });
  it("selects story images from the gallery without removing them", () => {
    const image = { ...completeImageRows[0]!, category: "gallery", show_in_story: true };
    const offer = mapOfferDetailRow(completeOfferRow, [image], new Map());
    expect(offer.images).toHaveLength(1);
    expect(offer.storyImages).toMatchObject([{ id: image.id }]);
  });
  it("maps resort gallery photos separately from the map and other galleries", () => {
    const image = { ...completeImageRows[0]!, category: "resort_gallery" };
    const mapped = mapOfferDetailRow(completeOfferRow, [image], new Map());
    expect(mapped.resortImages).toMatchObject([{ id: image.id, category: "resort_gallery" }]);
    expect(mapped.images).toEqual([]);
    expect(mapped.accommodationImages).toEqual([]);
  });
  it("maps resort maps separately and safely omits their missing signed URL", () => {
    const image = { ...completeImageRows[0]!, category: "resort_map" };
    const mapped = mapOfferDetailRow(completeOfferRow, [image], new Map());
    expect(mapped.images).toEqual([]);
    expect(mapped.accommodationImages).toEqual([]);
    expect(mapped.resortMap).toMatchObject({ category: "resort_map", signedUrl: null });
  });
  it("maps a published day camp without exposing trip-only group limits", () => {
    const row = {
      ...completeOfferRow,
      slug: "wake-lato-2026",
      offer_kind: "day_camp",
      activity: "wake",
      group_size_min: null,
      group_size_max: null,
      description: {
        paragraphs: ["Obozy dla dzieci, które chcą spróbować wakeboardu."],
        highlights: ["Codzienna nauka wakeboardu"],
        included: ["Opieka instruktorów"],
        excluded: ["Dojazd we własnym zakresie"],
        dayProgram: [{ time: "09:00", text: "Rozgrzewka i odprawa." }],
        venueDescription: "Wakepark z zapleczem dla dzieci.",
        parentInfo: {
          ageRange: "7–12 lat",
          supervision: "Stała opieka instruktorów.",
          safety: "Zajęcia w kamizelkach i kaskach.",
        },
        terms: [
          {
            label: "Turnus 1",
            durationNights: 4,
            startDate: "2026-07-06",
            endDate: "2026-07-10",
            bookingUrl: "https://zapisy.example.test/wake-lato-2026-turnus-1",
            priceOptions: [
              {
                label: "Wariant podstawowy",
                price: 1200,
              },
            ],
          },
        ],
      },
    };

    expect(mapOfferDetailRow(row, [], new Map())).toMatchObject({
      offerKind: "day_camp",
      activity: "wake",
      content: { terms: [{ label: "Turnus 1", durationNights: 4 }] },
      groupSizeMin: null,
      groupSizeMax: null,
    });
  });

  it("maps a complete published SQL row to the public domain contract", () => {
    const signedUrls = new Map([
      [completeOfferRow.hero_image, "https://signed.example/hero.jpg"],
      [completeImageRows[0]!.storage_path, "https://signed.example/first.jpg"],
      [completeImageRows[1]!.storage_path, "https://signed.example/second.jpg"],
    ]);

    expect(mapOfferDetailRow(completeOfferRow, completeImageRows, signedUrls)).toEqual({
      id: offerId,
      slug: "atlantic-surf-week",
      offerKind: "trip",
      activity: "surf",
      title: "Atlantycki tydzień surfingu",
      subtitle: "Siedem dni w Ericeirze.",
      shortDescription: "Poranne sesje, dobry surf house i kolacje po wodzie.",
      content: completeOfferRow.description,
      location: "Ericeira, Portugalia",
      startDate: "2026-06-12",
      endDate: "2026-06-18",
      durationDays: 7,
      durationDaysConfirmed: true,
      durationNights: null,
      groupSizeMin: 12,
      groupSizeMax: 18,
      priceFrom: 3100,
      currency: "PLN",
      bookingUrl: "https://zapisy.example/atlantic-surf-week",
      showLastPlacesBadge: false,
      heroImageUrl: "https://signed.example/hero.jpg",
      accommodationImages: [],
      images: [
        {
          id: "b1f8e810-1df3-42d9-90df-2a1a69ad9a2c",
          path: "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/first.jpg",
          alt: "Surfer na fali w Ericeirze",
          category: "gallery",
          position: 0,
          signedUrl: "https://signed.example/first.jpg",
        },
        {
          id: "c2f8e810-1df3-42d9-90df-2a1a69ad9a2c",
          path: "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/second.jpg",
          alt: "Ekipa z deskami na plaży",
          category: "gallery",
          position: 1,
          signedUrl: "https://signed.example/second.jpg",
        },
      ],
    });
  });

  it("separates accommodation images from the standard gallery", () => {
    const accommodationPath = "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/accommodation.jpg";
    const row = {
      ...completeOfferRow,
      description: {
        ...completeOfferRow.description,
        accommodation: { description: "Dom z tarasem blisko spotu." },
      },
    };
    const images = [
      { ...completeImageRows[0], category: "gallery" },
      {
        ...completeImageRows[0],
        id: "d3f8e810-1df3-42d9-90df-2a1a69ad9a2c",
        storage_path: accommodationPath,
        alt_text: "Pokój z widokiem na ocean",
        category: "accommodation",
        position: 0,
      },
    ];

    const offer = mapOfferDetailRow(
      row,
      images,
      new Map([[accommodationPath, "https://signed.example/accommodation.jpg"]]),
    );

    expect(offer.images).toHaveLength(1);
    expect(offer.accommodationImages).toEqual([
      expect.objectContaining({ path: accommodationPath, category: "accommodation", position: 0 }),
    ]);
  });

  it("maps a list row without long description or gallery to empty detail-only fields", () => {
    const { description: _description, ...listRow } = completeOfferRow;

    expect(mapOfferListRow(listRow, new Map())).toMatchObject({
      slug: "atlantic-surf-week",
      content: {
        paragraphs: [],
        highlights: [],
        included: [],
        excluded: [],
        schedule: [],
      },
      images: [],
      heroImageUrl: null,
    });
  });

  it("maps a day camp list row without its detail content", () => {
    const { description: _description, ...listRow } = {
      ...completeOfferRow,
      slug: "wake-lato-2026",
      offer_kind: "day_camp",
      activity: "wake",
      group_size_min: null,
      group_size_max: null,
    };

    expect(mapOfferListRow(listRow, new Map())).toMatchObject({
      offerKind: "day_camp",
      activity: "wake",
      content: { paragraphs: [], terms: [] },
      images: [],
    });
  });

  it.each([
    ["a malformed description", { description: { paragraphs: "nie tablica" } }],
    ["a non-published status", { status: "draft" }],
    ["a non-HTTPS booking URL", { booking_url: "http://zapisy.example/offer" }],
  ])("rejects %s", (_reason, invalidFields) => {
    expect(() =>
      mapOfferDetailRow({ ...completeOfferRow, ...invalidFields }, completeImageRows, new Map()),
    ).toThrow();
  });

  it.each([
    ["out-of-order positions", [{ ...completeImageRows[1] }, { ...completeImageRows[0] }]],
    [
      "duplicate positions",
      [{ ...completeImageRows[0] }, { ...completeImageRows[1], position: 0 }],
    ],
  ])("rejects %s in the gallery", (_reason, imageRows) => {
    expect(() => mapOfferDetailRow(completeOfferRow, imageRows, new Map())).toThrow();
  });

  it("drops a malformed signed image URL instead of exposing it", () => {
    const signedUrls = new Map([[completeOfferRow.hero_image, "http://signed.example/hero.jpg"]]);

    expect(
      mapOfferDetailRow(completeOfferRow, completeImageRows, signedUrls).heroImageUrl,
    ).toBeNull();
  });
});
