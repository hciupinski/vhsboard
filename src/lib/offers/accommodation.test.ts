import { describe, expect, it } from "vitest";
import { contentSectionsSchema, getSectionIssues } from "./content-v2";

describe("structured accommodation", () => {
  it("preserves ordered houses and surcharges", () => {
    const accommodation = {
      enabled: true,
      description: "",
      houses: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          name: "Dom przy plaży",
          description: "Widok na ocean",
          imageIds: ["00000000-0000-4000-8000-000000000003"],
        },
        {
          id: "00000000-0000-4000-8000-000000000002",
          name: "Dom w lesie",
          description: "Wśród sosen",
          imageIds: ["00000000-0000-4000-8000-000000000005"],
        },
      ],
      surcharges: [
        {
          id: "00000000-0000-4000-8000-000000000004",
          houseId: "00000000-0000-4000-8000-000000000001",
          description: "Pokój jednoosobowy",
          condition: "Na życzenie",
        },
      ],
    };
    expect(contentSectionsSchema.parse({ accommodation }).accommodation).toEqual(accommodation);
    expect(getSectionIssues({ accommodation })).toEqual([]);
  });
  it("rejects duplicate or unassigned photos and unknown surcharge houses", () => {
    const accommodation = {
      enabled: true,
      description: "",
      houses: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          name: "Dom",
          description: "Opis",
          imageIds: [
            "00000000-0000-4000-8000-000000000003",
            "00000000-0000-4000-8000-000000000003",
          ],
        },
      ],
      surcharges: [
        {
          id: "00000000-0000-4000-8000-000000000004",
          houseId: "00000000-0000-4000-8000-000000000099",
          description: "Dopłata",
          condition: "Na życzenie",
        },
      ],
    };
    expect(getSectionIssues({ accommodation })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: ["accommodation", "houses"] }),
        expect.objectContaining({ path: ["accommodation", "surcharges", 0, "houseId"] }),
      ]),
    );
  });
  it("requires a photo for every house and allows returning to the legacy gallery", () => {
    const house = {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Dom",
      description: "Opis",
      imageIds: [],
    };
    expect(
      getSectionIssues({
        accommodation: { enabled: true, description: "", houses: [house], surcharges: [] },
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: ["accommodation", "houses", 0, "imageIds"] }),
      ]),
    );
    expect(
      getSectionIssues({
        accommodation: { enabled: true, description: "Wspólny opis", houses: [], surcharges: [] },
      }),
    ).toEqual([]);
  });
});
