import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FunctionComponent, PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminOfferListItem } from "@/lib/offers/admin-repository";
import { Route as AdminListRoute } from "./admin.index";

const { mockedArchiveOffer, mockedListAdminOffers, mockedResolveAdminImageUrls } = vi.hoisted(
  () => ({
    mockedArchiveOffer: vi.fn(),
    mockedListAdminOffers: vi.fn(),
    mockedResolveAdminImageUrls: vi.fn(),
  }),
);

vi.mock("@/lib/offers/home-offers", () => ({ getTodayInWarsaw: () => "2026-06-12" }));

vi.mock("@/lib/offers/admin-repository", () => ({
  archiveOffer: mockedArchiveOffer,
  listAdminOffers: mockedListAdminOffers,
  resolveAdminImageUrls: mockedResolveAdminImageUrls,
}));

vi.mock("@/components/admin/AdminGuard", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/admin/AdminGuard")>();
  return {
    ...original,
    AdminGuard: ({ children }: PropsWithChildren) => children,
  };
});

const offer: AdminOfferListItem = {
  id: "a0f8e810-1df3-42d9-90df-2a1a69ad9a2c",
  offerKind: "trip",
  slug: "atlantic-surf-week",
  activity: "surf",
  title: "Atlantycki tydzień surfingu",
  subtitle: "Siedem dni w Ericeirze.",
  shortDescription: "Poranne sesje, dobry surf house i kolacje po wodzie.",
  content: {
    paragraphs: ["Tekst o wyjeździe."],
    highlights: ["Dwie sesje dziennie"],
    included: ["Nocleg"],
    excluded: ["Lot"],
    schedule: [{ day: "Dzień 1", text: "Przyjazd." }],
  },
  location: "Ericeira, Portugalia",
  startDate: "2026-06-12",
  endDate: "2026-06-18",
  durationDays: 7,
  groupSizeMin: 12,
  groupSizeMax: 18,
  priceFrom: 3100,
  currency: "PLN",
  bookingUrl: "https://zapisy.example/atlantic-surf-week",
  showLastPlacesBadge: false,
  heroImagePath: "offers/atlantic-surf-week/hero.jpg",
  status: "draft",
  updatedAt: "2026-08-17T08:30:00.000Z",
};

const renderAdminList = async () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const rootRoute = createRootRoute();
  const AdminList = AdminListRoute.options.component as FunctionComponent;
  const adminListRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/admin",
    component: AdminList,
  });
  const adminEditorRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/admin/$slug",
    component: () => null,
  });
  const tripRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/wyjazdy/$slug",
    component: () => null,
  });
  const homeRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => null,
  });
  const documentsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/admin/dokumenty",
    component: () => null,
  });
  const portalRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/admin/portal",
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      adminListRoute,
      adminEditorRoute,
      tripRoute,
      homeRoute,
      documentsRoute,
      portalRoute,
    ]),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: ["/admin"] }),
  });

  await router.load();
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
};

beforeEach(() => {
  mockedResolveAdminImageUrls.mockResolvedValue(new Map());
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("admin offer list route", () => {
  it("filters offers locally by place and status", async () => {
    const user = userEvent.setup();
    mockedListAdminOffers.mockResolvedValue([
      offer,
      {
        ...offer,
        id: "offer-two",
        slug: "livigno",
        title: "Livigno",
        location: "Włochy",
        status: "published",
      },
    ]);
    await renderAdminList();
    expect(await screen.findByRole("heading", { name: "Livigno" })).toBeVisible();
    await user.type(screen.getByRole("searchbox", { name: "Nazwa lub miejsce" }), "ericeira");
    expect(screen.queryByRole("heading", { name: "Livigno" })).toBeNull();
    expect(screen.getByRole("heading", { name: offer.title })).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Status"), "published");
    expect(screen.getByText("Brak ofert pasujących do filtrów.")).toBeVisible();
  });

  it("links the offers header to Portal", async () => {
    mockedListAdminOffers.mockResolvedValue([]);

    await renderAdminList();

    expect(await screen.findByRole("link", { name: "Portal" })).toHaveAttribute(
      "href",
      "/admin/portal",
    );
    expect(screen.getByRole("banner").firstElementChild).toHaveClass(
      "flex-col",
      "items-stretch",
      "sm:flex-row",
      "sm:items-center",
      "sm:justify-between",
    );
    expect(screen.getByRole("link", { name: "Portal" }).parentElement).toHaveClass("flex-wrap");
  });

  it("renders loading and empty states without prototype data", async () => {
    let resolveOffers!: (offers: AdminOfferListItem[]) => void;
    mockedListAdminOffers.mockReturnValue(
      new Promise<AdminOfferListItem[]>((resolve) => {
        resolveOffers = resolve;
      }),
    );

    await renderAdminList();

    expect(screen.getByRole("status")).toHaveTextContent("Ładowanie ofert");
    resolveOffers([]);
    expect(await screen.findByText("Nie ma jeszcze ofert. Zacznij od nowej.")).toBeInTheDocument();
  });

  it("does not render a public preview link for draft or archived offers", async () => {
    mockedListAdminOffers.mockResolvedValue([
      offer,
      {
        ...offer,
        id: "b1f8e810-1df3-42d9-90df-2a1a69ad9a2c",
        slug: "alpine-snow-week",
        title: "Alpejski tydzień snowboardu",
        status: "archived",
      },
    ]);

    await renderAdminList();

    expect(await screen.findByText(offer.title)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /podgląd/i })).not.toBeInTheDocument();
  });

  it("renders a signed hero thumbnail and public preview only for a published offer", async () => {
    mockedListAdminOffers.mockResolvedValue([{ ...offer, status: "published" }]);
    mockedResolveAdminImageUrls.mockResolvedValue(
      new Map([[offer.heroImagePath, "https://signed.example/hero.jpg"]]),
    );

    await renderAdminList();

    expect(
      await screen.findByRole("img", { name: `Zdjęcie główne: ${offer.title}` }),
    ).toHaveAttribute("src", "https://signed.example/hero.jpg");
    expect(within(screen.getByRole("article")).getByText("Opublikowana")).toBeVisible();
    expect(screen.getByRole("link", { name: /podgląd/i })).toHaveAttribute(
      "href",
      `/wyjazdy/${offer.slug}`,
    );
  });

  it("orders cards and marks finished photos while preserving statuses and actions", async () => {
    const finished = {
      ...offer,
      id: "finished",
      title: "Zakończony wyjazd",
      slug: "finished",
      status: "published" as const,
      endDate: "2026-06-11",
    };
    const draft = {
      ...offer,
      id: "draft",
      title: "Szkic po terminie",
      status: "draft" as const,
      endDate: "2026-06-11",
      heroImagePath: null,
    };
    const active = {
      ...offer,
      id: "active",
      title: "Trwający wyjazd",
      status: "published" as const,
      endDate: "2026-06-12",
    };
    mockedListAdminOffers.mockResolvedValue([finished, draft, active]);
    mockedResolveAdminImageUrls.mockResolvedValue(
      new Map([[offer.heroImagePath, "https://signed.example/hero.jpg"]]),
    );

    await renderAdminList();
    await screen.findByText(active.title);
    const cards = screen.getAllByRole("article");
    expect(cards.map((card) => within(card).getByRole("heading").textContent)).toEqual([
      active.title,
      draft.title,
      finished.title,
    ]);
    expect(within(cards[0]!).getByText("Opublikowana")).toBeInTheDocument();
    expect(within(cards[0]!).getByRole("img")).not.toHaveClass("grayscale");
    expect(within(cards[1]!).getByText("Szkic")).toBeInTheDocument();
    expect(within(cards[1]!).getByRole("img", { name: /brak zdjęcia/i })).toBeInTheDocument();
    expect(within(cards[2]!).getByText("Zakończone")).toBeInTheDocument();
    expect(
      await within(cards[2]!).findByRole("img", { name: `Zdjęcie główne: ${finished.title}` }),
    ).toHaveClass("grayscale");
    expect(within(cards[2]!).getByRole("link", { name: /podgląd/i })).toHaveAttribute(
      "href",
      "/wyjazdy/finished",
    );
    expect(
      within(cards[2]!).getByRole("button", { name: "Archiwizuj ofertę" }),
    ).toBeInTheDocument();
  });

  it("shows a neutral error and retries loading the list", async () => {
    const user = userEvent.setup();
    mockedListAdminOffers
      .mockRejectedValueOnce(new Error("database connection details"))
      .mockResolvedValueOnce([offer]);

    await renderAdminList();

    expect(await screen.findByRole("alert")).toHaveTextContent("Nie udało się pobrać ofert");
    expect(screen.getByRole("alert")).not.toHaveTextContent("database connection details");

    await user.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));

    expect(await screen.findByText(offer.title)).toBeInTheDocument();
    expect(mockedListAdminOffers).toHaveBeenCalledTimes(2);
  });

  it("archives an offer and invalidates administrator and public caches", async () => {
    const user = userEvent.setup();
    mockedListAdminOffers.mockResolvedValue([offer]);
    mockedResolveAdminImageUrls.mockResolvedValue(new Map());
    mockedArchiveOffer.mockResolvedValue(undefined);

    const { queryClient } = await renderAdminList();
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    await screen.findByText(offer.title);
    await user.click(screen.getByRole("button", { name: "Archiwizuj ofertę" }));
    await user.click(screen.getByRole("button", { name: "Archiwizuj" }));

    await waitFor(() => expect(mockedArchiveOffer).toHaveBeenCalledWith(offer.id));
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["admin-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["admin-offer", offer.slug],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["published-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["published-offer", offer.slug],
    });
  });

  it("keeps the card and announces a Polish error when archiving fails", async () => {
    const user = userEvent.setup();
    mockedListAdminOffers.mockResolvedValue([offer]);
    mockedResolveAdminImageUrls.mockResolvedValue(new Map());
    mockedArchiveOffer.mockRejectedValue(new Error("raw backend details"));

    await renderAdminList();

    await screen.findByText(offer.title);
    await user.click(screen.getByRole("button", { name: "Archiwizuj ofertę" }));
    await user.click(screen.getByRole("button", { name: "Archiwizuj" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nie udało się zarchiwizować oferty",
    );
    expect(screen.getByText(offer.title)).toBeInTheDocument();
    expect(screen.getByRole("alert")).not.toHaveTextContent("raw backend details");
  });
});
