import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { createConsentTracking, isPublicTrackingPage } from "@/lib/consent-tracking";
import { useCookieConsent } from "./useCookieConsent";

export function ConsentTracking() {
  const router = useRouter();
  const { consent } = useCookieConsent();
  const tracking = useRef<ReturnType<typeof createConsentTracking> | null>(null);

  useEffect(() => {
    if (!consent) return;
    tracking.current ??= createConsentTracking(
      window,
      import.meta.env["VITE_SITE_URL"],
      import.meta.env["VITE_GTM_CONTAINER_ID"],
    );

    const sync = (href = router.state.location.href) => {
      tracking.current!.sync(consent, {
        url: new URL(href, window.location.origin).href,
        title: document.title,
      });
    };
    const unsubscribeRendered = router.subscribe("onRendered", () => sync());
    const unsubscribeBeforeLoad = router.subscribe("onBeforeLoad", ({ toLocation }) => {
      // End the measured document as soon as navigation enters the CMS or a preview.
      if (!isPublicTrackingPage(new URL(toLocation.href, window.location.origin))) {
        sync(toLocation.href);
      }
    });
    if (router.state.status === "idle") sync();

    return () => {
      unsubscribeRendered();
      unsubscribeBeforeLoad();
    };
  }, [consent, router]);

  return null;
}
