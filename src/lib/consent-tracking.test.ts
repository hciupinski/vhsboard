// @vitest-environment-options {"url":"https://vhsboard.pl/"}
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createConsentTracking } from "./consent-tracking";

const denied = { analytics: false, marketing: false };
const analytics = { analytics: true, marketing: false };
const marketing = { analytics: false, marketing: true };
const all = { analytics: true, marketing: true };
const home = { url: "https://vhsboard.pl/", title: "VHSBOARD" };

function events(name: string) {
  return (window.dataLayer ?? []).filter(
    (item): item is Record<string, unknown> =>
      typeof item === "object" && item !== null && "event" in item && item.event === name,
  );
}

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  delete window.dataLayer;
});

afterEach(() => {
  window.sessionStorage.clear();
  document
    .querySelectorAll('script[src*="googletagmanager.com"]')
    .forEach((script) => script.remove());
  document.cookie.split("; ").forEach((entry) => {
    document.cookie = `${entry.split("=")[0]}=; Max-Age=0; Path=/`;
    document.cookie = `${entry.split("=")[0]}=; Max-Age=0; Path=/; Domain=vhsboard.pl`;
  });
});

describe("consent-gated tracking", () => {
  it.each([undefined, "", "not-a-container", "G-TEST123", "GTM-TEST&other=value"])(
    "does not load tags with a missing or invalid container setting: %s",
    (containerId) => {
      createConsentTracking(window, "https://vhsboard.pl", containerId).sync(all, home);
      expect(window.dataLayer).toBeUndefined();
      expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
    },
  );

  it("uses the configured container without a hardcoded fallback", () => {
    createConsentTracking(window, "https://vhsboard.pl", "GTM-OTHER456").sync(all, home);
    expect(document.querySelector("script")?.src).toBe(
      "https://www.googletagmanager.com/gtm.js?id=GTM-OTHER456",
    );
  });

  it("makes cleaned page metadata available when consent initializes the Google tag", () => {
    createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123").sync(analytics, {
      url: "https://vhsboard.pl/kontakt?email=private#dokumenty",
      title: "Kontakt",
    });
    expect(events("vhsboard_consent_update")[0]).toMatchObject({
      page_location: "https://vhsboard.pl/kontakt",
      page_title: "Kontakt",
      page_referrer: "",
    });
  });

  it("queues denied defaults without contacting GTM before consent", () => {
    createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123").sync(denied, home);

    expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
    expect(Array.from(window.dataLayer![0] as IArguments)).toEqual([
      "consent",
      "default",
      {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      },
    ]);
    expect(events("vhsboard_page_view")).toEqual([]);
  });

  it.each([
    [analytics, "granted", "denied", true, false],
    [marketing, "denied", "granted", false, true],
    [all, "granted", "granted", true, true],
  ])(
    "restores granular consent before bootstrapping tags: %j",
    (consent, ga, ads, sendGa, sendMeta) => {
      createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123").sync(consent, home);

      const messages = window.dataLayer!;
      expect(Array.from(messages[1] as IArguments)).toEqual([
        "consent",
        "update",
        {
          analytics_storage: ga,
          ad_storage: ads,
          ad_user_data: ads,
          ad_personalization: ads,
        },
      ]);
      expect(messages[2]).toMatchObject({ event: "gtm.js" });
      expect(messages[3]).toMatchObject({
        event: "vhsboard_consent_update",
        consent_analytics: sendGa,
        consent_marketing: sendMeta,
      });
      expect(events("vhsboard_page_view")).toEqual([
        expect.objectContaining({
          page_location: "https://vhsboard.pl/",
          page_title: "VHSBOARD",
          send_analytics: sendGa,
          send_marketing: sendMeta,
        }),
      ]);
      expect(document.querySelector("script")?.src).toBe(
        "https://www.googletagmanager.com/gtm.js?id=GTM-TEST123",
      );
    },
  );

  it("starts on acceptance and tracks only the current page, without replaying unconsented visits", () => {
    const tracker = createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123");
    tracker.sync(denied, home);
    const trip = { url: "https://vhsboard.pl/wyjazdy/test?email=private#program", title: "Wyjazd" };
    tracker.sync(denied, trip);
    tracker.sync(analytics, trip);
    tracker.sync(analytics, trip);

    expect(events("vhsboard_page_view")).toEqual([
      expect.objectContaining({
        page_location: "https://vhsboard.pl/wyjazdy/test",
        page_title: "Wyjazd",
      }),
    ]);
    expect(document.querySelectorAll('script[src*="googletagmanager.com"]')).toHaveLength(1);
  });

  it("counts real SPA navigation and back navigation, but ignores hash and query changes", () => {
    const tracker = createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123");
    tracker.sync(all, home);
    tracker.sync(all, { ...home, url: "https://vhsboard.pl/?utm_source=test#oferty" });
    tracker.sync(all, { url: "https://vhsboard.pl/kontakt", title: "Kontakt" });
    tracker.sync(all, home);

    expect(
      events("vhsboard_page_view").map((event) => [event["page_location"], event["page_referrer"]]),
    ).toEqual([
      ["https://vhsboard.pl/", ""],
      ["https://vhsboard.pl/kontakt", "https://vhsboard.pl/"],
      ["https://vhsboard.pl/", "https://vhsboard.pl/kontakt"],
    ]);
    expect(events("vhsboard_consent_update")).toHaveLength(1);
  });

  it("sends the current page only to the newly accepted category", () => {
    const tracker = createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123");
    tracker.sync(analytics, home);
    tracker.sync(all, home);

    expect(
      events("vhsboard_page_view").map((event) => [
        event["send_analytics"],
        event["send_marketing"],
      ]),
    ).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it.each([
    ["https://develop.vhsboard.pages.dev", "https://vhsboard.pl/"],
    ["https://vhsboard.pl", "https://develop.vhsboard.pages.dev/"],
    ["https://vhsboard.pl", "https://vhsboard.pl/admin"],
    ["https://vhsboard.pl", "https://vhsboard.pl/admin/login"],
    ["https://vhsboard.pl", "https://vhsboard.pl/ADMIN/login"],
    ["https://vhsboard.pl", "https://vhsboard.pl/%61dmin/login"],
    ["https://vhsboard.pl", "https://vhsboard.pl/admin-shell"],
    ["https://vhsboard.pl", "https://vhsboard.pl/spa-shell"],
    ["https://vhsboard.pl", "https://vhsboard.pl/_shell/app.html"],
    ["https://vhsboard.pl", "https://vhsboard.pl/wyjazdy/test?preview=true"],
    [
      "https://vhsboard.pl",
      "https://vhsboard.pl/#type=recovery&access_token=example&refresh_token=example",
    ],
    ["https://vhsboard.pl", "https://vhsboard.pl/?code=example"],
  ])("never bootstraps tags on excluded environment or page: %s %s", (siteUrl, url) => {
    createConsentTracking(window, siteUrl, "GTM-TEST123").sync(all, { url, title: "Private" });

    expect(window.dataLayer).toBeUndefined();
    expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
  });

  it("checks the actual browser origin even when given a production page URL", () => {
    const browser = {
      location: new URL("https://preview.vhsboard.pages.dev/"),
    } as unknown as Window;
    createConsentTracking(browser, "https://vhsboard.pl", "GTM-TEST123").sync(all, home);

    expect(window.dataLayer).toBeUndefined();
  });

  it("checks browser auth callbacks even if router location is already normalized", () => {
    window.history.replaceState(
      {},
      "",
      "/#type=recovery&access_token=example&refresh_token=example",
    );
    createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123").sync(all, home);
    expect(window.dataLayer).toBeUndefined();
    expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
  });

  it("keeps tags disabled after auth removes the fragment while password recovery is active", () => {
    window.sessionStorage.setItem(
      "vhsboard-password-recovery",
      JSON.stringify({
        userId: "00000000-0000-0000-0000-000000000001",
        expiresAt: Date.now() + 60000,
      }),
    );
    createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123").sync(all, home);
    expect(window.dataLayer).toBeUndefined();
  });

  it("removes revoked-category cookies and reloads before sending more events", () => {
    const reload = vi.fn();
    const tracker = createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123", reload);
    tracker.sync(all, home);
    document.cookie = "_ga=analytics; Path=/; Domain=vhsboard.pl";
    document.cookie = "_ga_TEST=analytics; Path=/";
    document.cookie = "_fbp=marketing; Path=/";
    document.cookie = "vhsboard_cookie_consent=saved-choice; Path=/";
    const messageCount = window.dataLayer!.length;

    tracker.sync(marketing, home);
    tracker.sync(all, { url: "https://vhsboard.pl/kontakt", title: "Kontakt" });

    expect(reload).toHaveBeenCalledTimes(1);
    expect(document.cookie).not.toMatch(/_ga/);
    expect(document.cookie).toContain("_fbp=marketing");
    expect(document.cookie).toContain("vhsboard_cookie_consent=saved-choice");
    expect(window.dataLayer).toHaveLength(messageCount);
  });

  it("clears marketing cookies on withdrawal without removing retained analytics cookies", () => {
    const reload = vi.fn();
    const tracker = createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123", reload);
    tracker.sync(all, home);
    document.cookie = "_fbp=pixel; Path=/; Domain=vhsboard.pl";
    document.cookie = "_fbc=pixel; Path=/";
    document.cookie = "_gcl_au=advertising; Path=/";
    document.cookie = "_ga=analytics; Path=/";
    tracker.sync(analytics, home);

    expect(reload).toHaveBeenCalledOnce();
    expect(document.cookie).not.toMatch(/_fbp|_fbc|_gcl_/);
    expect(document.cookie).toContain("_ga=analytics");
  });

  it("unloads previously started tags when entering admin or offer preview", () => {
    const reload = vi.fn();
    const tracker = createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123", reload);
    tracker.sync(all, home);
    const messageCount = window.dataLayer!.length;
    tracker.sync(all, { url: "https://vhsboard.pl/admin", title: "Admin" });

    expect(reload).toHaveBeenCalledOnce();
    expect(window.dataLayer).toHaveLength(messageCount);
  });

  it("navigates to the private target even before browser history has flushed", () => {
    const restart = vi.fn();
    const tracker = createConsentTracking(window, "https://vhsboard.pl", "GTM-TEST123", restart);
    tracker.sync(all, home);
    expect(window.location.pathname).toBe("/");
    tracker.sync(all, { url: "https://vhsboard.pl/ADMIN/login?next=offer#form", title: "Admin" });
    expect(restart).toHaveBeenCalledWith("https://vhsboard.pl/ADMIN/login?next=offer#form");
  });
});
