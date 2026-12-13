import { offerImageQueryStaleTime } from "@/lib/offers/image-url-cache";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Compass, ExternalLink, Pencil, Plus } from "lucide-react";
import { Brand } from "@/components/Brand";
import { adminSelectClassName, Input } from "@/components/admin/form-controls";
import { AdminGuard, AdminSignOutButton } from "@/components/admin/AdminGuard";
import { DeleteOfferDialog } from "@/components/admin/DeleteOfferDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { isAdminOfferFinished, sortAdminOffers } from "@/lib/offers/admin-list";
import { getTodayInWarsaw } from "@/lib/offers/home-offers";
import type { OfferActivity, OfferKind, OfferStatus } from "@/lib/offers/types";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "CMS ofert — panel VHSBOARD" },
      {
        name: "description",
        content: "Twórz i edytuj oferty wyjazdów VHSBOARD: opis, cena, co w cenie i galeria.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "CMS ofert — panel VHSBOARD" },
      { property: "og:description", content: "Twórz i edytuj oferty wyjazdów VHSBOARD." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminList,
});

function AdminList() {
  return (
    <AdminGuard>
      <AdminListContent />
    </AdminGuard>
  );
}

const activityLabels: Record<OfferActivity, string> = {
  surf: "Surf",
  snow: "Snowboard",
  wake: "Wakeboard",
};

const offerKindLabels: Record<OfferKind, string> = {
  trip: "Wyjazd",
  day_camp: "Obozy",
};

const statusLabels: Record<OfferStatus, string> = {
  draft: "Szkic",
  published: "Opublikowana",
  archived: "Zarchiwizowana",
};

const updatedAtFormatter = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
});

const listAdminOffers = async () => {
  const repository = await import("@/lib/offers/admin-repository");
  return repository.listAdminOffers();
};

const resolveAdminImageUrls = async (paths: string[]) => {
  const repository = await import("@/lib/offers/admin-repository");
  return repository.resolveAdminImageUrls(paths);
};

const archiveOffer = async (id: string) => {
  const repository = await import("@/lib/offers/admin-repository");
  return repository.archiveOffer(id);
};

function AdminListContent() {
  const queryClient = useQueryClient();
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const {
    data: offers = [],
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-offers"],
    queryFn: listAdminOffers,
  });
  const today = getTodayInWarsaw();
  const sortedOffers = useMemo(() => sortAdminOffers(offers, today), [offers, today]);
  const searchTerm = search.trim().toLocaleLowerCase("pl-PL");
  const visibleOffers = sortedOffers.filter((offer) => {
    const finished = offer.status === "published" && isAdminOfferFinished(offer, today);
    const status = finished ? "finished" : offer.status;
    return (
      (!statusFilter || status === statusFilter) &&
      (!kindFilter || offer.offerKind === kindFilter) &&
      (!searchTerm ||
        `${offer.title} ${offer.location ?? ""}`.toLocaleLowerCase("pl-PL").includes(searchTerm))
    );
  });
  const heroImagePaths = useMemo(
    () => offers.flatMap(({ heroImagePath }) => (heroImagePath ? [heroImagePath] : [])),
    [offers],
  );
  const { data: signedImageUrls = new Map<string, string>() } = useQuery({
    queryKey: ["admin-offer-images", ...heroImagePaths],
    queryFn: () => resolveAdminImageUrls(heroImagePaths),
    staleTime: offerImageQueryStaleTime,
    enabled: heroImagePaths.length > 0,
  });
  const archiveMutation = useMutation({
    mutationFn: ({ id }: { id: string; slug: string }) => archiveOffer(id),
    onSuccess: async (_, { slug }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-offers"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-offer", slug] }),
        queryClient.invalidateQueries({ queryKey: ["published-offers"] }),
        queryClient.invalidateQueries({ queryKey: ["published-offer", slug] }),
      ]);
    },
  });

  const handleArchive = async (id: string, slug: string) => {
    setArchiveError(null);
    try {
      await archiveMutation.mutateAsync({ id, slug });
    } catch {
      setArchiveError("Nie udało się zarchiwizować oferty. Spróbuj ponownie.");
    }
  };

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b border-border/60 bg-background">
        <div className="mx-auto flex max-w-5xl flex-col items-stretch gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link to="/">
              <Brand />
            </Link>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold uppercase tracking-widest text-secondary-foreground">
              CMS ofert
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline" className="rounded-full">
              <Link to="/admin/dokumenty">Dokumenty</Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="rounded-full">
              <Link to="/admin/portal">Portal</Link>
            </Button>
            <AdminSignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-5 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-4xl tracking-wide">Twoje oferty</h1>
          <Button asChild>
            <Link to="/admin/$slug" params={{ slug: "new" }}>
              <Plus className="size-4" aria-hidden="true" /> Nowa oferta
            </Link>
          </Button>
        </div>

        {!isPending && !isError && offers.length > 0 ? (
          <div
            className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
            role="search"
            aria-label="Filtruj oferty"
          >
            <label className="col-span-2 grid gap-1 text-sm font-semibold sm:col-span-1">
              Nazwa lub miejsce
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Status
              <select
                className={adminSelectClassName}
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">Wszystkie</option>
                {Object.entries(statusLabels).map(([status, label]) => (
                  <option key={status} value={status}>
                    {label}
                  </option>
                ))}
                <option value="finished">Zakończona</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Rodzaj oferty
              <select
                className={adminSelectClassName}
                value={kindFilter}
                onChange={(event) => setKindFilter(event.target.value)}
              >
                <option value="">Wszystkie</option>
                {Object.entries(offerKindLabels).map(([kind, label]) => (
                  <option key={kind} value={kind}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}

        <div className="mt-5 divide-y divide-border/70">
          {archiveError ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {archiveError}
            </p>
          ) : null}
          {isPending ? (
            <p
              role="status"
              className="rounded-2xl border border-border p-10 text-center text-sm text-muted-foreground"
            >
              Ładowanie ofert…
            </p>
          ) : null}
          {isError ? (
            <div
              role="alert"
              className="rounded-2xl border border-border bg-background p-8 text-center"
            >
              <p className="text-sm text-muted-foreground">
                Nie udało się pobrać ofert. Spróbuj ponownie.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-4 rounded-full"
                onClick={() => void refetch()}
              >
                Spróbuj ponownie
              </Button>
            </div>
          ) : null}
          {visibleOffers.map((o) => (
            <article
              key={o.id}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-4 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:gap-x-4"
            >
              <div className="h-14 w-full overflow-hidden rounded-lg bg-muted sm:h-16">
                {o.heroImagePath && signedImageUrls.get(o.heroImagePath) ? (
                  <img
                    src={signedImageUrls.get(o.heroImagePath)}
                    loading="lazy"
                    alt={`Zdjęcie główne: ${o.title}`}
                    className={`h-full w-full object-cover${isAdminOfferFinished(o, today) ? " grayscale" : ""}`}
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={`Brak zdjęcia głównego: ${o.title}`}
                    className="flex h-full items-center justify-center text-muted-foreground"
                  >
                    <Compass className="size-5" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-0 wrap-break-word text-base font-semibold">
                    {o.title || "Oferta bez tytułu"}
                  </h2>
                  <Badge
                    variant={
                      o.status === "published" && !isAdminOfferFinished(o, today)
                        ? "default"
                        : "secondary"
                    }
                  >
                    {o.status === "published" && isAdminOfferFinished(o, today)
                      ? "Zakończone"
                      : statusLabels[o.status]}
                  </Badge>
                  <Badge variant="outline">
                    {o.offerKind ? offerKindLabels[o.offerKind] : "Brak rodzaju"}
                  </Badge>
                  <Badge variant="outline">
                    {o.activity ? activityLabels[o.activity] : "Brak aktywności"}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-sm text-muted-foreground">{o.location}</p>
                <p className="mt-1 wrap-anywhere text-xs text-muted-foreground">
                  Zaktualizowano{" "}
                  <time dateTime={o.updatedAt}>
                    {updatedAtFormatter.format(new Date(o.updatedAt))}
                  </time>
                  {" · "}
                  {o.offerKind === "day_camp" ? "/obozy/" : "/wyjazdy/"}
                  {o.slug}
                </p>
              </div>
              <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-1 sm:justify-end">
                {o.status === "published" && o.offerKind === "trip" ? (
                  <Button asChild size="sm" variant="outline" className="rounded-full">
                    <Link to="/wyjazdy/$slug" params={{ slug: o.slug }}>
                      <ExternalLink className="mr-1 size-4" /> Podgląd
                    </Link>
                  </Button>
                ) : null}
                {o.status === "published" && o.offerKind === "day_camp" ? (
                  <Button asChild size="sm" variant="outline" className="rounded-full">
                    <Link to="/obozy/$slug" params={{ slug: o.slug }}>
                      <ExternalLink className="mr-1 size-4" /> Podgląd
                    </Link>
                  </Button>
                ) : null}
                <Button asChild size="sm" className="rounded-full">
                  <Link to="/admin/$slug" params={{ slug: o.slug }}>
                    <Pencil className="mr-1 size-4" /> Edytuj
                  </Link>
                </Button>
                {o.status !== "archived" ? (
                  <DeleteOfferDialog
                    offerTitle={o.title}
                    isArchiving={
                      archiveMutation.isPending && archiveMutation.variables?.id === o.id
                    }
                    onConfirm={() => handleArchive(o.id, o.slug)}
                  />
                ) : null}
              </div>
            </article>
          ))}
          {!isPending && !isError && offers.length > 0 && visibleOffers.length === 0 ? (
            <p role="status" className="py-8 text-center text-sm text-muted-foreground">
              Brak ofert pasujących do filtrów.
            </p>
          ) : null}
          {!isPending && !isError && offers.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              Nie ma jeszcze ofert. Zacznij od nowej.
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
