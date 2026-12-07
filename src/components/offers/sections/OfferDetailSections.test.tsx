import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OfferDetailSections } from "./OfferDetailSections";
import { sectionOffer } from "@/lib/offers/__fixtures__/sections";
import { getOfferSections } from "@/lib/offers/sections";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("complete shared offer details", () => {
  it("uses the single term URL for the floating registration action", () => {
    let notify!: IntersectionObserverCallback;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          notify = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const offer = sectionOffer("day_camp");
    if (offer.offerKind !== "day_camp") throw new Error("Expected camp");
    offer.content.terms[0]!.bookingUrl = "https://example.test/term";
    offer.content.terms[0]!.startDate = "2099-01-01";
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    act(() =>
      notify(
        [
          {
            isIntersecting: false,
            boundingClientRect: { bottom: -1 },
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      ),
    );
    expect(screen.getByRole("link", { name: "Zapisz się" })).toHaveAttribute(
      "href",
      "https://example.test/term",
    );
  });
  it("keeps the floating action on the term list when one of multiple terms is future", () => {
    let notify!: IntersectionObserverCallback;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          notify = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const offer = sectionOffer("day_camp");
    if (offer.offerKind !== "day_camp") throw new Error("Expected camp");
    const term = offer.content.terms[0]!;
    offer.content.terms = [
      { ...term, startDate: "2000-01-01" },
      { ...term, label: "Drugi turnus", startDate: "2099-01-01" },
    ];
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    act(() =>
      notify(
        [
          {
            isIntersecting: false,
            boundingClientRect: { bottom: -1 },
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      ),
    );
    expect(screen.getByRole("link", { name: "Przejdź do zapisów" })).toHaveAttribute(
      "href",
      "#turnusy",
    );
    expect(screen.getByRole("heading", { name: "Turnusy i ceny" })).toBeVisible();
  });
  it.each(["trip", "day_camp"] as const)(
    "aligns %s descriptions to the start on mobile",
    (kind) => {
      const offer = sectionOffer(kind);
      offer.content.priceNote = "Dopłaty rozliczamy na miejscu.";
      render(<OfferDetailSections offer={offer} sidebar={null} />);

      const programme =
        "schedule" in offer.content ? offer.content.schedule : offer.content.dayProgram;
      expect(screen.getByText(offer.content.paragraphs[0]!)).toHaveClass("text-start");
      expect(screen.getByText(programme[0]!.text)).toHaveClass("text-start");
      expect(screen.getByText(offer.content.priceNote)).toHaveClass("text-start");
      expect(screen.getByRole("heading", { name: "W cenie" })).not.toHaveClass("text-justify");
    },
  );
  it.each(["trip", "day_camp"] as const)(
    "shows selected %s photos after the story without removing the gallery",
    (kind) => {
      const offer = sectionOffer(kind);
      const photo = {
        id: "photo",
        path: "photo",
        alt: "Deska na śniegu",
        position: 0,
        category: "gallery" as const,
        signedUrl: "https://example.test/photo.webp",
      };
      offer.storyImages = [photo];
      offer.images = [photo];
      const { container } = render(<OfferDetailSections offer={offer} sidebar={null} />);
      const images = screen.getAllByRole("img", { name: photo.alt });
      expect(images).toHaveLength(2);
      expect(
        screen.getByText("Wspólny wyjazd na deskę w górach.").compareDocumentPosition(images[0]!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(container.querySelectorAll('img[src="https://example.test/photo.webp"]')).toHaveLength(
        2,
      );
    },
  );
  it.each(["trip", "day_camp"] as const)(
    "renders %s in the canonical menu and H2 order",
    (kind) => {
      const offer = sectionOffer(kind);
      render(
        <OfferDetailSections offer={offer} sidebar={<a href={offer.bookingUrl}>Zapisz się</a>} />,
      );
      expect(screen.getAllByRole("heading", { level: 2 }).map((e) => e.textContent)).toEqual(
        getOfferSections(offer).map((s) => s.label),
      );
      const anchors =
        kind === "trip" ? ["plan-wyjazdu", "w-cenie"] : ["plan-dnia", "dla-rodzica", "w-cenie"];
      anchors.forEach((id) => expect(document.getElementById(id)).not.toBeNull());
      expect(screen.getByText("20 000 EUR")).toBeInTheDocument();
      expect(screen.getByText("Szczegóły rozszerzenia widoczne bez hover.")).toBeVisible();
      expect(
        screen
          .getAllByRole("link", { name: "Zapisz się" })
          .every((e) => e.getAttribute("href") === offer.bookingUrl),
      ).toBe(true);
    },
  );
  it.each(["trip", "day_camp"] as const)(
    "marks each %s schedule entry with a decorative timeline dot",
    (kind) => {
      const offer = sectionOffer(kind);
      render(<OfferDetailSections offer={offer} sidebar={null} />);
      const schedule = document.getElementById(kind === "trip" ? "plan-wyjazdu" : "plan-dnia");
      const entries = schedule?.querySelectorAll("ol > li");
      expect(entries?.length).toBeGreaterThan(0);
      entries?.forEach((entry) =>
        expect(entry.querySelector('[aria-hidden="true"]')).toBeInTheDocument(),
      );
    },
  );
  it.each(["trip", "day_camp"] as const)("shows equipment only when enabled for %s", (kind) => {
    const offer = sectionOffer(kind);
    offer.content.included = [];
    offer.content.excluded = [];
    offer.content.priceNote = "";
    if (offer.offerKind === "day_camp") offer.content.terms = [];
    const { rerender } = render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.queryByRole("region", { name: "Sprzęt" })).not.toBeInTheDocument();
    offer.content.showRentalLink = true;
    rerender(<OfferDetailSections offer={offer} sidebar={null} />);
    const section = screen.getByRole("region", { name: "Sprzęt" });
    const link = screen.getByRole("link", { name: /Zobacz ofertę i cennik/ });
    expect(section).toContainElement(link);
    expect(link).toHaveAttribute("href", "/wypozyczalnia/");
    expect(link).toHaveAccessibleName(/otwiera się w nowej karcie/);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.queryByRole("region", { name: "Cena" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Szkolenia" }).compareDocumentPosition(section) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    offer.content.training!.enabled = false;
    rerender(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.queryByRole("region", { name: "Szkolenia" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Sprzęt" })).toBeVisible();
    offer.content.showRentalLink = false;
    rerender(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.queryByRole("region", { name: "Sprzęt" })).not.toBeInTheDocument();
  });
  it("renders a training gallery without cards and hides it with the section disabled", () => {
    const offer = sectionOffer();
    offer.content.training!.items = [];
    Object.assign(offer, {
      trainingImages: [
        {
          id: "training-photo",
          path: "training-photo",
          alt: "Instruktorka na stoku",
          position: 0,
          category: "training_gallery",
          signedUrl: "https://example.test/training.webp",
        },
      ],
    });
    const { rerender } = render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.getByRole("region", { name: "Szkolenia" })).toContainElement(
      screen.getByRole("img", { name: "Instruktorka na stoku" }),
    );
    expect(screen.getAllByRole("img", { name: "Instruktorka na stoku" })).toHaveLength(1);
    offer.content.training!.enabled = false;
    rerender(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.queryByRole("img", { name: "Instruktorka na stoku" })).not.toBeInTheDocument();
  });
  it("shows one public note under the price lists", () => {
    const offer = sectionOffer();
    Object.assign(offer.content, { priceNote: "Dopłaty rozliczamy na miejscu." });
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.getByText("Dopłaty rozliczamy na miejscu.")).toHaveClass("text-base");
    expect(screen.getByRole("region", { name: "Cena" })).toContainElement(
      screen.getByText("Dopłaty rozliczamy na miejscu."),
    );
  });
  it("shows both transport modes for one shared journey", () => {
    const offer = sectionOffer();
    Reflect.deleteProperty(offer.content.transport!, "type");
    Object.assign(offer.content.transport!, { types: ["own", "vhs_bus"] });
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    const section = screen.getByRole("region", { name: "Transport" });
    expect(section).toHaveTextContent("Dojazd własny");
    expect(section).toHaveTextContent("Bus VHS");
    expect(section).toHaveTextContent("Wyjazd");
    expect(section).toHaveTextContent("Powrót");
  });
  it("displays separate transport cards and shared copy only once", () => {
    const offer = sectionOffer();
    Reflect.deleteProperty(offer.content.transport!, "type");
    Object.assign(offer.content.transport!, {
      types: ["own", "vhs_bus"],
      description: "Informacje wspólne",
      modeDescriptions: { own: "Indywidualny dojazd", vhs_bus: "Wspólny przejazd" },
    });
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.getAllByText("Informacje wspólne")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "Dojazd własny" }).closest("article"),
    ).toHaveTextContent("Indywidualny dojazd");
    expect(screen.getByRole("heading", { name: "Bus VHS" }).closest("article")).toHaveTextContent(
      "Wspólny przejazd",
    );
  });
  it("keeps legacy parent transport until the new section is enabled", () => {
    const offer = sectionOffer("day_camp");
    if (offer.offerKind !== "day_camp") throw new Error("expected camp");
    offer.content.parentInfo.transport = "Stary opis transportu dla rodzica";
    offer.content.transport!.enabled = false;
    const { rerender } = render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.getByText("Stary opis transportu dla rodzica")).toBeVisible();
    offer.content.transport!.enabled = true;
    rerender(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.queryByText("Stary opis transportu dla rodzica")).not.toBeInTheDocument();
  });
  it("keeps the legacy camp venue description in the resort section", () => {
    const offer = sectionOffer("day_camp");
    if (offer.offerKind !== "day_camp") throw new Error("expected camp");
    delete offer.content.resort;
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    const resort = screen.getByRole("region", { name: "Resort" });
    expect(resort).toHaveTextContent(offer.content.venueDescription);
    expect(screen.getByRole("region", { name: "Dla rodzica" })).toHaveTextContent(
      "Wiek uczestników",
    );
    expect(screen.getByRole("region", { name: "O obozie" })).not.toHaveTextContent(
      offer.content.venueDescription,
    );
  });
  it("renders a long mirrored venue description once", () => {
    const offer = sectionOffer("day_camp");
    if (offer.offerKind !== "day_camp" || !offer.content.resort)
      throw new Error("expected camp resort");
    const description = "x".repeat(501);
    offer.content.resort.description = description;
    offer.content.venueDescription = description;
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.getAllByText(description)).toHaveLength(1);
  });
  it("preserves distinct legacy venue text when a resort is also configured", () => {
    const offer = sectionOffer("day_camp");
    if (offer.offerKind !== "day_camp") throw new Error("expected camp");
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    const resort = screen.getByRole("region", { name: "Resort" });
    expect(resort).toHaveTextContent(offer.content.venueDescription);
    expect(resort).toHaveTextContent(offer.content.resort!.description);
  });
  it("keeps optional sections hidden for every switch combination", () => {
    const keys = ["accommodation", "resort", "training", "transport", "insurance"] as const;
    for (let mask = 0; mask < 32; mask++) {
      const offer = sectionOffer();
      keys.forEach((key, i) => {
        offer.content[key]!.enabled = !!(mask & (1 << i));
      });
      const sections = getOfferSections(offer);
      keys.forEach((key, i) =>
        expect(sections.some((s) => s.editorTab === key)).toBe(!!(mask & (1 << i))),
      );
    }
  });
});

describe("structured price information", () => {
  it.each(["trip", "day_camp"] as const)("shows the price and separates costs for %s", (kind) => {
    const offer = sectionOffer(kind);
    offer.content.mandatoryCosts = [
      { name: "Opłata lokalna", description: "Na miejscu", amount: 25, currency: "EUR" },
    ];
    offer.content.optionalCosts = [
      { name: "Rabat młodzieżowy", description: "Do 16 lat", amount: -100, currency: "PLN" },
    ];
    offer.content.refundableDeposits = [
      { name: "Kaucja", description: "Zwracana", amount: 200, currency: "PLN" },
    ];
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    const section = screen.getByRole("region", { name: "Cena" });
    expect(section).not.toHaveTextContent("Cena od osoby");
    expect(screen.getByText("Opłata lokalna")).toBeVisible();
    expect(screen.getByText("Kaucja")).toBeVisible();
    expect(screen.getByText("Opcje dodatkowe", { selector: "summary" })).toBeInTheDocument();
    expect(section).toHaveTextContent("Rabat młodzieżowy");
    expect(screen.getByRole("heading", { name: "Poza ceną" })).toBeVisible();
    expect(screen.queryByText("Wydatki osobiste")).not.toBeInTheDocument();
    expect(screen.getByText("Opłata lokalna").closest("li")).toHaveClass("grid");
  });
  it("does not show the legacy excluded list", () => {
    const offer = sectionOffer();
    offer.content.included = [];
    offer.content.excluded = ["Przelot"];
    offer.content.mandatoryCosts = [];
    offer.content.optionalCosts = [];
    offer.content.refundableDeposits = [];
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.queryByText("Przelot")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "W cenie" })).not.toBeInTheDocument();
    expect(screen.queryByText("Obowiązkowe dopłaty")).not.toBeInTheDocument();
    expect(screen.queryByText("Opcje dodatkowe")).not.toBeInTheDocument();
  });
});
