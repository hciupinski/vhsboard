// @vitest-environment-options {"url":"https://vhsboard.pl/"}
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { COOKIE_CONSENT_NAME, saveCookiePreferences } from "@/lib/cookie-consent";
import { CookieConsentProvider } from "./CookieConsentProvider";
import { ConsentTracking } from "./ConsentTracking";

beforeEach(() => {
  vi.stubEnv("VITE_SITE_URL", "https://vhsboard.pl");
  vi.stubEnv("VITE_GTM_CONTAINER_ID", "GTM-TEST123");
  delete window.dataLayer;
  document.title = "VHSBOARD";
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  document.cookie = `${COOKIE_CONSENT_NAME}=; Max-Age=0; Path=/`;
  document
    .querySelectorAll('script[src*="googletagmanager.com"]')
    .forEach((script) => script.remove());
});

function pageViews() {
  return (window.dataLayer ?? []).filter(
    (item): item is Record<string, unknown> =>
      typeof item === "object" &&
      item !== null &&
      "event" in item &&
      item.event === "vhsboard_page_view",
  );
}

async function mountSite(initialEntry = "/") {
  const root = createRootRoute({
    component: () => (
      <CookieConsentProvider>
        <ConsentTracking />
        <Outlet />
      </CookieConsentProvider>
    ),
  });
  const home = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <main>Start</main>,
  });
  const contact = createRoute({
    getParentRoute: () => root,
    path: "/kontakt",
    component: () => <main>Kontakt</main>,
  });
  const admin = createRoute({
    getParentRoute: () => root,
    path: "/admin",
    component: () => <main>Admin</main>,
  });
  const router = createRouter({
    routeTree: root.addChildren([home, contact, admin]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });
  await act(() => router.load());
  render(<RouterProvider router={router} />);
  return router;
}

it("bridges a banner acceptance and settled SPA navigations to one page view each", async () => {
  const user = userEvent.setup();
  const router = await mountSite();
  await screen.findByText("Start");
  expect(pageViews()).toHaveLength(0);
  expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
  await user.click(await screen.findByRole("button", { name: "Akceptuję wszystkie" }));
  await waitFor(() => expect(pageViews()).toHaveLength(1));
  await act(() => router.navigate({ to: "/kontakt" }));
  await waitFor(() => expect(pageViews()).toHaveLength(2));
  expect(pageViews()[1]).toMatchObject({
    page_location: "https://vhsboard.pl/kontakt",
    page_referrer: "https://vhsboard.pl/",
  });
  await act(() => router.navigate({ to: "/" }));
  await waitFor(() => expect(pageViews()).toHaveLength(3));
  expect(document.querySelectorAll('script[src*="googletagmanager.com"]')).toHaveLength(1);
});

it("restores saved consent on a direct page entry", async () => {
  saveCookiePreferences({ analytics: true, marketing: false });
  await mountSite("/kontakt");
  await waitFor(() => expect(pageViews()).toHaveLength(1));
  expect(pageViews()[0]).toMatchObject({
    page_location: "https://vhsboard.pl/kontakt",
    send_analytics: true,
    send_marketing: false,
  });
});

it("keeps the admin shell free of tags even with previously accepted cookies", async () => {
  saveCookiePreferences({ analytics: true, marketing: true });
  await mountSite("/admin");
  await screen.findByText("Admin");
  expect(window.dataLayer).toBeUndefined();
  expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
});

it("leaves tracking disabled when no container is configured in the environment", async () => {
  vi.stubEnv("VITE_GTM_CONTAINER_ID", "");
  saveCookiePreferences({ analytics: true, marketing: true });
  await mountSite();
  await screen.findByText("Start");
  expect(window.dataLayer).toBeUndefined();
  expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
});
