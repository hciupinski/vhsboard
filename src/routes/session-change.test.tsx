import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { sessionChangeEvent } from "@/lib/auth/recovery-bootstrap";
import { routeTree } from "@/routeTree.gen";
import { tripOffer } from "@/test/offer-fixtures";

vi.mock("@/lib/auth/session", () => ({
  getAdminSession: async () => ({ userId: "admin" }),
  signOut: async () => {
    window.dispatchEvent(new Event(sessionChangeEvent));
  },
}));
vi.mock("@/components/admin/RentalDocumentManager", () => ({ RentalDocumentManager: () => null }));
vi.mock("@/components/admin/PortalThemeManager", () => ({ PortalThemeManager: () => null }));
vi.mock("@/components/offers/RelatedTripsSection", () => ({ RelatedTripsSection: () => null }));
vi.mock("@/lib/offers/public-repository", () => ({
  getPublishedOfferBySlug: async () => tripOffer,
}));
vi.mock("@/lib/offers/admin-repository", () => ({
  getAdminPreviewOfferBySlug: async (slug: string, offerKind: string) => ({
    ...tripOffer,
    slug,
    offerKind,
    activity: "snow",
    content: {
      ...tripOffer.content,
      terms: [],
      dayProgram: [],
      parentInfo: { ageRange: "", supervision: "", safety: "" },
    },
  }),
}));

afterEach(cleanup);

async function mount(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

it.each([
  ["/admin/portal", "Ustawienia portalu"],
  ["/wyjazdy/surf?preview=true", tripOffer.title],
  ["/obozy/surf?preview=true", tripOffer.title],
])("removes the mounted protected view on session change at %s", async (path, title) => {
  const router = await mount(path);
  const heading = await screen.findByRole("heading", { name: title });
  act(() => {
    window.dispatchEvent(new Event(sessionChangeEvent));
  });
  expect(heading).not.toBeInTheDocument();
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin/login"));
  expect(await screen.findByRole("heading", { name: "Zaloguj się" })).toBeVisible();
});

it.each([
  "/wyjazdy/atlantic-surf-week",
  "/admin/login?next=%2Fadmin%2Fportal",
  "/admin/reset-password",
])("leaves %s in place on session change", async (path) => {
  const router = await mount(path);
  const href = router.state.location.href;
  await act(async () => {
    window.dispatchEvent(new Event(sessionChangeEvent));
  });
  expect(router.state.location.href).toBe(href);
});

it("replaces the CMS entry once when the local sign-out button emits a session change", async () => {
  const user = userEvent.setup();
  const router = await mount("/admin/portal");
  await user.click(await screen.findByRole("button", { name: "Wyloguj" }));
  expect(await screen.findByRole("heading", { name: "Zaloguj się" })).toBeVisible();
  expect(router.history.length).toBe(1);
});
