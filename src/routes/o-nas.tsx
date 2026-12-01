import { getLocalImage } from "@/lib/images/responsive";
import { ResponsiveImage } from "@/components/public/ResponsiveImage";
import { createFileRoute } from "@tanstack/react-router";

import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PublicJsonLd } from "@/components/seo/PublicJsonLd";
import { SOCIAL_IMAGES } from "@/lib/social-images";
import { createPageMetadata } from "@/lib/seo";
import { aboutUsFaqItems } from "@/lib/faq";
import { FaqSection } from "@/components/public/FaqSection";
import { HeroCarousel } from "@/components/public/HeroCarousel";

const founderImages = (
  [
    { path: "about-us/mario-skate.jpg", label: "Mariusz podczas jazdy na deskorolce" },
    { path: "about-us/mario-skim-2.jpg", label: "Mariusz podczas jazdy na skimboardzie" },
    { path: "about-us/mario-snow.jpg", label: "Mariusz podczas skoku na snowboardzie" },
  ] as const
).map(({ path, label }) => {
  const responsive = getLocalImage(path);
  return { path, label, src: responsive.src, responsive };
});
const cityAndMoreSurf = getLocalImage("about-us/city-and-more-4.jpg");
const cityAndMoreSkate = getLocalImage("about-us/city-and-more-2.JPG");
const cityAndMoreSnow = getLocalImage("about-us/city-and-more-3.jpg");
const snowboardGroup = getLocalImage("about-us/about-snowboard-group.jpg");
const mobileProse = "max-lg:text-justify max-lg:hyphens-auto";

export const Route = createFileRoute("/o-nas")({
  head: () =>
    createPageMetadata({
      socialImage: SOCIAL_IMAGES.about,
      path: "/o-nas",
      title: "O nas | VHSBOARD",
      description: "Poznaj VHSBOARD — ludzi i aktywności, które stoją za naszymi wyjazdami.",
    }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <PublicHeader />
      <PublicJsonLd path="/o-nas" label="O nas" />
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:py-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-x-16 lg:gap-y-0">
          <div className="max-w-xl lg:col-start-1 lg:row-start-1 lg:self-end">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">O nas</p>
            <h1 className="mt-3 text-5xl leading-[0.92] text-balance sm:text-7xl">
              NIEWAŻNE GDZIE. WAŻNE, ŻE NA DESCE
            </h1>
          </div>
          <figure className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <ResponsiveImage
              sizes="(min-width: 1024px) 50vw, 100vw"
              image={snowboardGroup}
              alt="Grupa uczestników wyjazdu snowboardowego VHSBOARD na stoku"
              className="aspect-[4/3] w-full rounded-3xl object-cover object-right shadow-warm"
            />
          </figure>
          <div className={`max-w-xl lg:col-start-1 lg:row-start-2 lg:self-start ${mobileProse}`}>
            <p className="max-w-prose text-base leading-relaxed text-muted-foreground sm:text-lg lg:mt-6">
              VHS powstał w 2017 roku i jest doskonałym przykładem tego, jak pasja naturalnie
              przemieniła się w pracę. Zajawka do sportów sprawiła, że zaczęliśmy organizować
              wyjazdy i eventy wokół aktywności, które sami uprawiamy. Z czasem dołączyły do nich
              obozy i półkolonie dla dzieci i młodzieży.
            </p>
            <p className="mt-4 max-w-prose leading-relaxed text-muted-foreground sm:text-lg">
              Od zawsze jesteśmy lokalnym biurem podróży i właśnie taki charakter chcemy zachować.
              Nie interesuje nas masówka, dlatego nasze wyjazdy pozostają kameralne. Każdy uczestnik
              jest częścią ekipy, a nie kolejnym numerem na liście.
            </p>
          </div>
        </section>

        <section
          className="border-y border-border bg-secondary/50 py-12 sm:py-14"
          aria-labelledby="about-founder-heading"
        >
          <div className="mx-auto grid max-w-6xl gap-8 px-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-x-16 lg:gap-y-0">
            <div className="max-w-2xl lg:col-start-2 lg:row-start-1 lg:self-end">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                Za sterami VHS
              </p>
              <h2 id="about-founder-heading" className="mt-3 text-4xl leading-[0.92] sm:text-6xl">
                POZNAJ MARIUSZA
              </h2>
            </div>
            <figure
              aria-label="Mariusz na deskorolce, skimboardzie i snowboardzie"
              className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl shadow-warm lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center"
            >
              <HeroCarousel images={founderImages} intervalMs={3_500} />
            </figure>
            <div className={`max-w-2xl lg:col-start-2 lg:row-start-2 lg:self-start ${mobileProse}`}>
              <p className="text-lg leading-relaxed text-foreground lg:mt-6">
                Mariusz Wójt — całe życie na desce, całe życie na zajawie.
              </p>
              <p className="mt-4 max-w-prose leading-relaxed text-muted-foreground">
                Certyfikowany instruktor snowboardu i surfingu, organizator wyjazdów oraz eventów,
                specjalista od wszystkich desek i głównodowodzący VHS-em. Doświadczenie eventowe
                zdobywał w Red Bullu, a dziś wykorzystuje je przy tworzeniu wydarzeń i sportowych
                stref.
              </p>
              <p className="mt-6 border-l-2 border-primary pl-4 text-base font-medium leading-relaxed text-foreground">
                Największą satysfakcję dają nam progres i zajawka uczestników, a przede wszystkim
                to, że po wspólnym wyjeździe chcą jechać z nami kolejny raz.
              </p>
            </div>
          </div>
        </section>

        <section
          className="mx-auto max-w-6xl px-5 py-12 sm:py-14"
          aria-labelledby="about-activities-heading"
        >
          <div className="max-w-2xl lg:max-w-none">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              VHS w ruchu
            </p>
            <h2
              id="about-activities-heading"
              className="mt-3 text-4xl leading-[0.92] text-balance sm:text-6xl"
            >
              OD MIASTA PO GÓRY
            </h2>
            <p
              className={`mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground lg:max-w-none ${mobileProse}`}
            >
              Poznaj atmosferę wyjazdów VHS - od pierwszego zjazdu po wspólny czas poza stokiem.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:grid-rows-2 md:gap-6">
            <figure className="relative order-first aspect-[3/4] overflow-hidden rounded-3xl shadow-warm md:row-span-2 md:aspect-auto">
              <ResponsiveImage
                loading="lazy"
                sizes="(min-width: 768px) 1250px, calc(237vw - 95px)"
                image={cityAndMoreSurf}
                alt="Uczestnicy wyjazdu surfingowego z deskami na plaży"
                className="absolute left-1/2 top-0 h-full w-auto max-w-none -translate-x-1/2"
              />
            </figure>
            <figure className="overflow-hidden rounded-3xl shadow-warm">
              <ResponsiveImage
                loading="lazy"
                sizes="(min-width: 1024px) 50vw, 100vw"
                image={cityAndMoreSkate}
                alt="Dzieci ćwiczące jazdę na deskorolkach z instruktorem podczas miejskiego eventu"
                className="aspect-[16/8] w-full object-cover"
              />
            </figure>
            <figure className="overflow-hidden rounded-3xl shadow-warm">
              <ResponsiveImage
                loading="lazy"
                sizes="(min-width: 1024px) 50vw, 100vw"
                image={cityAndMoreSnow}
                alt="Grupa snowboardzistów z deskami na tle ośnieżonych gór"
                className="aspect-[16/8] w-full object-cover"
              />
            </figure>
          </div>
        </section>
        <FaqSection
          headingId="about-us-faq-heading"
          items={aboutUsFaqItems}
          headerLabel="VHS od kuchni"
          description="Poznaj nas bliżej - sprawdź, czym zajmujemy się przez cały rok i jak organizujemy wyjazdy, obozy oraz eventy."
          descriptionClassName={`lg:max-w-4xl ${mobileProse}`}
        />
      </main>
      <PublicFooter />
    </div>
  );
}
