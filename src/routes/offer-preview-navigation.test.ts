import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { createElement } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";

vi.mock("@/components/public/PublicHeader", () => ({ PublicHeader: () => null }));
vi.mock("@/components/public/PublicFooter", () => ({ PublicFooter: () => null }));
vi.mock("@/components/public/RentalSection", () => ({ RentalSection: () => null }));
vi.mock("@/components/seo/PublicJsonLd", () => ({ PublicJsonLd: () => null }));

const repositories = vi.hoisted(() => ({ published: vi.fn(), preview: vi.fn() }));
vi.mock("@/lib/offers/public-repository", () => ({
  getPublishedOfferBySlug: repositories.published,
}));
vi.mock("@/lib/offers/admin-repository", () => ({
  getAdminPreviewOfferBySlug: repositories.preview,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it.each([
  ["/wyjazdy/na-desce", "trip"],
  ["/obozy/na-desce", "day_camp"],
] as const)(
  "switches between published and preview data at the same slug: %s",
  async (path, offerKind) => {
    vi.stubEnv("VITE_SITE_URL", "https://vhsboard.example");
    vi.stubEnv("VITE_SEO_INDEXING", "true");
    const publicOffer = {
      slug: "na-desce",
      offerKind,
      title: "Opublikowana",
      location: "Głowno",
      shortDescription: "Opis publiczny",
    };
    repositories.published.mockResolvedValue(publicOffer);
    repositories.preview.mockResolvedValue({ ...publicOffer, title: "Zmieniony szkic" });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: [path] }),
    });
    await router.load();
    expect(router.state.matches.at(-1)?.loaderData).toMatchObject({
      preview: false,
      offer: { title: "Opublikowana" },
    });
    await router.navigate({ href: `${path}?preview=true` });
    expect(router.state.matches.at(-1)?.loaderData).toMatchObject({
      preview: true,
      offer: { title: "Zmieniony szkic" },
    });
    await router.navigate({ href: path });
    expect(router.state.matches.at(-1)?.loaderData).toMatchObject({
      preview: false,
      offer: { title: "Opublikowana" },
    });
    queryClient.clear();
  },
);

it.each(["/wyjazdy/na-desce", "/obozy/na-desce", "/wypozyczalnia"])(
  "keeps generated navigation to %s free of default search values",
  async (path) => {
    repositories.published.mockResolvedValue(null);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    await router.load();
    await router.navigate({ href: path });
    expect(router.state.location.href).toBe(path);
    queryClient.clear();
  },
);

it.each([
  ["/wyjazdy/na-desce", "/wyjazdy/na-desce"],
  ["/obozy/na-desce", "/obozy/na-desce"],
  ["/wypozyczalnia", "/wypozyczalnia"],
  [
    "/wyjazdy/na-desce?preview=false&utm_source=test#opis",
    "/wyjazdy/na-desce?utm_source=test#opis",
  ],
  [
    "/obozy/na-desce?preview=true&utm_source=test#opis",
    "/obozy/na-desce?preview=true&utm_source=test#opis",
  ],
  [
    "/wypozyczalnia?kind=&slug=&utm_source=test#sprzet",
    "/wypozyczalnia?utm_source=test#sprzet",
  ],
  [
    "/wypozyczalnia?kind=trip&slug=na-desce&utm_source=test#sprzet",
    "/wypozyczalnia?kind=trip&slug=na-desce&utm_source=test#sprzet",
  ],
] as const)("preserves the intended URL on first entry: %s", async (path, expected) => {
  repositories.published.mockResolvedValue(null);
  repositories.preview.mockResolvedValue(null);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(createElement(RouterProvider, { router }));
  await waitFor(() => {
    expect(router.state.status).toBe("idle");
    expect(router.state.matches.at(-1)?.pathname).toBe(path.split("?")[0]);
  });
  expect(router.state.location.href).toBe(expected);
  queryClient.clear();
});

it.each([
  ["trip", "/wyjazdy/na-desce/"],
  ["day_camp", "/obozy/na-desce/"],
] as const)("keeps the rental return link for %s", async (kind, href) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [`/wypozyczalnia?kind=${kind}&slug=na-desce`] }),
  });
  render(createElement(RouterProvider, { router }));
  expect(await screen.findByRole("link", { name: /Wróć do oferty/ })).toHaveAttribute("href", href);
  queryClient.clear();
});
