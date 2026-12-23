import { Check } from "lucide-react";

import { ResponsiveImage } from "@/components/public/ResponsiveImage";
import { getLocalImage } from "@/lib/images/responsive";

const requirements = [
  ["Podłoże", "możliwie równe i wypoziomowane"],
  ["Media", "dostęp do wody i prądu"],
  ["Lokalizacja", "plener lub odpowiednio przygotowana przestrzeń wewnętrzna"],
] as const;

const tracks = [
  { length: 15, alt: "Wizualizacja toru przy leżakach na placu handlowym" },
  { length: 20, alt: "Wizualizacja toru na piaszczystej plaży obok namiotu" },
  { length: 22, alt: "Wizualizacja toru z zielonymi bandami przed centrum handlowym" },
  { length: 30, alt: "Wizualizacja toru na boisku sportowym obok strefy z deskami" },
] as const;

export function SkimboardTracks() {
  return (
    <section aria-labelledby="skimboard-tracks-heading" className="bg-background">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:py-14">
        <div className="grid gap-6 text-muted-foreground md:grid-cols-2 md:gap-10 lg:gap-14">
          <div>
            <h2
              id="skimboard-tracks-heading"
              className="text-4xl leading-[1.05] text-foreground sm:text-5xl"
            >
              Tor dopasowany do Twojego eventu
            </h2>
            <p className="mt-5 text-lg leading-relaxed">
              Dobieramy rozmiar i zakres obsługi do dostępnej powierzchni, rodzaju wydarzenia oraz
              planowanego czasu trwania. Nasze tory mają miękkie, antypoślizgowe podłoże i dmuchane
              bandy, które pomagają zwiększyć komfort korzystania z atrakcji.
            </p>
          </div>
          <div>
            <ul className="space-y-3 text-base leading-relaxed lg:text-lg">
              {requirements.map(([label, detail]) => (
                <li key={label} className="flex items-start gap-3">
                  <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent" />
                  <span>
                    <strong className="font-semibold text-foreground">{label}:</strong> {detail}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-base leading-relaxed">
              Przed realizacją uzgadniamy dokładną przestrzeń, dostęp do mediów i warunki montażu.
            </p>
          </div>
        </div>
        <ul
          aria-label="Dostępne długości torów"
          className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4"
        >
          {tracks.map(({ length, alt }) => (
            <li key={length}>
              <figure className="relative aspect-[6/5] overflow-hidden rounded-2xl lg:rounded-3xl">
                <ResponsiveImage
                  image={getLocalImage(`events/tor-${length}m.jpg`)}
                  sizes="(min-width: 1152px) 263px, (min-width: 768px) 25vw, 50vw"
                  alt={alt}
                  loading="lazy"
                  className="size-full object-cover"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-foreground/95 to-transparent px-4 pt-10 pb-4 font-display text-3xl leading-none text-background sm:text-4xl lg:px-6 lg:pt-14 lg:pb-5">
                  {length}&nbsp;m
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
