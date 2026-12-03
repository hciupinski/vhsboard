import { sectionIsEnabled } from "@/lib/offers/content-v2";
import { isValidBookingUrl } from "@/lib/offers/booking-url";
import { BookingButton } from "./BookingButton";
import { getTodayInWarsaw } from "@/lib/offers/home-offers";
import { hasFutureBooking } from "@/lib/offers/offer-timing";
import { formatNights, formatPriceFrom, formatTripDates } from "@/lib/offers/formatters";
import type { PublicOffer } from "@/lib/offers/types";

export function OfferFacts({
  offer,
  showBookingCta = true,
}: {
  offer: PublicOffer;
  showBookingCta?: boolean;
}) {
  const showNights = sectionIsEnabled(offer.content.accommodation);
  const campNights =
    offer.offerKind === "day_camp" && showNights
      ? offer.content.terms.filter((term) => term.durationNights != null)
      : [];
  const isBookingUrlValid = isValidBookingUrl(offer.bookingUrl);

  return (
    <div>
      <dl className="space-y-2 text-sm">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-border pb-2">
          <dt className="text-muted-foreground">Gdzie</dt>
          <dd className="font-medium">{offer.location}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-border pb-2">
          <dt className="text-muted-foreground">Termin</dt>
          <dd className="font-medium">{formatTripDates(offer.startDate, offer.endDate)}</dd>
        </div>
        {(!showNights && offer.durationDaysConfirmed !== false) ||
        (showNights && offer.offerKind === "trip" && offer.durationNights != null) ||
        campNights.length > 0 ? (
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-border pb-2">
            <dt className="text-muted-foreground">Czas</dt>
            <dd className="font-medium">
              {!showNights
                ? `${offer.durationDays} dni`
                : offer.offerKind === "trip"
                  ? formatNights(offer.durationNights!)
                  : campNights.map((term, index) => (
                      <span className="block" key={term.id ?? index}>
                        {term.label}: {formatNights(term.durationNights!)}
                      </span>
                    ))}
            </dd>
          </div>
        ) : null}
        {offer.audience?.trim() ? (
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-border pb-2">
            <dt className="text-muted-foreground">Dla kogo</dt>
            <dd className="font-medium">{offer.audience}</dd>
          </div>
        ) : null}
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Cena od osoby</dt>
          <dd className="font-display text-xl text-primary">
            {formatPriceFrom(offer.priceFrom, offer.currency)}
          </dd>
        </div>
      </dl>
      {showBookingCta && isBookingUrlValid ? (
        <BookingButton
          href={offer.bookingUrl}
          disabled={!hasFutureBooking(offer, getTodayInWarsaw())}
          className="mt-6 w-full rounded-full"
        >
          Przejdź do zapisów
        </BookingButton>
      ) : null}
    </div>
  );
}
