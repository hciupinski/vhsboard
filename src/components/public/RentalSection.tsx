import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { ResponsiveImage } from "@/components/public/ResponsiveImage";
import { Button } from "@/components/ui/button";
import { getRentalDocument } from "@/lib/documents/rental-repository";
import { getLocalImage } from "@/lib/images/responsive";

const rentalImage = getLocalImage("rental/snowboards.jpg");

export function RentalSection({ standalone = false }: { standalone?: boolean }) {
  const { data: document } = useQuery({
    queryKey: ["public", "rental-document"],
    queryFn: getRentalDocument,
    enabled: standalone && typeof window !== "undefined",
    retry: false,
    refetchInterval: 30 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
  const rentalFigure = (
    <figure className={standalone ? undefined : "lg:order-first"}>
      <ResponsiveImage
        sizes="(min-width: 1024px) 50vw, 100vw"
        image={rentalImage}
        alt="Snowboardzista w śniegu i modele desek snowboardowych Salomon"
        loading="lazy"
        className="h-auto w-full rounded-3xl shadow-warm"
      />
    </figure>
  );
  return (
    <section
      className="border-t border-border bg-background py-12 sm:py-14"
      aria-labelledby="rental-heading"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16">
        {standalone ? rentalFigure : null}
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            DOBRA DESKA, DOBRA JAZDA
          </p>
          {standalone ? (
            <h1 id="rental-heading" className="mt-3 text-4xl leading-[0.95] sm:text-5xl">
              WYPOŻYCZALNIA SNOWBOARDÓW
            </h1>
          ) : (
            <h2 id="rental-heading" className="mt-3 text-4xl leading-[0.95] sm:text-5xl">
              WYPOŻYCZALNIA SNOWBOARDÓW
            </h2>
          )}
          <p
            className={`mt-6 text-lg leading-relaxed text-muted-foreground ${standalone ? "" : "text-start"}`}
          >
            Dobrze dobrany sprzęt to podstawa dobrej jazdy! W naszej wypożyczalni znajdziesz
            wyłącznie{" "}
            <strong>
              katalogowe modele desek snowboardowych i wiązań renomowanych marek Salomon Snowboards
              oraz HEAD
            </strong>{" "}
            – damskie, męskie i juniorskie.
          </p>
          <p
            className={`mt-4 leading-relaxed text-muted-foreground ${standalone ? "" : "text-lg text-start"}`}
          >
            Każdy snowboard jest systematycznie serwisowany - ostrzony oraz smarowany!
          </p>
          <p
            className={`mt-4 leading-relaxed text-muted-foreground ${standalone ? "" : "text-lg text-start"}`}
          >
            Oferujemy sprzęt na różne poziomy zaawansowania i style jazdy – od pierwszych skrętów po
            freestyle i freeride. Sprawdź dostępne modele, długości desek i ceny wynajmu. Pomożemy
            wybrać deskę dopasowaną do Ciebie.
          </p>
          {standalone ? (
            <p className="mt-6">
              <a
                className="font-semibold text-primary underline underline-offset-4 hover:text-interaction"
                href="/kontakt"
              >
                Skontaktuj się z nami
              </a>
              , aby zapytać o sprzęt.
            </p>
          ) : null}
          {standalone ? (
            document ? (
              <Button asChild size="lg" className="mt-8 rounded-full">
                <a href={document.signedUrl} target="_blank" rel="noopener noreferrer">
                  Zobacz ofertę i cennik <ArrowUpRight aria-hidden="true" />
                </a>
              </Button>
            ) : null
          ) : (
            <Button asChild size="lg" className="mt-8 rounded-full">
              <a href="/wypozyczalnia/" target="_blank" rel="noopener noreferrer">
                Zobacz ofertę i cennik <ArrowUpRight aria-hidden="true" />{" "}
                <span className="sr-only">(otwiera się w nowej karcie)</span>
              </a>
            </Button>
          )}
        </div>
        {!standalone ? rentalFigure : null}
      </div>
    </section>
  );
}
