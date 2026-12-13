import { recoverExpiredOfferImages } from "@/lib/offers/image-error-recovery";
import { sessionChangeEvent } from "@/lib/auth/recovery-bootstrap";
import { removeQueriesOnSessionChange } from "@/lib/auth/session-cache";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useMatches,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { DevelopmentBanner } from "@/components/environment/DevelopmentBanner";
import { isDevelopmentSite } from "@/lib/env";

import { CookieConsentProvider } from "@/components/cookie-consent/CookieConsentProvider";
import { ConsentTracking } from "@/components/cookie-consent/ConsentTracking";
import { PortalThemeProvider } from "@/components/public/PortalThemeProvider";
import { getRobotsContent } from "@/lib/seo";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Nie znaleziono strony</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Strona, której szukasz, nie istnieje lub została przeniesiona.
        </p>
        <div className="mt-6">
          <Link
            to="/wyjazdy"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Zobacz wyjazdy
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Ta strona się nie wczytała
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Coś poszło nie tak po naszej stronie. Spróbuj odświeżyć albo wróć na stronę główną.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Spróbuj ponownie
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent winter:hover:bg-interaction winter:hover:text-primary-foreground"
          >
            Strona główna
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "VHSBOARD — wyjazdy, eventy i obozy" },
      { name: "robots", content: getRobotsContent(false) },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pl">
      <head>
        <HeadContent />
      </head>
      <body data-development-site={isDevelopmentSite() ? "true" : undefined}>
        <DevelopmentBanner />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function SessionOutlet() {
  const protectedView = useMatches({
    select: (matches) =>
      matches.some((match) => {
        switch (match.routeId) {
          case "/admin/":
          case "/admin/$slug":
          case "/admin/dokumenty":
          case "/admin/portal":
            return true;
          case "/wyjazdy/$slug":
          case "/obozy/$slug":
            return match.search.preview === true;
          default:
            return false;
        }
      }),
  });

  return protectedView ? <ProtectedOutlet /> : <Outlet />;
}

function ProtectedOutlet() {
  const router = useRouter();
  const [revoked, setRevoked] = useState(false);
  useEffect(() => {
    const revoke = () => {
      // Removing queries alone leaves mounted observers and local editor state intact.
      setRevoked(true);
      void router.navigate({ to: "/admin/login", replace: true });
    };
    window.addEventListener(sessionChangeEvent, revoke);
    return () => window.removeEventListener(sessionChangeEvent, revoke);
  }, [router]);

  return revoked ? null : <Outlet />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => recoverExpiredOfferImages(queryClient), [queryClient]);
  useEffect(() => removeQueriesOnSessionChange(queryClient), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <PortalThemeProvider>
        <CookieConsentProvider>
          <ConsentTracking />
          <SessionOutlet />
        </CookieConsentProvider>
      </PortalThemeProvider>
    </QueryClientProvider>
  );
}
