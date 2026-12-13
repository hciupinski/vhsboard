import { renderWithQueryClient as render } from "@/test/render-with-query-client";
import { cleanup, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OfferAccommodationSection } from "./OfferAccommodationSection";
import { listOfferImages } from "@/lib/images/repository";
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

afterEach(cleanup);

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
  it("shows a newly uploaded photo when the accommodation media update arrives", async () => {
    const offer = sectionOffer("trip");
    offer.content.accommodation = {
      enabled: true,
      description: "",
      houses: [{ id: "house-1", name: "Domek", description: "", imageIds: [] }],
      surcharges: [],
    };
    vi.mocked(listOfferImages).mockResolvedValueOnce([]);
    const props = {
      offerId: "offer",
      content: offer.content,
      errors: {},
      disabled: false,
      onChange: vi.fn(),
    };
    const { queryClient } = render(<OfferAccommodationSection {...props} />);
    expect(await screen.findByText("Brak zdjęć do wyboru.")).toBeVisible();
    await queryClient.invalidateQueries({ queryKey: ["admin-offer-gallery", "offer"] });
    expect(await screen.findByRole("checkbox", { name: "Taras" })).toBeEnabled();
    expect(props.onChange).not.toHaveBeenCalled();
  });

  it("lets a draft clear an unsaved assignment after its photo is deleted", async () => {
    const offer = sectionOffer("trip");
    offer.content.accommodation = {
      enabled: true,
      description: "",
      houses: [{ id: "house-1", name: "Domek", description: "", imageIds: ["photo"] }],
      surcharges: [],
    };
    const props = {
      offerId: "offer",
      content: offer.content,
      errors: {},
      disabled: false,
      onChange: vi.fn(),
    };
    const { queryClient } = render(<OfferAccommodationSection {...props} />);
    expect(await screen.findByRole("checkbox", { name: "Taras" })).toBeChecked();
    vi.mocked(listOfferImages).mockResolvedValueOnce([]);
    await queryClient.invalidateQueries({ queryKey: ["admin-offer-gallery", "offer"] });
    const clear = await screen.findByRole("button", {
      name: "Usuń przypisanie brakującego zdjęcia",
    });
    fireEvent.click(clear);
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...offer.content,
      accommodation: {
        ...offer.content.accommodation,
        houses: [{ id: "house-1", name: "Domek", description: "", imageIds: [] }],
      },
    });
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
