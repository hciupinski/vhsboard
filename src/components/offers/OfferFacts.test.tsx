import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { tripOffer } from "@/test/offer-fixtures";
import { OfferFacts } from "./OfferFacts";
import { sectionOffer } from "@/lib/offers/__fixtures__/sections";

describe("offer duration", () => {
  it("hides unresolved historical nights", () => {
    render(
      <OfferFacts
        offer={{
          ...tripOffer,
          durationNights: null,
          content: { ...tripOffer.content, accommodation: { enabled: true, description: "" } },
        }}
      />,
    );
    expect(screen.queryByText("Czas")).not.toBeInTheDocument();
  });

  it("hides an unconfirmed day count", () => {
    render(
      <OfferFacts
        offer={{ ...tripOffer, durationDays: 1, durationDaysConfirmed: false, durationNights: 6 }}
      />,
    );
    expect(screen.queryByText("Czas")).not.toBeInTheDocument();
  });

  it("shows days when accommodation is disabled even if nights are present", () => {
    render(<OfferFacts offer={{ ...tripOffer, durationDays: 3, durationNights: 2 }} />);
    expect(screen.getByText("3 dni")).toBeInTheDocument();
    expect(screen.queryByText("2 noce")).not.toBeInTheDocument();
  });

  it("shows each camp term's own nights when accommodation is enabled", () => {
    const camp = sectionOffer("day_camp");
    if (camp.offerKind !== "day_camp") throw new Error("expected camp");
    const term = camp.content.terms[0]!;
    render(
      <OfferFacts
        offer={{
          ...camp,
          content: {
            ...camp.content,
            terms: [
              { ...term, label: "Pierwszy", durationNights: 3 },
              { ...term, label: "Drugi", durationNights: 5 },
            ],
          },
        }}
      />,
    );
    expect(screen.getByText(/Pierwszy.*3 noce/)).toBeInTheDocument();
    expect(screen.getByText(/Drugi.*5 nocy/)).toBeInTheDocument();
  });

  it("shows zero nights", () => {
    render(
      <OfferFacts
        offer={{
          ...tripOffer,
          durationNights: 0,
          content: { ...tripOffer.content, accommodation: { enabled: true, description: "" } },
        }}
      />,
    );
    expect(screen.getByText("0 nocy")).toBeInTheDocument();
  });
});
