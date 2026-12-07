import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OfferDetailSections } from "./OfferDetailSections";
import { sectionOffer } from "@/lib/offers/__fixtures__/sections";

afterEach(cleanup);
describe("structured accommodation details", () => {
  it("displays each house with its own photos and a separate surcharge", () => {
    const offer = sectionOffer("trip");
    offer.content.accommodation = {
      enabled: true,
      description: "Zakwaterowanie",
      houses: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          name: "Dom przy plaży",
          description: "Widok na ocean",
          imageIds: ["photo"],
        },
      ],
      surcharges: [
        {
          id: "00000000-0000-4000-8000-000000000002",
          houseId: "00000000-0000-4000-8000-000000000001",
          description: "Pokój jednoosobowy",
          condition: "Na życzenie",
        },
      ],
    };
    offer.accommodationImages = [
      {
        id: "photo",
        path: "photo",
        alt: "Taras domu",
        category: "accommodation",
        position: 0,
        signedUrl: "https://example.test/photo.webp",
      },
    ];
    render(<OfferDetailSections offer={offer} sidebar={null} />);
    expect(screen.getByRole("heading", { name: "Dom przy plaży", level: 3 })).toBeVisible();
    expect(screen.getByRole("img", { name: "Taras domu" })).toBeVisible();
    expect(
      within(screen.getByRole("region", { name: "Dopłaty do zakwaterowania" })).getByText(
        "Na życzenie",
      ),
    ).toBeVisible();
  });
});
