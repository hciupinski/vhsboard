import { ArrowUpRight } from "lucide-react";
import { useState } from "react";

import { ResponsiveImage } from "@/components/public/ResponsiveImage";
import { getLocalImage } from "@/lib/images/responsive";
import { cn } from "@/lib/utils";

const eventTypes = [
  {
    id: "city",
    title: "Dni miast i festiwale",
    description:
      "Zamienimy fragment ulicy w strefę skate. Na warsztatach każdy może spróbować pierwszej jazdy.",
    image: getLocalImage("about-us/mario-skate.jpg"),
    alt: "Deskorolkarz wykonuje trik na ulicy wśród miejskich kamienic i kibiców",
    position: "object-[center_44%]",
  },
  {
    id: "picnic",
    title: "Pikniki firmowe i rodzinne",
    description:
      "Na torze każdy może spróbować pierwszego ślizgu. Dla najmłodszych możemy przygotować strefę malucha.",
    image: getLocalImage("about-us/mario-skim-2.jpg"),
    alt: "Ślizg na torze skimboardowym podczas pikniku w plenerze",
    position: "object-center",
  },
  {
    id: "mall",
    title: "Letnie strefy w galeriach",
    description:
      "Tor skimboardowy i leżaki zmienią plac przed galerią w miejsce na letnią przerwę.",
    image: getLocalImage("strefa-letnia.jpg"),
    alt: "Uczestnicy odpoczywają na leżakach przy torze przed galerią handlową",
    position: "object-center",
  },
] as const;

export function EventTypeGallery() {
  const [selected, setSelected] = useState<(typeof eventTypes)[number]["id"]>(eventTypes[0].id);

  return (
    <section className="bg-sand" aria-labelledby="event-types-heading">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:py-14">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Rodzaje wydarzeń
        </p>
        <h2 id="event-types-heading" className="mt-3 text-4xl leading-[0.95] sm:text-5xl">
          Co organizujesz?
        </h2>
        <div className="mt-6 grid items-center gap-6 md:mt-8 md:grid-cols-[0.8fr_1fr] md:gap-10 lg:gap-14">
          <div className="relative aspect-[5/4] overflow-hidden rounded-2xl md:col-start-2 md:row-start-1">
            {eventTypes.map(({ id, image, alt, position }) => (
              <ResponsiveImage
                key={id}
                image={image}
                alt={alt}
                aria-hidden={selected !== id}
                sizes="(min-width: 1152px) 587px, (min-width: 768px) 55vw, 100vw"
                loading="lazy"
                className={cn(
                  "absolute inset-0 size-full object-cover motion-safe:transition-opacity motion-safe:duration-400 aria-hidden:opacity-0",
                  position,
                )}
              />
            ))}
          </div>
          <div className="divide-y divide-foreground/25 border-y border-foreground/25">
            {eventTypes.map(({ id, title, description }) => {
              const active = selected === id;
              return (
                <div key={id}>
                  <button
                    type="button"
                    aria-expanded={active}
                    aria-disabled={active}
                    aria-controls={`event-type-${id}`}
                    onClick={() => setSelected(id)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-3 py-4 text-left text-lg leading-snug font-semibold hover:text-interaction focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-expanded:cursor-default aria-expanded:text-primary md:py-5 lg:text-xl"
                  >
                    {title}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-5 shrink-0 group-aria-expanded:rotate-45 motion-safe:transition-transform motion-safe:duration-300"
                    />
                  </button>
                  <div
                    id={`event-type-${id}`}
                    aria-hidden={!active}
                    className="grid grid-rows-[1fr] motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-300 aria-hidden:grid-rows-[0fr] aria-hidden:opacity-0"
                  >
                    <div className="overflow-hidden">
                      <p className="pb-5 text-base leading-snug md:text-lg">{description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
