import type { CookiePreferences } from "./cookie-consent";
import { readRecoveryMarker } from "./auth/recovery-bootstrap";
import { getGtmContainerIdFrom } from "./env";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export type TrackingPage = { url: string; title: string };

const productionOrigin = "https://vhsboard.pl";

export function isPublicTrackingPage(url: URL) {
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname).toLowerCase();
  } catch {
    return false;
  }
  return (
    url.origin === productionOrigin &&
    !/^\/admin(?:\/|$)/.test(pathname) &&
    !["/admin-shell", "/spa-shell"].includes(pathname.replace(/\/$/, "")) &&
    !pathname.startsWith("/_shell/") &&
    !hasAuthCallback(url) &&
    !url.searchParams.getAll("preview").some((value) => value !== "false" && value !== "")
  );
}

function hasAuthCallback(url: URL) {
  const fragment = new URLSearchParams(url.hash.slice(1));
  return [url.searchParams, fragment].some(
    (params) =>
      ["access_token", "refresh_token", "id_token", "token_hash", "code"].some((key) =>
        params.has(key),
      ) ||
      params.get("type") === "recovery" ||
      (params.has("error") && params.has("error_code")),
  );
}

function consentState(preferences: CookiePreferences) {
  return {
    analytics_storage: preferences.analytics ? "granted" : "denied",
    ad_storage: preferences.marketing ? "granted" : "denied",
    ad_user_data: preferences.marketing ? "granted" : "denied",
    ad_personalization: preferences.marketing ? "granted" : "denied",
  };
}

function cleanReferrer(value: string) {
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol)) return "";
    if (url.origin === productionOrigin && !isPublicTrackingPage(url)) return "";
    return `${url.origin}${url.pathname}`;
  } catch {
    return "";
  }
}

function clearRevokedCookies(browser: Window, analytics: boolean, marketing: boolean) {
  for (const entry of browser.document.cookie.split("; ")) {
    const name = entry.split("=")[0] ?? "";
    const remove =
      (analytics && /^(?:_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name)) ||
      (marketing && /^(?:_fbp$|_fbc$|_gcl_)/.test(name));
    if (!remove) continue;

    // Tags use root cookies, either host-only or on the parent domain.
    for (const domain of ["", "; Domain=vhsboard.pl"]) {
      browser.document.cookie = `${name}=; Max-Age=0; Path=/${domain}; SameSite=Lax`;
    }
  }
}

export function createConsentTracking(
  browser: Window,
  siteUrl: string | undefined,
  containerId: string | undefined,
  restart: (targetUrl?: string) => void = (targetUrl) =>
    targetUrl ? browser.location.replace(targetUrl) : browser.location.reload(),
) {
  const configuredContainerId = getGtmContainerIdFrom({ VITE_GTM_CONTAINER_ID: containerId });
  let previousPreferences: CookiePreferences | undefined;
  let started = false;
  let stopped = false;
  let currentPage = "";
  let pageReferrer = "";
  let analyticsPage = "";
  let marketingPage = "";

  function command(
    _name: "consent",
    _action: "default" | "update",
    _state: ReturnType<typeof consentState>,
  ) {
    // gtag's command queue expects an Arguments object, not an event object.
    // eslint-disable-next-line prefer-rest-params
    browser.dataLayer!.push(arguments);
  }

  function sync(preferences: CookiePreferences, page: TrackingPage) {
    if (
      stopped ||
      !configuredContainerId ||
      siteUrl !== productionOrigin ||
      browser.location.origin !== productionOrigin
    )
      return;

    const url = new URL(page.url);
    const browserUrl = new URL(browser.location.href);
    const recovery = readRecoveryMarker();
    if (
      !isPublicTrackingPage(url) ||
      hasAuthCallback(browserUrl) ||
      (recovery && recovery.expiresAt > Date.now())
    ) {
      if (started) {
        stopped = true;
        restart(hasAuthCallback(browserUrl) ? browserUrl.href : page.url);
      }
      return;
    }

    const revokeAnalytics = previousPreferences?.analytics === true && !preferences.analytics;
    const revokeMarketing = previousPreferences?.marketing === true && !preferences.marketing;
    if (started && (revokeAnalytics || revokeMarketing)) {
      // A denied update alone can leave Google sending cookieless pings and Meta running.
      // The choice is already persisted by the banner; a new document starts clean.
      stopped = true;
      clearRevokedCookies(browser, revokeAnalytics, revokeMarketing);
      restart();
      return;
    }

    browser.dataLayer ??= [];
    if (!previousPreferences) {
      command("consent", "default", consentState({ analytics: false, marketing: false }));
    }

    const changed =
      !previousPreferences ||
      previousPreferences.analytics !== preferences.analytics ||
      previousPreferences.marketing !== preferences.marketing;

    if (changed) {
      command("consent", "update", consentState(preferences));
      previousPreferences = { ...preferences };
    }

    if (!started && (preferences.analytics || preferences.marketing)) {
      started = true;
      browser.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = browser.document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${configuredContainerId}`;
      browser.document.head.append(script);
    }

    const consent = {
      consent_analytics: preferences.analytics,
      consent_marketing: preferences.marketing,
    };
    // Query strings and fragments can contain personal data or administrator tokens.
    const location = `${url.origin}${url.pathname}`;
    if (started && location !== currentPage) {
      pageReferrer = currentPage || cleanReferrer(browser.document.referrer);
      currentPage = location;
    }
    const pageMetadata = {
      page_location: location,
      page_title: page.title,
      page_referrer: currentPage ? pageReferrer : cleanReferrer(browser.document.referrer),
    };
    if (changed) {
      browser.dataLayer.push({ event: "vhsboard_consent_update", ...consent, ...pageMetadata });
    }
    if (!started) return;

    const sendAnalytics = preferences.analytics && analyticsPage !== location;
    const sendMarketing = preferences.marketing && marketingPage !== location;
    if (!sendAnalytics && !sendMarketing) return;

    browser.dataLayer.push({
      event: "vhsboard_page_view",
      ...consent,
      send_analytics: sendAnalytics,
      send_marketing: sendMarketing,
      ...pageMetadata,
    });
    if (sendAnalytics) analyticsPage = location;
    if (sendMarketing) marketingPage = location;
  }

  return { sync };
}
