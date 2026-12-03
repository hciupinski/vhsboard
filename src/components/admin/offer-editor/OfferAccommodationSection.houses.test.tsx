import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OfferAccommodationSection } from "./OfferAccommodationSection";
import { sectionOffer } from "@/lib/offers/__fixtures__/sections";

vi.mock("@/lib/images/repository", () => ({
  listOfferImages: vi.fn().mockResolvedValue([
    {
      id: "photo",
      alt: "Taras",
      category: "accommodation",
      position: 0,
      path: "photo",
      signedUrl: null,
    },
  ]),
}));

describe("accommodation editor", () => {
  it("can add another house without discarding existing accommodation", () => {
    const offer = sectionOffer("trip");
    const onChange = vi.fn();
    render(
      <OfferAccommodationSection
        content={offer.content}
        errors={{}}
        disabled={false}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Dodaj obiekt" }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        accommodation: expect.objectContaining({
          houses: expect.arrayContaining([expect.objectContaining({ name: "" })]),
        }),
      }),
    );
  });
  it("prevents assigning one photo to two houses and shows field errors", async () => {
    const offer = sectionOffer("trip");
    offer.content.accommodation = {
      enabled: true,
      description: "",
      houses: [
        { id: "house-1", name: "A", description: "A", imageIds: ["photo"] },
        { id: "house-2", name: "B", description: "B", imageIds: [] },
      ],
      surcharges: [],
    };
    render(
      <OfferAccommodationSection
        offerId="offer"
        content={offer.content}
        errors={{
          "content.accommodation.houses.1.imageIds":
            "Przypisz co najmniej jedno zdjęcie do obiektu.",
        }}
        disabled={false}
        onChange={vi.fn()}
      />,
    );
    const choices = await screen.findAllByRole("checkbox", { name: "Taras" });
    expect(choices[0]).toBeChecked();
    expect(choices[1]).toBeDisabled();
    expect(screen.getByText("Przypisz co najmniej jedno zdjęcie do obiektu.")).toBeVisible();
  });
});
