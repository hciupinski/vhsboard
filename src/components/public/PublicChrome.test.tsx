import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CookieConsentProvider } from "@/components/cookie-consent/CookieConsentProvider";

import { PublicFooter } from "./PublicFooter";
import { PublicHeader } from "./PublicHeader";

const publicSiteEnv = {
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

const renderPublicChrome = async (initialEntry: string) => {
  for (const [name, value] of Object.entries(publicSiteEnv)) {
    vi.stubEnv(name, value);
  }

  const rootRoute = createRootRoute();
  const routes = ["/", "/wyjazdy", "/eventy", "/obozy", "/o-nas", "/kontakt"].map((path) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path,
      component: () => (
        <CookieConsentProvider>
          <PublicHeader />
          <PublicFooter />
        </CookieConsentProvider>
      ),
    }),
  );
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });

  await router.load();
  return render(<RouterProvider router={router} />);
};

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("public navigation", () => {
  it("links to the rental page from the footer and left-aligns contact details on desktop", async () => {
    await renderPublicChrome("/wyjazdy");
    const footer = document.querySelector("footer")!;
    expect(within(footer).getByRole("link", { name: /wypożyczalnia/i })).toHaveAttribute(
      "href",
      "/wypozyczalnia/",
    );
    expect(footer.querySelector("address")).toHaveClass("sm:text-left");
  });
  it("uses a larger logo and strong uppercase primary navigation", async () => {
    await renderPublicChrome("/wyjazdy");

    const header = document.querySelector<HTMLElement>("[data-public-header]");
    if (!header) {
      throw new Error("Nie znaleziono nagłówka publicznego");
    }

    expect(within(header).getByRole("img", { name: "Logo VHSBOARD" })).toHaveAttribute(
      "width",
      "48",
    );
    expect(screen.getByRole("link", { name: "Wyjazdy" })).toHaveClass("uppercase", "font-bold");
  });

  it("links to the final public pages and exposes the current page", async () => {
    await renderPublicChrome("/wyjazdy");

    expect(screen.getByRole("link", { name: "Wyjazdy" })).toHaveAttribute("href", "/wyjazdy");
    expect(screen.getByRole("link", { name: "Wyjazdy" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Kontakt" })).toHaveAttribute("href", "/kontakt");
    expect(screen.getByRole("link", { name: "Eventy" })).toHaveAttribute("href", "/eventy");
    expect(screen.getByRole("link", { name: "Obozy" })).toHaveAttribute("href", "/obozy");
  });

  it("shows the complete navigation in the same order on desktop and mobile", async () => {
    const user = userEvent.setup();
    await renderPublicChrome("/");

    const expectedLinks = [
      ["Wyjazdy", "/wyjazdy"],
      ["Obozy", "/obozy"],
      ["Eventy", "/eventy"],
      ["O nas", "/o-nas"],
      ["Kontakt", "/kontakt"],
    ];
    const linkDetails = (navigation: HTMLElement) =>
      within(navigation)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]);

    const desktopNavigation = screen.getByRole("navigation", { name: "Nawigacja główna" });
    const desktopLinks = within(desktopNavigation).getByRole("link", {
      name: "Wyjazdy",
    }).parentElement!;
    expect(linkDetails(desktopLinks)).toEqual(expectedLinks);

    await user.click(screen.getByRole("button", { name: "Otwórz menu" }));
    expect(linkDetails(screen.getByRole("navigation", { name: "Menu mobilne" }))).toEqual(
      expectedLinks,
    );
  });

  it("opens the same navigation in a labelled mobile menu", async () => {
    const user = userEvent.setup();
    await renderPublicChrome("/");

    await user.click(screen.getByRole("button", { name: "Otwórz menu" }));

    const menu = screen.getByRole("dialog", { name: "Menu główne" });
    expect(menu).toBeInTheDocument();
    expect(within(menu).getByRole("link", { name: "Wyjazdy" })).toHaveClass(
      "uppercase",
      "font-bold",
    );
  });

  it("restores trigger focus after Escape and closes after navigation", async () => {
    const user = userEvent.setup();
    await renderPublicChrome("/");
    const trigger = screen.getByRole("button", { name: "Otwórz menu" });
    await user.click(trigger);
    expect(screen.getByRole("dialog", { name: "Menu główne" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await user.click(trigger);
    await user.click(
      within(screen.getByRole("dialog", { name: "Menu główne" })).getByRole("link", {
        name: "Kontakt",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Menu główne" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "Kontakt" })).toHaveAttribute("aria-current", "page");
  });

  it("places social links at the bottom-right of the mobile menu", async () => {
    const user = userEvent.setup();
    await renderPublicChrome("/");

    await user.click(screen.getByRole("button", { name: "Otwórz menu" }));

    const menu = screen.getByRole("dialog", { name: "Menu główne" });
    const facebook = within(menu).getByRole("link", { name: "Facebook" });
    expect(facebook.parentElement).toHaveClass("mt-auto", "self-end");
  });

  it("uses the primary colour when hovering the mobile menu button", async () => {
    await renderPublicChrome("/");

    expect(screen.getByRole("button", { name: "Otwórz menu" })).toHaveClass(
      "hover:bg-interaction",
      "hover:text-primary-foreground",
    );
  });

  it("uses deployment configuration for contact details in the footer", async () => {
    await renderPublicChrome("/kontakt");

    expect(screen.getByRole("link", { name: "kontakt@example.test" })).toHaveAttribute(
      "href",
      "mailto:kontakt@example.test",
    );
  });

  it("reopens cookie preferences from the public footer", async () => {
    const user = userEvent.setup();
    await renderPublicChrome("/");

    await user.click(screen.getByRole("button", { name: "Ustawienia cookies" }));

    expect(await screen.findByRole("dialog", { name: "Ustawienia cookies" })).toBeInTheDocument();
  });
});
