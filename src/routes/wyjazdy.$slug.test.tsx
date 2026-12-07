import { cleanup, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import type { FunctionComponent } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CookieConsentProvider } from "@/components/cookie-consent/CookieConsentProvider";
import { getPublishedOfferBySlug, listPublishedOffers } from "@/lib/offers/public-repository";
import type { TripOffer } from "@/lib/offers/types";

import { Route } from "./wyjazdy.$slug";

const routeLoader = Route.options.loader;
if (typeof routeLoader !== "function") throw new Error("Expected a function loader");
const loadOffer = routeLoader;

vi.mock("@/lib/offers/public-repository", () => ({
  getPublishedOfferBySlug: vi.fn(),
  listPublishedOffers: vi.fn().mockResolvedValue([]),
}));

describe("trip detail route", () => {
  it("loads a published offer under /wyjazdy/:slug", async () => {
    const offer = {
      slug: "atlantic-surf-week",
      offerKind: "trip",
      title: "Atlantycki tydzień surfingu",
      location: "Ericeira, Portugalia",
      shortDescription: "Siedem dni w Ericeirze.",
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
      slug: "atlantic-surf-week",
      offerKind: "trip",
      title: "Atlantycki tydzień surfingu",
      location: "Ericeira, Portugalia",
      shortDescription: "Siedem dni w Ericeirze.",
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
      expect.objectContaining({ queryKey: ["admin-preview-offer", "trip", offer.slug] }),
    );
  });
});

const detailOffer: TripOffer = {
  id: "trip-1",
  slug: "surf-week",
  offerKind: "trip",
  activity: "surf",
  title: "Tydzień surfingu",
  subtitle: "Razem na fali",
  shortDescription: "Surf i słońce.",
  content: {
    paragraphs: ["Opis wyjazdu."],
    highlights: ["Poranne fale"],
    schedule: [{ day: "Dzień 1", text: "Pierwsza sesja" }],
    included: ["Noclegi"],
    excluded: ["Loty"],
  },
  location: "Ericeira",
  startDate: null,
  endDate: null,
  durationDays: 7,
  groupSizeMin: 8,
  groupSizeMax: 12,
  priceFrom: 3000,
  currency: "PLN",
  bookingUrl: "https://tripahead.example/surf",
  showLastPlacesBadge: false,
  heroImageUrl: null,
  images: [
    {
      id: "image-1",
      path: "gallery.jpg",
      alt: "Surfer na fali",
      position: 0,
      category: "gallery",
      signedUrl: "https://example.test/gallery.jpg",
    },
  ],
  accommodationImages: [],
};

async function renderDetail(offer: TripOffer) {
  vi.stubEnv("VITE_SITE_URL", "https://vhsboard.example");
  vi.stubEnv("VITE_SEO_INDEXING", "false");
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(getPublishedOfferBySlug).mockResolvedValue(offer);
  queryClient.setQueryData(["published-offer", "trip", offer.slug], offer);
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: "/wyjazdy/$slug",
    loader: () => ({ offer, slug: offer.slug }),
    component: Route.options.component as FunctionComponent,
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [`/wyjazdy/${offer.slug}`] }),
  });
  await router.load();
  return render(
    <QueryClientProvider client={queryClient}>
      <CookieConsentProvider>
        <RouterProvider router={router} />
      </CookieConsentProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("trip section navigation integration", () => {
  it("disables registration controls after the trip begins", async () => {
    await renderDetail({ ...detailOffer, startDate: "2000-01-01", endDate: "2099-01-01" });
    expect(await screen.findByRole("button", { name: "Zapisz się" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Przejdź do zapisów" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: /zapis/i })).not.toBeInTheDocument();
  });
  it("links to the rendered trip sections in reading order", async () => {
    await renderDetail(detailOffer);
    expect(await screen.findByRole("link", { name: "Zapisz się" })).toHaveAttribute(
      "href",
      detailOffer.bookingUrl,
    );
    const navigation = await screen.findByRole("navigation", { name: "Sekcje wyjazdu" });
    const links = within(navigation).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "O wyjeździe",
      "W programie",
      "Cena",
      "Galeria",
    ]);
    for (const link of links) {
      const target = document.getElementById(link.getAttribute("href")!.slice(1));
      expect(target).not.toBeNull();
      expect(
        within(target!).getByRole("heading", { level: 2, name: link.textContent! }),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Przejdź do zapisów" })).toHaveAttribute(
      "href",
      detailOffer.bookingUrl,
    );
  });

  it("omits empty sections and images without usable URLs but keeps structured costs", async () => {
    await renderDetail({
      ...detailOffer,
      content: {
        paragraphs: [],
        highlights: [],
        schedule: [],
        included: [],
        excluded: ["Loty"],
        mandatoryCosts: [{ name: "Dopłata", description: "", amount: 50, currency: "PLN" }],
      },
      images: [{ ...detailOffer.images[0]!, signedUrl: null }],
    });
    const navigation = await screen.findByRole("navigation", { name: "Sekcje wyjazdu" });
    expect(
      within(navigation)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Cena"]);
    expect(screen.queryByRole("heading", { name: "Galeria" })).not.toBeInTheDocument();
  });

  it("renders enabled accommodation with its separate gallery", async () => {
    const accommodationImage = {
      id: "accommodation-1",
      path: "accommodation.jpg",
      alt: "Taras apartamentu przy plaży",
      position: 0,
      category: "accommodation" as const,
      signedUrl: "https://example.test/accommodation.jpg",
    };
    await renderDetail({
      ...detailOffer,
      content: {
        ...detailOffer.content,
        accommodation: { description: "Dom kilka minut od oceanu." },
      },
      accommodationImages: [accommodationImage],
    });

    const navigation = await screen.findByRole("navigation", { name: "Sekcje wyjazdu" });
    expect(within(navigation).getByRole("link", { name: "Zakwaterowanie" })).toHaveAttribute(
      "href",
      "#zakwaterowanie",
    );
    expect(screen.getByRole("heading", { name: "Zakwaterowanie" })).toBeInTheDocument();
    expect(screen.getByText("Dom kilka minut od oceanu.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: accommodationImage.alt })).toBeInTheDocument();
  });

  it("does not render a navigation bar when every optional section is empty", async () => {
    await renderDetail({
      ...detailOffer,
      content: { paragraphs: [], highlights: [], schedule: [], included: [], excluded: [] },
      images: [],
    });
    expect(await screen.findByRole("heading", { name: detailOffer.title })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sekcje wyjazdu" })).not.toBeInTheDocument();
  });
});

describe("related trips placement and failure isolation", () => {
  it("places alternatives after the gallery and before the footer", async () => {
    vi.mocked(listPublishedOffers).mockResolvedValue([
      {
        ...detailOffer,
        id: "other",
        slug: "other-trip",
        title: "Inny wyjazd",
        startDate: "2099-06-12",
        endDate: "2099-06-18",
      },
    ]);
    await renderDetail(detailOffer);
    const alternatives = await screen.findByRole("region", { name: "Inne wyjazdy" });
    await within(alternatives).findByRole("heading", { name: "Zobacz inne wyjazdy" });
    const gallery = screen.getByRole("heading", { name: "Galeria" }).closest("section")!;
    expect(
      gallery.compareDocumentPosition(alternatives) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      alternatives.compareDocumentPosition(screen.getByRole("contentinfo")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
  it("keeps details and registration usable when alternatives fail", async () => {
    vi.mocked(listPublishedOffers).mockRejectedValue(new Error("offline"));
    await renderDetail(detailOffer);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nie udało się pobrać innych wyjazdów.",
    );
    expect(screen.getByRole("heading", { name: detailOffer.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Zapisz się" })).toHaveAttribute(
      "href",
      detailOffer.bookingUrl,
    );
  });
});
