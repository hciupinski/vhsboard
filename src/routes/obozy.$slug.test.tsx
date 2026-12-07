import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getTodayInWarsaw } from "@/lib/offers/home-offers";
import type { DayCampOffer } from "@/lib/offers/types";
import { routeTree } from "@/routeTree.gen";

import { Route } from "./obozy.$slug";

const routeLoader = Route.options.loader;
if (typeof routeLoader !== "function") throw new Error("Expected a function loader");
const loadOffer = routeLoader;

const { mockedGetPublishedOfferBySlug } = vi.hoisted(() => ({
  mockedGetPublishedOfferBySlug: vi.fn(),
}));

vi.mock("@/lib/offers/public-repository", () => ({
  getPublishedOfferBySlug: mockedGetPublishedOfferBySlug,
}));

const publishedDayCamp: DayCampOffer = {
  id: "41d1d1b8-7bda-4d38-8406-63cc3ee01837",
  offerKind: "day_camp",
  activity: "wake",
  slug: "wakeboardowe-lato",
  title: "Wakeboardowe lato",
  subtitle: "Pięć dni na wodzie.",
  shortDescription: "Wakeboard i dobra ekipa.",
  location: "Central Wake Park, Głowno",
  startDate: "2099-06-29",
  endDate: "2099-07-03",
  durationDays: 5,
  groupSizeMin: null,
  groupSizeMax: null,
  priceFrom: 1450,
  currency: "PLN",
  bookingUrl: "https://zapisy.example.test/wakeboardowe-lato",
  showLastPlacesBadge: false,
  heroImageUrl: null,
  images: [
    {
      id: "2b5fabbb-0431-4d83-98ec-3fe5bc776812",
      path: "wakeboardowe-lato/galeria-1.jpg",
      alt: "Uczestnik obozu płynie na wakeboardzie",
      position: 0,
      category: "gallery",
      signedUrl: "https://images.example.test/wakeboardowe-lato/galeria-1.jpg",
    },
  ],
  accommodationImages: [],
  content: {
    paragraphs: ["Uczymy od podstaw i rozwijamy pewność na desce."],
    venueDescription: "Wakepark nad wodą.",
    highlights: ["Codzienna jazda na wakeboardzie"],
    included: ["Opieka instruktorów"],
    excluded: ["Dojazd"],
    dayProgram: [{ time: "09:00", text: "Zajęcia na wodzie." }],
    terms: [
      {
        label: "Turnus 1",
        startDate: "2099-06-29",
        endDate: "2099-07-03",
        bookingUrl: "https://zapisy.example.test/turnus",
        priceOptions: [
          { label: "Obozy", price: 1450 },
          { label: "Wariant drugi", price: 1700 },
        ],
      },
    ],
    parentInfo: {
      ageRange: "10–16 lat",
      supervision: "Instruktorzy",
      safety: "Kaski i kamizelki",
    },
  },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("day-camp detail route", () => {
  it("loads only a published day camp under /obozy/:slug", async () => {
    const offer = {
      slug: "wakeboardowe-lato",
      offerKind: "day_camp",
      title: "Wakeboardowe lato",
      shortDescription: "Pięć dni ruchu i nauki na wodzie.",
    };
    const ensureQueryData = vi.fn().mockResolvedValue(offer);

    await expect(
      loadOffer({
        context: { queryClient: { ensureQueryData } },
        params: { slug: offer.slug },
        deps: { preview: false },
      } as never),
    ).resolves.toEqual({ offer, slug: offer.slug, preview: false });
  });

  it("loads a saved draft through the administrator preview query", async () => {
    const offer = {
      slug: "wakeboardowe-lato",
      offerKind: "day_camp",
      title: "Wakeboardowe lato",
      shortDescription: "Pięć dni ruchu i nauki na wodzie.",
    };
    const ensureQueryData = vi.fn().mockResolvedValue(offer);

    await expect(
      loadOffer({
        context: { queryClient: { ensureQueryData } },
        params: { slug: offer.slug },
        deps: { preview: true },
      } as never),
    ).resolves.toEqual({ offer, slug: offer.slug, preview: true });
    expect(ensureQueryData).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ["admin-preview-offer", "day_camp", offer.slug] }),
    );
  });

  it("returns not found when a trip is requested through the day-camp path", async () => {
    const ensureQueryData = vi.fn().mockResolvedValue({ offerKind: "trip" });

    await expect(
      loadOffer({
        context: { queryClient: { ensureQueryData } },
        params: { slug: "atlantic-surf-week" },
        deps: { preview: false },
      } as never),
    ).rejects.toMatchObject({ isNotFound: true });
  });

  it("renders published camp details, gallery, and registration without the camp video", async () => {
    mockedGetPublishedOfferBySlug.mockResolvedValue(publishedDayCamp);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: ["/obozy/wakeboardowe-lato"] }),
    });

    await router.load();
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole("heading", { name: "O obozie" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "W programie" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "W cenie" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Poza ceną" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Galeria" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Turnusy i ceny" })).not.toBeInTheDocument();
    const price = screen.getByRole("region", { name: "Cena" });
    expect(price).toHaveTextContent("Obozy");
    expect(price).toHaveTextContent("Wariant drugi");
    expect(price).toHaveTextContent("1700,00");
    expect(screen.getAllByRole("link", { name: "Zapisz się" })).toHaveLength(2);
    expect(
      screen
        .getAllByRole("link", { name: "Zapisz się" })
        .every((link) => link.getAttribute("href") === "https://zapisy.example.test/turnus"),
    ).toBe(true);
    expect(
      within(screen.getByRole("complementary", { name: "Zapisy na obóz" })).getByRole("link"),
    ).toHaveAttribute("href", "https://zapisy.example.test/turnus");
    expect(screen.queryByTitle("Obozy VHSBOARD")).not.toBeInTheDocument();
  });

  it.each([
    { label: "future term", terms: ["2000-01-01", "2099-01-01"], enabled: true },
    { label: "all terms started", terms: ["2000-01-01", "2001-01-01"], enabled: false },
  ])("uses future terms to determine mobile availability: $label", async ({ terms, enabled }) => {
    const term = publishedDayCamp.content.terms[0]!;
    mockedGetPublishedOfferBySlug.mockResolvedValue({
      ...publishedDayCamp,
      content: {
        ...publishedDayCamp.content,
        terms: terms.map((startDate) => ({ ...term, startDate })),
      },
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: ["/obozy/wakeboardowe-lato"] }),
    });
    await router.load();
    render(<RouterProvider router={router} />);
    const bar = await screen.findByRole("complementary", { name: "Zapisy na obóz" });
    expect(screen.getByRole("heading", { name: "Turnusy i ceny" })).toBeInTheDocument();
    if (enabled) expect(within(bar).getByRole("link")).toHaveAttribute("href", "#turnusy");
    else expect(within(bar).getByRole("button")).toBeDisabled();
  });

  it.each([
    {
      startDate: getTodayInWarsaw(),
      bookingUrl: "https://zapisy.example.test/turnus",
      disabled: true,
    },
    { startDate: "2099-01-01", bookingUrl: "http://unsafe.example.test", disabled: false },
  ])(
    "prevents registration for started or invalid single terms",
    async ({ startDate, bookingUrl, disabled }) => {
      mockedGetPublishedOfferBySlug.mockResolvedValue({
        ...publishedDayCamp,
        content: {
          ...publishedDayCamp.content,
          terms: [{ ...publishedDayCamp.content.terms[0]!, startDate, bookingUrl }],
        },
      });
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const router = createRouter({
        routeTree,
        context: { queryClient },
        history: createMemoryHistory({ initialEntries: ["/obozy/wakeboardowe-lato"] }),
      });
      await router.load();
      render(<RouterProvider router={router} />);
      await screen.findByRole("heading", { name: "O obozie" });
      expect(screen.queryByRole("link", { name: "Zapisz się" })).not.toBeInTheDocument();
      if (disabled)
        expect(
          screen
            .getAllByRole("button", { name: "Zapisz się" })
            .every((button) => button.hasAttribute("disabled")),
        ).toBe(true);
    },
  );

  it("uses the external URL for a camp without terms", async () => {
    mockedGetPublishedOfferBySlug.mockResolvedValue({
      ...publishedDayCamp,
      content: { ...publishedDayCamp.content, terms: [] },
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: ["/obozy/wakeboardowe-lato"] }),
    });
    await router.load();
    render(<RouterProvider router={router} />);
    const bar = await screen.findByRole("complementary", { name: "Zapisy na obóz" });
    expect(within(bar).getByRole("link")).toHaveAttribute("href", publishedDayCamp.bookingUrl);
    expect(within(bar).getByRole("link")).toHaveAttribute("target", "_blank");
  });

  it("links camp sections in their public reading order", async () => {
    mockedGetPublishedOfferBySlug.mockResolvedValue(publishedDayCamp);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: ["/obozy/wakeboardowe-lato"] }),
    });

    await router.load();
    render(<RouterProvider router={router} />);

    const navigation = await screen.findByRole("navigation", { name: "Sekcje obozu" });
    const links = within(navigation).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "O obozie",
      "W programie",
      "Cena",
      "Dla rodzica",
      "Resort",
      "Galeria",
    ]);
    for (const link of links) {
      const target = document.getElementById(link.getAttribute("href")!.slice(1));
      expect(target).not.toBeNull();
      expect(
        within(target!).getByRole("heading", { level: 2, name: link.textContent! }),
      ).toBeInTheDocument();
    }
  });

  it("renders enabled camp accommodation in its own public section", async () => {
    const accommodationImage = {
      id: "a4a30bde-97bd-43b3-93f1-b9396a56d102",
      path: "wakeboardowe-lato/nocleg.jpg",
      alt: "Pokój obozowy z łóżkami",
      position: 0,
      category: "accommodation" as const,
      signedUrl: "https://images.example.test/wakeboardowe-lato/nocleg.jpg",
    };
    mockedGetPublishedOfferBySlug.mockResolvedValue({
      ...publishedDayCamp,
      content: {
        ...publishedDayCamp.content,
        accommodation: { description: "Pensjonat blisko wakeparku." },
      },
      accommodationImages: [accommodationImage],
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: ["/obozy/wakeboardowe-lato"] }),
    });
    await router.load();
    render(<RouterProvider router={router} />);

    const navigation = await screen.findByRole("navigation", { name: "Sekcje obozu" });
    expect(within(navigation).getByRole("link", { name: "Zakwaterowanie" })).toHaveAttribute(
      "href",
      "#zakwaterowanie",
    );
    expect(screen.getByRole("heading", { name: "Zakwaterowanie" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: accommodationImage.alt })).toBeInTheDocument();
  });
});
