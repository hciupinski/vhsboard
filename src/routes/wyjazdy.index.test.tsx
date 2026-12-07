import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FunctionComponent } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CookieConsentProvider } from "@/components/cookie-consent/CookieConsentProvider";
import type { PublicOffer } from "@/lib/offers/types";

import { Route as TripsRoute } from "./wyjazdy.index";

const { mockedListPublishedOffers } = vi.hoisted(() => ({
  mockedListPublishedOffers: vi.fn(),
}));

vi.mock("@/lib/offers/query-options", () => ({
  publishedOffersQueryOptions: (kind: string) => ({
    queryKey: ["published-offers", kind],
    queryFn: () => mockedListPublishedOffers(kind),
  }),
}));

const publicSiteEnv = {
  VITE_SITE_URL: "https://vhsboard.pages.dev",
  VITE_SEO_INDEXING: "false",
  VITE_CONTACT_EMAIL: "kontakt@example.test",
  VITE_CONTACT_PHONE: "+48123456789",
  VITE_BUSINESS_NAME: "Testowa firma",
  VITE_BUSINESS_STREET: "ul. Przykładowa 1",
  VITE_BUSINESS_POSTAL_CODE: "00-001",
  VITE_BUSINESS_CITY: "Warszawa",
  VITE_BUSINESS_NIP: "1234567890",
  VITE_BUSINESS_REGON: "123456789",
  VITE_BUSINESS_BANK_ACCOUNT: "12345678901234567890123456",
};

const publishedOffers: PublicOffer[] = [
  {
    id: "trip-1",
    slug: "surf-portugal",
    offerKind: "trip",
    activity: "surf",
    title: "Surfing w Portugalii",
    subtitle: "Tydzień na fali.",
    shortDescription: "Kameralny wyjazd surfingowy.",
    content: { paragraphs: [], highlights: [], included: [], excluded: [], schedule: [] },
    location: "Ericeira",
    startDate: "2099-06-12",
    endDate: "2099-06-18",
    durationDays: 7,
    groupSizeMin: 8,
    groupSizeMax: 12,
    priceFrom: 3100,
    currency: "PLN",
    bookingUrl: "https://zapisy.example.test/surf-portugal",
    showLastPlacesBadge: false,
    heroImageUrl: null,
    images: [],
    accommodationImages: [],
  },
  {
    id: "camp-1",
    slug: "wake-lato",
    offerKind: "day_camp",
    activity: "wake",
    title: "Obóz wakeboardowy",
    subtitle: "Pięć dni na wodzie.",
    shortDescription: "Obóz dla dzieci.",
    content: {
      paragraphs: [],
      highlights: [],
      included: [],
      excluded: [],
      dayProgram: [],
      venueDescription: "Wakepark.",
      parentInfo: { ageRange: "8–12 lat", supervision: "Opieka", safety: "Kaski" },
      terms: [],
    },
    location: "Wrocław",
    startDate: "2000-07-06",
    endDate: "2000-07-10",
    campTermDates: [
      { startDate: "2000-07-06", endDate: "2000-07-10" },
      { startDate: "2099-05-06", endDate: "2099-05-10" },
    ],
    durationDays: 5,
    groupSizeMin: 8,
    groupSizeMax: 12,
    priceFrom: 1200,
    currency: "PLN",
    bookingUrl: "https://zapisy.example.test/wake-lato",
    showLastPlacesBadge: false,
    heroImageUrl: null,
    images: [],
    accommodationImages: [],
  },
];

const renderTripsPage = async () => {
  for (const [name, value] of Object.entries(publicSiteEnv)) {
    vi.stubEnv(name, value);
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rootRoute = createRootRoute();
  const TripsPage = TripsRoute.options.component as FunctionComponent;
  const tripsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/wyjazdy",
    component: TripsPage,
  });
  const emptyRoutes = ["/", "/wyjazdy/$slug", "/eventy", "/obozy", "/o-nas", "/kontakt"].map(
    (path) => createRoute({ getParentRoute: () => rootRoute, path, component: () => null }),
  );
  const router = createRouter({
    routeTree: rootRoute.addChildren([tripsRoute, ...emptyRoutes]),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: ["/wyjazdy"] }),
  });

  await router.load();
  return render(
    <QueryClientProvider client={queryClient}>
      <CookieConsentProvider>
        <RouterProvider router={router} />
      </CookieConsentProvider>
    </QueryClientProvider>,
  );
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("trips list route", () => {
  it("aligns category prose to the start on mobile", async () => {
    mockedListPublishedOffers.mockResolvedValue([]);
    await renderTripsPage();
    for (const text of [
      "Kameralne grupy, dobra ekipa",
      "Poznaj atmosferę wyjazdów VHSBOARD",
      "Zebraliśmy najważniejsze informacje",
    ]) {
      expect(
        screen.getByText((content, element) => element?.tagName === "P" && content.includes(text)),
      ).toHaveClass("text-start");
    }
  });
  it("renders all ten upcoming trips", async () => {
    const base = publishedOffers[0]!;
    mockedListPublishedOffers.mockImplementation(async (kind: string) =>
      kind === "trip"
        ? Array.from({ length: 10 }, (_, i) => ({
            ...base,
            id: `trip-${i}`,
            slug: `trip-${i}`,
            title: `TEST wyjazd ${i}`,
          }))
        : [],
    );
    await renderTripsPage();
    expect(await screen.findAllByRole("heading", { level: 3, name: /TEST wyjazd/ })).toHaveLength(
      10,
    );
  });
  it("keeps pretty wrapping on the introductory paragraph at desktop widths", async () => {
    mockedListPublishedOffers.mockResolvedValue([]);
    await renderTripsPage();
    expect(screen.getByText(/kameralne grupy, dobra ekipa/i)).toHaveClass("lg:text-pretty");
  });

  it("does not fetch offers while prerendering the marketing page", () => {
    expect(TripsRoute.options.loader).toBeUndefined();
  });

  it("retains trips when camps fail and retries the failed request", async () => {
    mockedListPublishedOffers.mockImplementation(async (kind: string) => {
      if (kind === "day_camp") throw new Error("offline");
      return publishedOffers.filter((offer) => offer.offerKind === kind);
    });
    await renderTripsPage();
    expect(await screen.findByRole("link", { name: /Surfing w Portugalii/ })).toBeVisible();
    expect(await screen.findByRole("alert")).toBeVisible();
    mockedListPublishedOffers.mockImplementation(async (kind: string) =>
      publishedOffers.filter((offer) => offer.offerKind === kind),
    );
    await userEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    expect(await screen.findByRole("link", { name: /Obóz wakeboardowy/ })).toBeVisible();
  });

  it("loads published offers on the dedicated /wyjazdy page", async () => {
    mockedListPublishedOffers.mockImplementation(async (kind: string) =>
      publishedOffers.filter((offer) => offer.offerKind === kind),
    );

    await renderTripsPage();

    expect(
      screen.getByRole("heading", { name: /wyjazdy, do których chce się wracać/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/kameralne grupy, dobra ekipa i dużo czasu na desce/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /aktualne kierunki/i })).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Surfing w Portugalii" }),
    ).toBeInTheDocument();
    const campLink = await screen.findByRole("link", { name: /Obóz wakeboardowy/ });
    const tripLink = screen.getByRole("link", { name: /Surfing w Portugalii/ });
    expect(campLink).toHaveAttribute("href", "/obozy/wake-lato");
    expect(tripLink).toHaveAttribute("href", "/wyjazdy/surf-portugal");
    expect(within(campLink).getByText("Obóz")).toBeVisible();
    expect(
      campLink.compareDocumentPosition(tripLink) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    expect(
      screen.getByText(
        "Zebraliśmy najważniejsze informacje dotyczące wyjazdów na snowboard, narty czy surfing. Masz dodatkowe wątpliwości? Zawsze możesz skontaktować się z nami mailowo lub telefonicznie.",
      ),
    ).toBeInTheDocument();

    const offersHeading = screen.getByRole("heading", { name: /aktualne kierunki/i });
    const faqHeading = screen.getByRole("heading", { name: "Najczęściej zadawane pytania" });
    const videoHeading = screen.getByRole("heading", { name: /zobacz nasze wyjazdy/i });

    expect(
      offersHeading.compareDocumentPosition(faqHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Jak zapisać się na wyjazd?" })).toBeVisible();
    expect(
      faqHeading.compareDocumentPosition(videoHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByTitle("Film przedstawiający wyjazdy VHSBOARD")).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/cOt-FTBVPQw",
    );
  });
});
