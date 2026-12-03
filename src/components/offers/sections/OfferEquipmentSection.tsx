import { ArrowUpRight } from "lucide-react";
import { ResponsiveImage } from "@/components/public/ResponsiveImage";
import { Button } from "@/components/ui/button";
import { getLocalImage } from "@/lib/images/responsive";

const rentalImage = getLocalImage("rental/snowboards.jpg");

export function OfferEquipmentSection() {
  return (
    <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:items-center">
      <div className="space-y-4 text-start text-lg leading-relaxed text-muted-foreground">
        <p>
          Dobrze dobrany sprzęt to podstawa dobrej jazdy! W naszej wypożyczalni znajdziesz wyłącznie{" "}
          <strong>
            katalogowe modele desek snowboardowych i wiązań renomowanych marek Salomon Snowboards
            oraz HEAD
          </strong>{" "}
          – damskie, męskie i juniorskie.
        </p>
        <p>Każdy snowboard jest systematycznie serwisowany - ostrzony oraz smarowany!</p>
        <p>
          Oferujemy sprzęt na różne poziomy zaawansowania i style jazdy – od pierwszych skrętów po
          freestyle i freeride. Sprawdź dostępne modele, długości desek i ceny wynajmu. Pomożemy
          wybrać deskę dopasowaną do Ciebie.
        </p>
        <Button asChild size="lg" className="rounded-full">
          <a href="/wypozyczalnia/" target="_blank" rel="noopener noreferrer">
            Zobacz ofertę i cennik <ArrowUpRight aria-hidden="true" />{" "}
            <span className="sr-only">(otwiera się w nowej karcie)</span>
          </a>
        </Button>
      </div>
      <div>
        <ResponsiveImage
          sizes="(min-width: 1024px) 50vw, 100vw"
          image={rentalImage}
          alt="Snowboardzista w śniegu i modele desek snowboardowych Salomon"
          loading="lazy"
          className="h-auto w-full rounded-3xl shadow-warm"
        />
      </div>
    </div>
  );
}
