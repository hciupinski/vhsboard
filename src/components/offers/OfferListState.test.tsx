import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, expect, it, vi } from "vitest";
import type { DayCampOffer, TripOffer } from "@/lib/offers/types";
import { OfferListState } from "./OfferListState";

const trip: TripOffer = {
  id: "trip",
  slug: "trip",
  offerKind: "trip",
  activity: "surf",
  title: "Wyjazd",
  subtitle: "",
  shortDescription: "",
  content: { paragraphs: [], highlights: [], included: [], excluded: [], schedule: [] },
  location: "",
  startDate: "2099-08-01",
  endDate: "2099-08-07",
  durationDays: 7,
  groupSizeMin: null,
  groupSizeMax: null,
  priceFrom: 100,
  currency: "PLN",
  bookingUrl: "https://example.com",
  showLastPlacesBadge: false,
  heroImageUrl: null,
  images: [],
  accommodationImages: [],
};
const camp: DayCampOffer = {
  ...trip,
  id: "camp",
  slug: "camp",
  title: "Obóz testowy",
  offerKind: "day_camp",
  activity: "wake",
  startDate: "2000-01-01",
  endDate: "2000-01-05",
  campTermDates: [
    { startDate: "2000-01-01", endDate: "2000-01-05" },
    { startDate: "2099-07-01", endDate: "2099-07-05" },
  ],
  content: {
    paragraphs: [],
    highlights: [],
    included: [],
    excluded: [],
    dayProgram: [],
    venueDescription: "",
    parentInfo: { ageRange: "", supervision: "", safety: "" },
    terms: [],
  },
};
async function renderList(props: React.ComponentProps<typeof OfferListState>) {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <OfferListState {...props} />,
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
}
afterEach(cleanup);
it("sorts active camps with trips, labels them and links to their details", async () => {
  await renderList({ offers: [trip, camp], isPending: false, isError: false, onRetry: vi.fn() });
  const links = screen.getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual(["/obozy/camp", "/wyjazdy/trip"]);
  expect(screen.getByText("Obóz")).toBeInTheDocument();
});
it("shows an empty state when only finished or undated camps remain", async () => {
  await renderList({
    offers: [{ ...camp, campTermDates: [{ startDate: "2000-01-01", endDate: "2000-01-05" }] }],
    isPending: false,
    isError: false,
    onRetry: vi.fn(),
  });
  expect(screen.getByText(/Nie mamy teraz/)).toBeInTheDocument();
});
it("keeps available trips visible and allows retry after a camp failure", async () => {
  const retry = vi.fn();
  await renderList({ offers: [trip], isPending: false, isError: true, onRetry: retry });
  expect(screen.getByRole("link", { name: /Wyjazd/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Spróbuj ponownie/ }));
  expect(retry).toHaveBeenCalledOnce();
});
it("does not limit active camps", async () => {
  const camps = Array.from({ length: 8 }, (_, i) => ({
    ...camp,
    id: String(i),
    slug: String(i),
    title: `Obóz ${i}`,
  }));
  await renderList({ offers: camps, isPending: false, isError: false, onRetry: vi.fn() });
  expect(screen.getAllByRole("link")).toHaveLength(8);
});
