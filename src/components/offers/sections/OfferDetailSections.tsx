import { OfferEquipmentSection } from "./OfferEquipmentSection";
import { BookingButton } from "@/components/offers/BookingButton";
import { getTodayInWarsaw } from "@/lib/offers/home-offers";
import { hasFutureBooking } from "@/lib/offers/offer-timing";
import { useRef, type ReactNode } from "react";
import { Bus, Car, Check, Plane, TrainFront, X, Route } from "lucide-react";
import { OfferGallery } from "@/components/offers/OfferGallery";
import { OfferHighlights } from "./OfferHighlights";
import { OfferStoryImages } from "./OfferStoryImages";
import { FloatingBookingCta } from "../FloatingBookingCta";
import { getOfferSections, type OfferSection } from "@/lib/offers/sections";
import type { PublicOffer } from "@/lib/offers/types";
import {
  getTransportTypes,
  hasOrganizedTransport,
  sectionIsEnabled,
  transportLabels,
  type TransportType,
  type ExtraPrice,
} from "@/lib/offers/content-v2";
import { formatTripDates } from "@/lib/offers/formatters";

const descriptionClassName = "whitespace-pre-line break-words text-start text-muted-foreground";
const transportIcons: Record<TransportType, typeof Car> = {
  own: Car,
  vhs_bus: Bus,
  coach: Bus,
  plane: Plane,
  train: TrainFront,
  other: Route,
};

function Price({ value }: { value: ExtraPrice }) {
  return (
    <p className="mt-3 font-semibold text-primary">
      {value.kind === "included"
        ? "W cenie wyjazdu"
        : `${value.from ? "od " : ""}${new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(value.amount)}${value.unit ? ` / ${value.unit}` : ""}`}
    </p>
  );
}
function PriceItems({ items }: { items: NonNullable<PublicOffer["content"]["mandatoryCosts"]> }) {
  return (
    <ul className="mt-2 divide-y text-sm">
      {items.map((item, index) => (
        <li key={index} className="flex flex-wrap justify-between gap-2 py-2">
          <div>
            <p className="font-semibold">{item.name}</p>
            {item.description && (
              <p className="whitespace-pre-line text-muted-foreground">{item.description}</p>
            )}
          </div>
          <p className="font-semibold text-primary">
            {new Intl.NumberFormat("pl-PL", { style: "currency", currency: item.currency }).format(
              item.amount,
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
function Copy({ children }: { children: string }) {
  return <p className={`mt-4 ${descriptionClassName}`}>{children}</p>;
}
function Block({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} tabIndex={-1} aria-label={title} className="min-w-0 break-words">
      <h2 className="text-3xl sm:text-4xl">{title}</h2>
      {children}
    </section>
  );
}
export function OfferDetailSections({
  offer,
  sidebar,
}: {
  offer: PublicOffer;
  sidebar: ReactNode;
}) {
  const { content } = offer;
  const sections = getOfferSections(offer);
  const camp = offer.offerKind === "day_camp" ? offer.content : null;
  const bookingCardRef = useRef<HTMLElement>(null);
  const singleTerm = camp?.terms.length === 1 ? camp.terms[0] : undefined;
  const render = (section: OfferSection) => {
    const { id, label, editorTab } = section;
    if (editorTab === "photos")
      return <OfferGallery key={id} id={id} title={label} images={offer.images} />;
    let body: ReactNode = null;
    if (editorTab === "story")
      body = (
        <>
          {content.paragraphs.map((paragraph, i) => (
            <Copy key={i}>{paragraph}</Copy>
          ))}
        </>
      );
    if (editorTab === "parent" && camp)
      body = (
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {Object.entries({
            "Wiek uczestników": camp.parentInfo.ageRange,
            Opieka: camp.parentInfo.supervision,
            Bezpieczeństwo: camp.parentInfo.safety,
            Wyżywienie: camp.parentInfo.meals,
            ...(!sectionIsEnabled(content.transport)
              ? { Transport: camp.parentInfo.transport }
              : {}),
          })
            .filter(([, value]) => value)
            .map(([title, value]) => (
              <div key={title} className="rounded-2xl border bg-card p-4">
                <dt className="font-medium">{title}</dt>
                <dd className={`mt-2 text-sm ${descriptionClassName}`}>{value}</dd>
              </div>
            ))}
        </dl>
      );
    if (editorTab === "highlights") {
      const schedule =
        "schedule" in content
          ? content.schedule.map((item) => ({ title: item.day, text: item.text }))
          : content.dayProgram.map((item) => ({ title: item.time, text: item.text }));
      body = (
        <>
          <OfferHighlights highlights={content.highlights} icons={content.highlightIcons} />
          {schedule.length ? (
            <section id={camp ? "plan-dnia" : "plan-wyjazdu"} tabIndex={-1} className="mt-8">
              <h3 className="text-2xl">{camp ? "Plan dnia" : "Plan wyjazdu"}</h3>
              <ol className="mt-4 space-y-4 border-l border-border pl-5">
                {schedule.map((item, i) => (
                  <li key={i} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[27px] top-1.5 size-3 rounded-full bg-sunset-gradient"
                    />
                    <p className="font-display text-xl">{item.title}</p>
                    <p className={`text-sm ${descriptionClassName}`}>{item.text}</p>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </>
      );
    }
    if (editorTab === "inout")
      body = (
        <>
          <div className="mt-5 grid items-stretch gap-4 sm:grid-cols-2">
            {content.included.length ? (
              <div className="min-w-0 rounded-2xl border border-accent/25 border-t-4 border-t-accent bg-accent/10 p-5 sm:p-6">
                <p className="text-xs font-semibold tracking-widest text-accent uppercase">
                  Twój pakiet
                </p>
                <h3 className="mt-2 text-2xl">W cenie</h3>
                <ul className="mt-5 space-y-3">
                  {content.included.map((item, i) => (
                    <li key={i} className="flex gap-3 text-base">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
                      >
                        <Check className="size-3" />
                      </span>
                      <span className="whitespace-pre-line break-words">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {content.mandatoryCosts?.length || content.refundableDeposits?.length ? (
              <div className="min-w-0 rounded-2xl border border-border border-t-4 border-t-primary bg-card p-5 sm:p-6">
                <p className="text-xs font-semibold tracking-widest text-primary uppercase">
                  Uwzględnij w budżecie
                </p>
                {content.mandatoryCosts?.length ? (
                  <section>
                    <h3 className="mt-2 text-2xl">Obowiązkowe dopłaty</h3>
                    <PriceItems items={content.mandatoryCosts} />
                  </section>
                ) : null}
                {content.refundableDeposits?.length ? (
                  <section className={content.mandatoryCosts?.length ? "mt-6" : ""}>
                    <h3 className="mt-2 text-2xl">Kaucje zwrotne</h3>
                    <PriceItems items={content.refundableDeposits} />
                  </section>
                ) : null}
              </div>
            ) : null}
          </div>
          {content.optionalCosts?.length ? (
            <section className="mt-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <details className="sm:hidden">
                <summary className="cursor-pointer font-display text-2xl">Opcje dodatkowe</summary>
                <PriceItems items={content.optionalCosts} />
              </details>
              <div className="hidden sm:block">
                <h3 className="text-2xl">Opcje dodatkowe</h3>
                <PriceItems items={content.optionalCosts} />
              </div>
            </section>
          ) : null}
          {content.excluded.length ? (
            <section className="mt-4 rounded-2xl border border-border bg-secondary p-5 sm:p-6">
              <h3 className="text-2xl">Poza ceną</h3>
              <ul className="mt-4 space-y-3">
                {content.excluded.map((item, i) => (
                  <li key={i} className="flex gap-3 text-base text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-muted-foreground/60"
                    >
                      <X className="size-3" />
                    </span>
                    <span className="whitespace-pre-line break-words">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {content.priceNote ? (
            <p className={`mt-4 text-base ${descriptionClassName}`}>{content.priceNote}</p>
          ) : null}
          {singleTerm ? (
            <div className="mt-6 space-y-3">
              {singleTerm.priceOptions.map((option, index) => (
                <div key={index}>
                  <p>{option.label}</p>
                  <p className="font-display text-2xl text-primary">
                    {new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(
                      option.price,
                    )}
                  </p>
                </div>
              ))}
            </div>
          ) : camp && camp.terms.length > 1 ? (
            <section id="turnusy" tabIndex={-1} className="mt-8">
              <h3 className="text-2xl">Turnusy i ceny</h3>
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {camp.terms.map((term, i) => (
                  <article
                    key={term.id ?? i}
                    className="min-w-0 rounded-3xl border bg-card p-6 shadow-warm"
                  >
                    <h4 className="text-2xl">{term.label}</h4>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {formatTripDates(term.startDate, term.endDate)}
                    </p>
                    {term.priceOptions.map((option, n) => (
                      <div key={n} className="mt-4 border-t pt-4">
                        <p>{option.label}</p>
                        <p className="font-display text-2xl text-primary">
                          {new Intl.NumberFormat("pl-PL", {
                            style: "currency",
                            currency: "PLN",
                          }).format(option.price)}
                        </p>
                      </div>
                    ))}
                    <BookingButton
                      href={term.bookingUrl}
                      disabled={term.startDate <= getTodayInWarsaw()}
                      size="default"
                      className="mt-5 w-full rounded-full"
                    >
                      Zapisz się
                    </BookingButton>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </>
      );
    if (editorTab === "accommodation" && content.accommodation)
      body = (
        <>
          <Copy>{content.accommodation.description}</Copy>
          {content.accommodation.houses?.length ? (
            <>
              {content.accommodation.houses.map((house) => (
                <article key={house.id} className="mt-8">
                  <h3 className="text-2xl">{house.name}</h3>
                  <Copy>{house.description}</Copy>
                  <OfferGallery
                    images={house.imageIds.flatMap((id) =>
                      offer.accommodationImages.filter((image) => image.id === id),
                    )}
                    swipeOnMobile
                  />
                </article>
              ))}
              {content.accommodation.surcharges?.length ? (
                <section
                  aria-label="Dopłaty do zakwaterowania"
                  className="mt-8 rounded-2xl border bg-card p-6"
                >
                  <h3 className="text-2xl">Dopłaty do zakwaterowania</h3>
                  {content.accommodation.surcharges.map((item) => (
                    <div key={item.id} className="mt-4 border-t pt-4">
                      <h4 className="font-semibold">
                        {
                          content.accommodation!.houses!.find((house) => house.id === item.houseId)
                            ?.name
                        }
                      </h4>
                      <Copy>{item.description}</Copy>
                      <Copy>{item.condition}</Copy>
                    </div>
                  ))}
                </section>
              ) : null}
            </>
          ) : (
            <OfferGallery images={offer.accommodationImages} swipeOnMobile />
          )}
        </>
      );
    if (editorTab === "resort" && content.resort)
      body = (
        <>
          <h3 className="mt-4 text-2xl">{content.resort.name}</h3>
          <Copy>{content.resort.description}</Copy>
          {camp &&
          camp.venueDescription &&
          camp.venueDescription !== content.resort.description &&
          camp.venueDescription !== content.resort.description.slice(0, 500) ? (
            <>
              <h3 className="mt-6 text-2xl">Miejsce zajęć</h3>
              <Copy>{camp.venueDescription}</Copy>
            </>
          ) : null}
          {offer.resortImages?.length ? (
            <OfferGallery images={offer.resortImages} swipeOnMobile />
          ) : null}
          {offer.resortMap ? <OfferGallery images={[offer.resortMap]} contain /> : null}
          {content.resort.mapUrl ? (
            <a
              className="mt-4 inline-block underline hover:text-interaction"
              href={content.resort.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Otwórz oficjalną mapę tras
            </a>
          ) : null}
        </>
      );
    if (editorTab === "resort" && camp && !content.resort)
      body = <Copy>{camp.venueDescription}</Copy>;
    if (editorTab === "training" && content.training)
      body = (
        <>
          <Copy>{content.training.description}</Copy>
          {content.training.items.length ? (
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {content.training.items.map((item) => (
                <article
                  key={item.id}
                  className="min-w-0 break-words rounded-2xl border bg-card p-6"
                >
                  <h3 className="text-2xl">{item.title}</h3>
                  <Copy>{item.description}</Copy>
                  {item.level ? (
                    <p className="mt-3 text-sm">
                      <strong>Dla kogo: </strong>
                      {item.level}
                    </p>
                  ) : null}
                  {item.scope ? (
                    <p className="mt-3 text-sm">
                      <strong>Zakres zajęć: </strong>
                      {item.scope}
                    </p>
                  ) : null}
                  <Price value={item.price} />
                </article>
              ))}
            </div>
          ) : null}
          {offer.trainingImages?.length ? (
            <OfferGallery images={offer.trainingImages} swipeOnMobile />
          ) : null}
        </>
      );
    if (editorTab === "equipment") body = <OfferEquipmentSection />;
    if (editorTab === "transport" && content.transport) {
      const transport = content.transport;
      const date = (value: string) =>
        /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
          ? new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", dateStyle: "long" }).format(
              new Date(`${value}T00:00:00Z`),
            )
          : "Do uzupełnienia";
      body = (
        <>
          {transport.description ? <Copy>{transport.description}</Copy> : null}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {getTransportTypes(transport).map((type) => {
              const Icon = transportIcons[type];
              const description = transport.modeDescriptions?.[type];
              return (
                <article
                  key={type}
                  className="min-w-0 rounded-2xl border border-border bg-card p-5"
                >
                  <Icon aria-hidden="true" className="size-6 text-primary" />
                  <h3 className="mt-3 text-2xl">
                    {type === "other"
                      ? transport.customType || transportLabels.other
                      : transportLabels[type]}
                  </h3>
                  {description ? <Copy>{description}</Copy> : null}
                </article>
              );
            })}
          </div>
          {hasOrganizedTransport(transport) ? (
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {transport.journeys.map((journey, i) => (
                <article key={journey.termId ?? i} className="rounded-2xl border bg-card p-6">
                  {camp ? (
                    <h3 className="text-2xl">
                      {camp.terms.find((term) => term.id === journey.termId)?.label ?? "Turnus"}
                    </h3>
                  ) : null}
                  <dl className="mt-3 space-y-4">
                    <div>
                      <dt className="font-semibold">Wyjazd</dt>
                      <dd className="mt-1">
                        {date(journey.departureDate)}
                        {journey.departureTime ? `, ${journey.departureTime}` : ""}
                        <br />
                        {journey.departurePlace}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Powrót</dt>
                      <dd className="mt-1">
                        {date(journey.returnDate)}
                        {journey.returnTime ? `, ${journey.returnTime}` : ""}
                        <br />
                        {journey.returnPlace}
                      </dd>
                    </div>
                  </dl>
                  {journey.note ? <Copy>{journey.note}</Copy> : null}
                </article>
              ))}
            </div>
          ) : null}
        </>
      );
    }
    if (editorTab === "insurance" && content.insurance) {
      const insurance = content.insurance;
      body = (
        <>
          <Copy>{insurance.description}</Copy>
          {insurance.provider ? (
            <p className="mt-3 text-sm">Ubezpieczyciel: {insurance.provider}</p>
          ) : null}
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {insurance.packages.map((item) => (
              <article
                key={item.id}
                className="min-w-0 break-words rounded-2xl border bg-card p-6 shadow-warm"
              >
                <h3 className="text-2xl">{item.title}</h3>
                <Price value={item.price} />
                <Copy>{item.description}</Copy>
                <dl className="mt-5 space-y-3">
                  {item.risks
                    .filter((risk) => risk.label.trim() || risk.value.trim())
                    .map((risk) => (
                      <div key={risk.id}>
                        <dt className="text-sm text-muted-foreground">{risk.label}</dt>
                        <dd className="font-medium">{risk.value}</dd>
                      </div>
                    ))}
                </dl>
              </article>
            ))}
          </div>
          {insurance.extensions.length ? (
            <div className="mt-6 rounded-2xl border bg-card p-6">
              <h3 className="text-2xl">Opcjonalne rozszerzenia</h3>
              <ul className="mt-4 divide-y">
                {insurance.extensions.map((item) => (
                  <li
                    key={item.id}
                    className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
                  >
                    <div>
                      <h4 className="font-semibold">{item.title}</h4>
                      {item.description ? <Copy>{item.description}</Copy> : null}
                    </div>
                    <Price value={item.price} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {insurance.informationUrl ? (
            <a
              className="mt-4 inline-block underline hover:text-interaction"
              href={insurance.informationUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Warunki i informacje o ubezpieczeniu
            </a>
          ) : null}
        </>
      );
    }
    if (editorTab === "story") {
      return (
        <section
          key={id}
          id={id}
          tabIndex={-1}
          aria-label={label}
          className="grid min-w-0 gap-6 break-words lg:col-span-2 lg:grid-cols-2 lg:gap-12"
        >
          <div className="min-w-0">
            <h2 className="text-3xl sm:text-4xl">{label}</h2>
            {body}
          </div>
          <OfferStoryImages images={offer.storyImages ?? []} />
        </section>
      );
    }
    return (
      <Block key={id} id={id} title={label}>
        {body}
      </Block>
    );
  };
  const primary = new Set(["story", "highlights", "inout", "parent"]);
  return (
    <>
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-12 sm:py-14 lg:grid-cols-[1.6fr_1fr]">
        {sections.filter((section) => section.editorTab === "story").map(render)}
        <div className="min-w-0 space-y-12">
          {sections
            .filter((section) => primary.has(section.editorTab) && section.editorTab !== "story")
            .map(render)}
        </div>
        <aside
          ref={bookingCardRef}
          className="lg:sticky lg:top-[calc(var(--trip-header-height,61px)+var(--trip-nav-height,0px)+24px)] lg:self-start"
        >
          {sidebar}
        </aside>
      </div>
      {sections
        .filter((section) => !primary.has(section.editorTab))
        .map((section) =>
          section.editorTab === "photos" ? (
            render(section)
          ) : (
            <div key={section.id} className="border-t border-border py-12 sm:py-14">
              <div className="mx-auto max-w-6xl px-5">{render(section)}</div>
            </div>
          ),
        )}
      <FloatingBookingCta
        cardRef={bookingCardRef}
        href={singleTerm?.bookingUrl ?? (camp?.terms.length ? "#turnusy" : offer.bookingUrl)}
        label={singleTerm ? "Zapisz się" : "Przejdź do zapisów"}
        disabled={!hasFutureBooking(offer, getTodayInWarsaw())}
      />
    </>
  );
}
