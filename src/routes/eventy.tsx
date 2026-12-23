import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { EventTypeGallery } from "@/components/events/EventTypeGallery";
import { SkimboardTracks } from "@/components/events/SkimboardTracks";
import { FaqSection } from "@/components/public/FaqSection";
import { PageHero } from "@/components/public/PageHero";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { ResponsiveImage } from "@/components/public/ResponsiveImage";
import { PublicJsonLd } from "@/components/seo/PublicJsonLd";
import { Button } from "@/components/ui/button";
import { eventsFaqItems } from "@/lib/faq";
import { getLocalImage } from "@/lib/images/responsive";
import { createPageMetadata } from "@/lib/seo";
import { SOCIAL_IMAGES } from "@/lib/social-images";

export const Route = createFileRoute("/eventy")({
  head: () =>
    createPageMetadata({
      socialImage: SOCIAL_IMAGES.events,
      path: "/eventy",
      title: "Eventy z torem skimboardowym i strefą skate | VHSBOARD",
      description:
        "Mobilny tor skimboardowy i warsztaty skate na dni miast, festiwale i pikniki firmowe. Dobierzemy sprzęt i obsługę instruktorską do Twojego wydarzenia.",
    }),
  component: EventsPage,
});

const attractions = [
  {
    name: "Tor skimboardowy",
    image: getLocalImage("skim-tor.jpg"),
    alt: "Mobilny tor skimboardowy z dmuchanymi bandami i leżakami obok",
    description: "Płytka woda, deska i pierwszy ślizg. Rozmiar toru dopasujemy do miejsca.",
  },
  {
    name: "Strefa skate",
    image: getLocalImage("about-us/city-and-more-2.JPG"),
    alt: "Warsztaty deskorolkowe na ulicy w Łodzi. Dzieci w kaskach ćwiczą równowagę z instruktorem VHS.",
    description:
      "Deskorolki, rolki i warsztaty z instruktorami VHS. Zaczynamy od złapania równowagi.",
  },
];

function EventContactButton({ label }: { label: string }) {
  return (
    <Button
      asChild
      size="lg"
      className="mt-5 rounded-full shadow-warm focus-visible:ring-background lg:mt-8"
    >
      <Link to="/kontakt">
        {label} <ArrowUpRight aria-hidden="true" />
      </Link>
    </Button>
  );
}

function EventsPage() {
  return (
    <>
      <PublicHeader />
      <PublicJsonLd path="/eventy" label="Eventy" />
      <main>
        <PageHero
          className="bg-foreground"
          photo={{
            image: getLocalImage("events/skimboard.jpg"),
            sizes: "(max-width: 1023px) 1600px, 100vw",
            alt: "Skimboardzista w ślizgu na wodnym torze wśród kibiców w centrum miasta",
            fetchPriority: "high",
            className:
              "object-[89%_center] lg:object-[center_45%] lg:max-w-[86rem] lg:ml-auto min-[86rem]:mask-l-from-65%",
          }}
          eyebrow="Skimboard · Skate"
          title={
            <>
              Eventy, które <br />
              ruszają ludzi.
            </>
          }
          description="Mobilny tor skimboardowy i strefa skate na Twoją imprezę."
          action={<EventContactButton label="Zapytaj o event" />}
        />

        <section
          className="mx-auto max-w-6xl px-5 py-12 md:py-16"
          aria-labelledby="attractions-heading"
        >
          <p className="text-sm font-bold tracking-widest text-primary uppercase">Atrakcje</p>
          <h2
            id="attractions-heading"
            className="mt-2 text-5xl leading-[0.95] text-balance sm:text-6xl lg:text-7xl"
          >
            Na wodzie i na kółkach
          </h2>
          <div className="mt-7 grid gap-8 md:mt-10 md:grid-cols-2 md:gap-6">
            {attractions.map(({ name, image, alt, description }) => (
              <article key={name}>
                <ResponsiveImage
                  image={image}
                  sizes="(min-width: 1152px) 544px, (min-width: 768px) 50vw, 100vw"
                  alt={alt}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-2xl object-cover"
                />
                <h3 className="mt-5 text-4xl leading-none lg:text-5xl">{name}</h3>
                <p className="mt-2 max-w-md text-lg leading-snug lg:text-xl">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <EventTypeGallery />
        <SkimboardTracks />

        <FaqSection
          headingId="events-faq-heading"
          items={eventsFaqItems}
          descriptionClassName="lg:max-w-none text-start"
          description="Sprawdź, jak przygotować miejsce na tor skimboardowy, co przywiezie ekipa VHS i jakie atrakcje możesz dodać do strefy."
        />

        <section className="relative isolate overflow-hidden bg-foreground text-background">
          <ResponsiveImage
            image={getLocalImage("events/skate.jpg")}
            sizes="(max-width: 767px) 960px, 100vw"
            loading="lazy"
            alt="Instruktor przybija piątkę uczestniczce warsztatów skate"
            className="absolute inset-0 -z-20 size-full object-cover object-[62%_center] md:object-[60%_20%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-linear-to-t from-foreground/90 via-foreground/60 to-transparent to-65% md:bg-linear-to-r md:via-foreground/50 md:via-25% md:to-55%"
          />
          <div className="mx-auto flex min-h-[28rem] max-w-6xl flex-col items-start justify-end px-5 py-10 md:min-h-[clamp(22rem,43vw,44rem)] md:justify-center md:py-14">
            <h2 className="text-5xl leading-[0.95] text-background text-shadow-md text-shadow-foreground/50 sm:text-7xl md:max-w-[3.4em]">
              Zróbmy razem event.
            </h2>
            <EventContactButton label="Zapytaj o ofertę" />
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
