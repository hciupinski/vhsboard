import { Link } from "@tanstack/react-router";

import { getOfferCardStatus } from "@/lib/offers/card-status";
import { formatPriceFrom, formatTripDates } from "@/lib/offers/formatters";
import type { PublicOffer } from "@/lib/offers/types";

const activityLabels: Record<PublicOffer["activity"], string> = {
  surf: "Surf",
  snow: "Snowboard",
  wake: "Wakeboard",
};

export function OfferCard({
  offer,
  alwaysShowAction = false,
  showKind = false,
}: {
  offer: PublicOffer;
  alwaysShowAction?: boolean;
  showKind?: boolean;
}) {
  const { isFinished, isOngoing, showLastPlacesBadge } = getOfferCardStatus(offer);
  const locationAndDate = [offer.location.trim(), formatTripDates(offer.startDate, offer.endDate)]
    .filter(Boolean)
    .join(" | ");
  const content = (
    <article
      className={`relative isolate flex min-h-[26rem] min-w-0 flex-col overflow-hidden rounded-3xl bg-foreground shadow-warm transition-transform duration-160 ease-out motion-reduce:transition-none${isFinished ? "" : " hover-lift"}`}
    >
      <div className="absolute inset-0">
        {offer.heroImageUrl ? (
          <img
            src={offer.heroImageUrl}
            alt=""
            loading="lazy"
            width={1200}
            height={900}
            className={`size-full object-cover transition-transform duration-160 ease-out motion-reduce:transition-none${isFinished ? " grayscale" : " hover-zoom"}`}
          />
        ) : (
          <div aria-hidden="true" className="size-full bg-sunset-gradient opacity-75" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-foreground via-foreground/40 to-transparent"
        />
      </div>
      <div className="relative flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary-foreground shadow-sm">
            {activityLabels[offer.activity]}
          </span>
          {showKind && offer.offerKind === "day_camp" && (
            <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold uppercase tracking-widest text-foreground shadow-sm">
              Obóz
            </span>
          )}
          {showLastPlacesBadge && (
            <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold uppercase tracking-widest text-foreground shadow-sm">
              Ostatnie miejsca
            </span>
          )}
          {isOngoing && (
            <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold uppercase tracking-widest text-foreground shadow-sm">
              W trakcie
            </span>
          )}
          {isFinished && (
            <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold uppercase tracking-widest text-foreground shadow-sm">
              Zakończone
            </span>
          )}
        </div>
        <div className="mt-auto pt-8 text-background">
          {offer.location.trim() && (
            <p className="break-words text-base font-semibold text-background">
              {offer.location.trim()}
            </p>
          )}
          <h3 className="mt-1 font-display text-3xl leading-none sm:text-4xl">{offer.title}</h3>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
            <div>
              <p className="text-sm font-medium text-background/80">Już od</p>
              <p className="font-display text-3xl leading-none text-background">
                {formatPriceFrom(offer.priceFrom, offer.currency)}
              </p>
            </div>
            <p className="min-w-0 break-words text-right text-sm font-medium text-background/80">
              {formatTripDates(offer.startDate, offer.endDate)}
            </p>
          </div>
          {!isFinished && (
            <span
              aria-hidden="true"
              className={`mt-5 flex w-full items-center justify-center rounded-full bg-primary winter:group-hover:bg-interaction px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-[opacity,transform] duration-160 ease-out motion-reduce:transition-none${alwaysShowAction ? "" : " offer-card-action"}`}
            >
              Sprawdź szczegóły
            </span>
          )}
        </div>
      </div>
    </article>
  );

  if (isFinished) return content;

  return (
    <Link
      to={offer.offerKind === "day_camp" ? "/obozy/$slug" : "/wyjazdy/$slug"}
      params={{ slug: offer.slug }}
      aria-label={`Sprawdź szczegóły ${offer.offerKind === "day_camp" ? "obozu" : "wyjazdu"}: ${offer.title}${isOngoing ? ". W trakcie" : showLastPlacesBadge ? ". Ostatnie miejsca" : ""}. ${locationAndDate}`}
      className="group block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {content}
    </Link>
  );
}
