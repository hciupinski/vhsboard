import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  COOKIE_CONSENT_NAME,
  getCookiePreferences,
  saveCookiePreferences,
} from "@/lib/cookie-consent";

import { CookieConsentProvider } from "./CookieConsentProvider";
import { useCookieConsent } from "./useCookieConsent";

function CookieSettingsTrigger() {
  const { openPreferences } = useCookieConsent();

  return <button onClick={openPreferences}>Ustawienia cookies</button>;
}

function SavedConsent() {
  const { consent } = useCookieConsent();
  return <output aria-label="Zapisane zgody">{JSON.stringify(consent)}</output>;
}

const clearCookiePreferences = () => {
  document.cookie = `${COOKIE_CONSENT_NAME}=; Max-Age=0; Path=/; SameSite=Lax`;
};

afterEach(() => {
  cleanup();
  clearCookiePreferences();
});

describe("CookieConsentProvider", () => {
  it.each(["storage", "pageshow", "focus", "visibilitychange"])(
    "restores revoked consent from the shared cookie on %s",
    async (eventName) => {
      saveCookiePreferences({ analytics: true, marketing: true });
      render(
        <CookieConsentProvider>
          <SavedConsent />
        </CookieConsentProvider>,
      );
      expect(screen.getByLabelText("Zapisane zgody")).toHaveTextContent(
        '{"analytics":true,"marketing":true}',
      );
      saveCookiePreferences({ analytics: false, marketing: false });
      act(() => {
        if (eventName === "storage") {
          window.dispatchEvent(
            new StorageEvent("storage", { key: "vhsboard_cookie_consent_updated" }),
          );
        } else if (eventName === "visibilitychange") {
          document.dispatchEvent(new Event(eventName));
        } else window.dispatchEvent(new Event(eventName));
      });
      expect(screen.getByLabelText("Zapisane zgody")).toHaveTextContent(
        '{"analytics":false,"marketing":false}',
      );
    },
  );

  it("exposes saved consent rather than unsaved switches to tracking", async () => {
    saveCookiePreferences({ analytics: false, marketing: false });
    const user = userEvent.setup();
    render(
      <CookieConsentProvider>
        <CookieSettingsTrigger />
        <SavedConsent />
      </CookieConsentProvider>,
    );
    const saved = screen.getByLabelText("Zapisane zgody");
    expect(saved).toHaveTextContent('{"analytics":false,"marketing":false}');
    await user.click(screen.getByRole("button", { name: "Ustawienia cookies" }));
    await user.click(screen.getByRole("switch", { name: "Analityczne" }));
    expect(saved).toHaveTextContent('{"analytics":false,"marketing":false}');
    await user.click(screen.getByRole("button", { name: "Zapisz ustawienia" }));
    expect(saved).toHaveTextContent('{"analytics":true,"marketing":false}');
  });

  it("keeps tracking consent unchanged when saving the cookie fails", async () => {
    const user = userEvent.setup();
    render(
      <CookieConsentProvider>
        <SavedConsent />
      </CookieConsentProvider>,
    );
    const setter = vi.spyOn(document, "cookie", "set").mockImplementation(() => undefined);
    await user.click(await screen.findByRole("button", { name: "Akceptuję wszystkie" }));
    expect(screen.getByLabelText("Zapisane zgody")).toHaveTextContent(
      '{"analytics":false,"marketing":false}',
    );
    expect(screen.getByRole("heading", { name: "Szanujemy Twoją prywatność" })).toBeInTheDocument();
    setter.mockRestore();
  });

  it("stores disabled optional categories when the visitor rejects all", async () => {
    const user = userEvent.setup();
    render(
      <CookieConsentProvider>
        <p>Treść strony</p>
      </CookieConsentProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Odrzuć wszystkie" }));

    expect(
      screen.queryByRole("heading", { name: "Szanujemy Twoją prywatność" }),
    ).not.toBeInTheDocument();
    expect(getCookiePreferences()).toEqual({ analytics: false, marketing: false });
  });

  it("saves granular choices selected in preferences", async () => {
    const user = userEvent.setup();
    render(
      <CookieConsentProvider>
        <p>Treść strony</p>
      </CookieConsentProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Dostosuj" }));
    await user.click(screen.getByRole("switch", { name: "Analityczne" }));
    await user.click(screen.getByRole("button", { name: "Zapisz ustawienia" }));

    expect(getCookiePreferences()).toEqual({ analytics: true, marketing: false });
  });

  it("reopens preferences after a saved choice", async () => {
    const user = userEvent.setup();
    render(
      <CookieConsentProvider>
        <CookieSettingsTrigger />
      </CookieConsentProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Odrzuć wszystkie" }));
    await user.click(screen.getByRole("button", { name: "Ustawienia cookies" }));

    expect(await screen.findByRole("dialog", { name: "Ustawienia cookies" })).toBeInTheDocument();
  });
});
