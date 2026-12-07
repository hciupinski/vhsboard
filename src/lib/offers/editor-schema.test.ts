import { required } from "@/test/required";
import type { DayCampContent } from "./types";
import { describe, expect, it } from "vitest";

import {
  changeEditableOfferKind,
  createEmptyEditableOfferInput,
  editorOfferInputSchema,
  validateOfferForPublication,
  validateOfferEditor,
  getEditorFieldErrors,
  normalizeEditableOfferInput,
  type EditableOfferInput,
} from "./editor-schema";

const completeInput: EditableOfferInput = {
  slug: "atlantic-surf-week",
  activity: "surf",
  title: "Atlantycki tydzień surfingu",
  subtitle: "Siedem dni w Ericeirze.",
  shortDescription: "Poranne sesje, dobry surf house i kolacje po wodzie.",
  content: {
    paragraphs: ["Tekst o wyjeździe."],
    highlights: ["Dwie sesje dziennie"],
    included: ["Nocleg"],
    excluded: ["Lot"],
    schedule: [{ day: "Dzień 1", text: "Przyjazd." }],
  },
  location: "Ericeira, Portugalia",
  startDate: "2026-06-12",
  endDate: "2026-06-18",
  durationDays: 7,
  durationNights: 6,
  groupSizeMin: 12,
  groupSizeMax: 18,
  priceFrom: 3100,
  currency: "PLN",
  bookingUrl: "https://zapisy.example/atlantic-surf-week",
  heroImagePath: "offers/atlantic-surf-week/hero.jpg",
  showLastPlacesBadge: false,
};

const mergeInput = (patch: Partial<EditableOfferInput>): EditableOfferInput => ({
  ...completeInput,
  ...patch,
  content: { ...completeInput.content, ...patch.content },
});

const completeDayCamp = {
  offerKind: "day_camp",
  slug: "wake-lato-2026",
  activity: "wake",
  title: "Wakeboardowe obozy lato 2026",
  subtitle: "Pięć aktywnych dni na wodzie.",
  shortDescription: "Wakeboard, ruch i opieka instruktorów przez pięć wakacyjnych dni.",
  content: {
    paragraphs: ["Obozy dla dzieci, które chcą spróbować wakeboardu."],
    highlights: ["Codzienna nauka wakeboardu"],
    included: ["Opieka instruktorów"],
    excluded: ["Dojazd we własnym zakresie"],
    dayProgram: [{ time: "09:00", text: "Rozgrzewka i odprawa." }],
    venueDescription: "Wakepark z zapleczem dla dzieci i strefą odpoczynku.",
    parentInfo: {
      ageRange: "7–12 lat",
      supervision: "Stała opieka instruktorów.",
      safety: "Zajęcia w kamizelkach i kaskach.",
      transport: "Dojazd we własnym zakresie.",
    },
    terms: [
      {
        label: "Turnus 1",
        startDate: "2026-07-06",
        endDate: "2026-07-10",
        bookingUrl: "https://zapisy.example.test/wake-lato-2026-turnus-1",
        priceOptions: [
          {
            label: "Wariant podstawowy",
            price: 1200,
          },
        ],
      },
      {
        label: "Turnus 2",
        startDate: "2026-07-20",
        endDate: "2026-07-24",
        bookingUrl: "https://zapisy.example.test/wake-lato-2026-turnus-2",
        priceOptions: [
          {
            label: "Wariant rozszerzony",
            price: 1400,
          },
        ],
      },
    ],
  },
  location: "Wrocław",
  startDate: null,
  endDate: null,
  durationDays: 1,
  groupSizeMin: null,
  groupSizeMax: null,
  priceFrom: 0,
  currency: "PLN",
  bookingUrl: "",
  heroImagePath: "offers/wake-lato-2026/hero.webp",
  showLastPlacesBadge: false,
};

const fieldErrorsFor = (input: unknown) => {
  const result = editorOfferInputSchema.safeParse(input);
  expect(result.success).toBe(false);
  return getEditorFieldErrors(result.success ? undefined : result.error);
};

describe("offer prose limits", () => {
  it.each([5000, 5001])("applies the paragraph limit at %i characters", (length) => {
    const input = mergeInput({
      content: { ...completeInput.content, paragraphs: ["x".repeat(length)] },
    });
    expect(editorOfferInputSchema.safeParse(input).success).toBe(length === 5000);
  });
  it("preserves an unchanged legacy paragraph while rejecting an altered array", () => {
    const paragraphs = ["x".repeat(5001)];
    const input = mergeInput({ content: { ...completeInput.content, paragraphs } });
    expect(validateOfferEditor(input, paragraphs).draft.success).toBe(true);
    expect(
      validateOfferEditor(
        { ...input, content: { ...input.content, paragraphs: [...paragraphs, "new"] } },
        paragraphs,
      ).draft.success,
    ).toBe(false);
  });
  it.each([5000, 5001])("checks camp long text fields at %i characters", (length) => {
    const text = "x".repeat(length);
    for (const content of [
      { ...completeDayCamp.content, paragraphs: [text] },
      { ...completeDayCamp.content, dayProgram: [{ time: "x", text }] },
      { ...completeDayCamp.content, venueDescription: text },
      ...(["supervision", "safety", "transport", "meals"] as const).map((field) => ({
        ...completeDayCamp.content,
        parentInfo: { ...completeDayCamp.content.parentInfo, [field]: text },
      })),
    ])
      expect(editorOfferInputSchema.safeParse({ ...completeDayCamp, content }).success).toBe(
        length === 5000,
      );
  });
  it("accepts one non-whitespace character in required text fields", () => {
    const input = mergeInput({ title: "x", subtitle: "x", shortDescription: "x", location: "x" });
    expect(editorOfferInputSchema.safeParse(input).success).toBe(true);
    expect(editorOfferInputSchema.safeParse({ ...input, title: "  " }).success).toBe(false);
  });
});

describe("editor offer input schema", () => {
  it("reports optional publication requirements together with invalid basic fields", () => {
    const result = validateOfferForPublication(
      mergeInput({
        title: "",
        content: {
          ...completeInput.content,
          training: { enabled: true, description: "", items: [] },
        },
      }),
    );
    expect(result.success).toBe(false);
    expect(getEditorFieldErrors(result.success ? undefined : result.error)).toMatchObject({
      title: "Tytuł musi mieć od 1 do 120 znaków.",
      "content.training.description": expect.any(String),
    });
  });

  it.each([
    ["2027-02-30", "Wpisz istniejącą datę zakończenia turnusu."],
    ["2027-03-15", "Turnus nie może trwać dłużej niż 60 dni."],
  ])("explains invalid turnus end date %s before saving", (endDate, message) => {
    const term = required(completeDayCamp.content.terms[0]);
    expect(
      fieldErrorsFor({
        ...completeDayCamp,
        content: {
          ...completeDayCamp.content,
          terms: [{ ...term, startDate: "2027-01-01", endDate }],
        },
      }),
    ).toMatchObject({ "content.terms.0.endDate": message });
  });

  it("rejects the discontinued combined surf and snowboard activity", () => {
    expect(editorOfferInputSchema.safeParse({ ...completeInput, activity: "combo" }).success).toBe(
      false,
    );
  });

  it("keeps the opt-in badge flag for trips and day camps", () => {
    expect(
      editorOfferInputSchema.parse({ ...completeInput, showLastPlacesBadge: true }),
    ).toMatchObject({
      showLastPlacesBadge: true,
    });
    expect(
      editorOfferInputSchema.parse({ ...completeDayCamp, showLastPlacesBadge: true }),
    ).toMatchObject({
      showLastPlacesBadge: true,
    });
  });

  it("rejects a non-boolean badge flag", () => {
    expect(
      editorOfferInputSchema.safeParse({ ...completeInput, showLastPlacesBadge: "true" }).success,
    ).toBe(false);
  });

  it("explicitly clears icons when changing offer kind", () => {
    const withIcons = {
      ...completeInput,
      content: { ...completeInput.content, highlightIcons: ["sun"] },
    };
    const camp = changeEditableOfferKind(withIcons, "day_camp");
    expect(camp.content.highlightIcons).toEqual([]);
    expect(changeEditableOfferKind(camp, "trip").content.highlightIcons).toEqual([]);
  });

  it("replaces fields that belong only to the previously selected offer kind", () => {
    const dayCamp = changeEditableOfferKind(completeInput, "day_camp");

    expect(dayCamp).toMatchObject({
      offerKind: "day_camp",
      activity: "wake",
      groupSizeMin: null,
      groupSizeMax: null,
      priceFrom: 0,
      bookingUrl: "",
    });
    expect(dayCamp.content).not.toHaveProperty("schedule");
    expect(dayCamp.content).toHaveProperty("terms");

    const trip = changeEditableOfferKind(dayCamp, "trip");
    expect(trip).toMatchObject({ offerKind: "trip", activity: "surf" });
    expect(trip.content).toHaveProperty("schedule");
    expect(trip.content).not.toHaveProperty("terms");
  });

  it("accepts a complete day camp and derives its public summary from terms", () => {
    expect(editorOfferInputSchema.parse(completeDayCamp)).toMatchObject({
      offerKind: "day_camp",
      activity: "wake",
      startDate: "2026-07-06",
      endDate: "2026-07-24",
      durationDays: 5,
      priceFrom: 1200,
      bookingUrl: "https://zapisy.example.test/wake-lato-2026-turnus-1",
      groupSizeMin: null,
      groupSizeMax: null,
    });
  });

  it("normalizes an enabled accommodation description", () => {
    const result = editorOfferInputSchema.parse({
      ...completeInput,
      content: {
        ...completeInput.content,
        accommodation: { description: "  Apartamenty przy plaży.  " },
      },
    });

    expect(result.content.accommodation).toEqual({ description: "Apartamenty przy plaży." });
  });

  it("accepts an accommodation description of 1000 characters", () => {
    expect(
      editorOfferInputSchema.safeParse({
        ...completeInput,
        content: {
          ...completeInput.content,
          accommodation: { description: "a".repeat(1000) },
        },
      }).success,
    ).toBe(true);
  });

  it("rejects publication of enabled accommodation with a too-short description", () => {
    expect(
      validateOfferForPublication({
        ...completeInput,
        content: { ...completeInput.content, accommodation: { description: "  " } },
      }).success,
    ).toBe(false);
  });

  it.each([
    ["an activity reserved for trips", { activity: "surf" }],
    [
      "a third term",
      {
        content: {
          ...completeDayCamp.content,
          terms: [...completeDayCamp.content.terms, completeDayCamp.content.terms[0]],
        },
      },
    ],
    [
      "an insecure term URL",
      {
        content: {
          ...completeDayCamp.content,
          terms: [
            {
              ...completeDayCamp.content.terms[0],
              bookingUrl: "http://zapisy.example.test/wake",
              priceOptions: [
                {
                  ...required(completeDayCamp.content.terms[0]).priceOptions[0],
                },
              ],
            },
          ],
        },
      },
    ],
  ])("rejects a day camp with %s", (_reason, patch) => {
    expect(editorOfferInputSchema.safeParse({ ...completeDayCamp, ...patch }).success).toBe(false);
  });

  it("accepts a free-form time label in the day programme", () => {
    const result = editorOfferInputSchema.parse({
      ...completeDayCamp,
      content: {
        ...completeDayCamp.content,
        dayProgram: [{ time: "09:00–10:00", text: "Zajęcia na wodzie." }],
      },
    });

    expect(result.content).toMatchObject({ dayProgram: [{ time: "09:00–10:00" }] });
  });

  it("accepts blank optional transport and meal details", () => {
    const result = editorOfferInputSchema.parse({
      ...completeDayCamp,
      content: {
        ...completeDayCamp.content,
        parentInfo: {
          ...completeDayCamp.content.parentInfo,
          transport: "",
          meals: "   ",
        },
      },
    });

    expect(result.content).toMatchObject({
      parentInfo: { transport: undefined, meals: undefined },
    });
  });

  it("accepts a complete editor offer and removes blank list entries", () => {
    const result = editorOfferInputSchema.parse({
      ...completeInput,
      content: { ...completeInput.content, highlights: ["  Poranna sesja  ", ""] },
    });

    expect(result.content.highlights).toEqual(["Poranna sesja"]);
  });

  it("preserves icon choices when empty attractions are removed", () => {
    const parsed = editorOfferInputSchema.parse({
      ...completeInput,
      content: {
        ...completeInput.content,
        highlights: ["  Fale ", " ", "Kolacja"],
        highlightIcons: ["waves", "sun", "utensils"],
      },
    });
    expect(parsed.content.highlights).toEqual(["Fale", "Kolacja"]);
    expect(parsed.content).toMatchObject({ highlightIcons: ["waves", "utensils"] });
  });

  it("normalizes text without changing the caller input", () => {
    const input = mergeInput({
      title: "  Atlantycki tydzień surfingu  ",
      startDate: "  ",
      heroImagePath: "  ",
      content: { ...completeInput.content, paragraphs: ["  Tekst o wyjeździe.  ", ""] },
    });

    expect(normalizeEditableOfferInput(input)).toMatchObject({
      title: "Atlantycki tydzień surfingu",
      startDate: null,
      heroImagePath: null,
      content: { paragraphs: ["Tekst o wyjeździe."] },
    });
    expect(input).toMatchObject({
      title: "  Atlantycki tydzień surfingu  ",
      startDate: "  ",
      heroImagePath: "  ",
      content: { paragraphs: ["  Tekst o wyjeździe.  ", ""] },
    });
  });

  it.each([
    ["http booking URL", { bookingUrl: "http://zapisy.example/oferta" }, "bookingUrl"],
    ["non-kebab slug", { slug: "Zła Oferta" }, "slug"],
    ["reversed dates", { startDate: "2026-09-12", endDate: "2026-09-10" }, "endDate"],
    [
      "empty paragraphs",
      { content: { ...completeInput.content, paragraphs: ["  "] } },
      "content.paragraphs",
    ],
    [
      "empty schedule description",
      { content: { ...completeInput.content, schedule: [{ day: "Dzień 1", text: "" }] } },
      "content.schedule.0.text",
    ],
    ["invalid ISO date", { startDate: "12-09-2026" }, "startDate"],
    ["nonpositive price", { priceFrom: 0 }, "priceFrom"],
    ["minimum group above maximum", { groupSizeMin: 18, groupSizeMax: 12 }, "groupSizeMax"],
    [
      "empty highlights",
      { content: { ...completeInput.content, highlights: ["  "] } },
      "content.highlights",
    ],
    [
      "empty included list",
      { content: { ...completeInput.content, included: ["  "] } },
      "content.included",
    ],
    [
      "empty schedule day",
      { content: { ...completeInput.content, schedule: [{ day: "", text: "Przyjazd." }] } },
      "content.schedule.0.day",
    ],
  ] satisfies Array<[string, Partial<EditableOfferInput>, string]>)(
    "rejects %s",
    (_name, patch, path) => {
      expect(fieldErrorsFor(mergeInput(patch))).toHaveProperty(path);
    },
  );

  it.each([completeInput, completeDayCamp])(
    "accepts offers without legacy excluded items",
    (offer) => {
      expect(
        editorOfferInputSchema.safeParse({ ...offer, content: { ...offer.content, excluded: [] } })
          .success,
      ).toBe(true);
    },
  );

  it.each([
    ["title", { title: "a".repeat(121) }],
    ["subtitle", { subtitle: "a".repeat(281) }],
    ["short description", { shortDescription: "a".repeat(501) }],
    ["location", { location: "a".repeat(121) }],
    ["duration", { durationDays: 61 }],
    ["minimum group size", { groupSizeMin: 100 }],
    ["maximum group size", { groupSizeMax: 100 }],
  ] satisfies Array<[string, Partial<EditableOfferInput>]>)(
    "rejects a %s above its maximum",
    (_name, patch) => {
      expect(editorOfferInputSchema.safeParse(mergeInput(patch)).success).toBe(false);
    },
  );

  it("creates a blank editable input with one row for every required list", () => {
    expect(createEmptyEditableOfferInput()).toMatchObject({
      showLastPlacesBadge: false,
      activity: "surf",
      currency: "PLN",
      startDate: null,
      endDate: null,
      groupSizeMin: null,
      groupSizeMax: null,
      content: {
        paragraphs: [""],
        highlights: [""],
        included: [""],
        excluded: [""],
        schedule: [{ day: "", text: "" }],
      },
    });
  });

  it.each([
    ["malformed", "nie jest adresem"],
    ["blank", "   "],
  ])(
    "returns a Polish validation error for a %s booking URL without throwing",
    (_name, bookingUrl) => {
      expect(() => editorOfferInputSchema.safeParse(mergeInput({ bookingUrl }))).not.toThrow();
      expect(fieldErrorsFor(mergeInput({ bookingUrl }))).toMatchObject({
        bookingUrl: "Wpisz poprawny adres rezerwacji.",
      });
    },
  );

  it.each([
    ["title", { title: " " }, "title", "Tytuł musi mieć od 1 do 120 znaków."],
    ["subtitle", { subtitle: " " }, "subtitle", "Podtytuł musi mieć od 1 do 280 znaków."],
    [
      "short description",
      { shortDescription: " " },
      "shortDescription",
      "Krótki opis musi mieć od 1 do 500 znaków.",
    ],
    ["location", { location: " " }, "location", "Lokalizacja musi mieć od 1 do 120 znaków."],
    [
      "slug",
      { slug: "Zła Oferta" },
      "slug",
      "Adres URL oferty może zawierać małe litery, cyfry i łączniki.",
    ],
    ["date format", { startDate: "12-09-2026" }, "startDate", "Data musi mieć format RRRR-MM-DD."],
    [
      "blank list",
      { content: { ...completeInput.content, highlights: ["  "] } },
      "content.highlights",
      "Dodaj co najmniej jedną pozycję.",
    ],
  ] satisfies Array<[string, Partial<EditableOfferInput>, string, string]>)(
    "returns a Polish message for %s validation",
    (_name, patch, path, message) => {
      expect(fieldErrorsFor(mergeInput(patch))).toMatchObject({ [path]: message });
    },
  );

  it.each([
    ["duration lower bound", { durationDays: 0 }, "durationDays"],
    ["minimum group lower bound", { groupSizeMin: 0 }, "groupSizeMin"],
    ["maximum group lower bound", { groupSizeMax: 0 }, "groupSizeMax"],
    ["fractional duration", { durationDays: 1.5 }, "durationDays"],
    ["fractional minimum group", { groupSizeMin: 1.5 }, "groupSizeMin"],
    ["fractional maximum group", { groupSizeMax: 1.5 }, "groupSizeMax"],
    ["fractional price", { priceFrom: 1.5 }, "priceFrom"],
    ["malformed end date", { endDate: "18/06/2026" }, "endDate"],
  ] satisfies Array<[string, Partial<EditableOfferInput>, string]>)(
    "rejects %s with a Polish field error",
    (_name, patch, path) => {
      const errors = fieldErrorsFor(mergeInput(patch));
      expect(errors).toHaveProperty(path);
      expect(errors[path]).toMatch(/[ąćęłńóśźż]/i);
    },
  );

  it("rejects non-string list items instead of silently dropping them", () => {
    const errors = fieldErrorsFor({
      ...completeInput,
      content: { ...completeInput.content, highlights: ["Dwie sesje dziennie", 123] },
    });

    expect(errors).toHaveProperty("content.highlights.1");
  });
});

describe("camp term nights", () => {
  it("requires confirmed nights for every term only when accommodation is enabled", () => {
    const camp = {
      ...completeDayCamp,
      content: {
        ...completeDayCamp.content,
        accommodation: { enabled: true, description: "Domek" },
      },
    };
    const missing = editorOfferInputSchema.safeParse(camp);
    expect(missing.success).toBe(false);
    const confirmed = {
      ...camp,
      content: {
        ...camp.content,
        terms: camp.content.terms.map((term, index) => ({ ...term, durationNights: index + 3 })),
      },
    };
    const parsed = editorOfferInputSchema.safeParse(confirmed);
    expect(parsed.success).toBe(true);
    if (parsed.success && parsed.data.offerKind === "day_camp")
      expect(
        (parsed.data.content as DayCampContent).terms.map((term) => term.durationNights),
      ).toEqual([3, 4]);
  });
});

describe("trip nights", () => {
  it("requires a confirmed day count when accommodation is disabled", () => {
    expect(
      editorOfferInputSchema.safeParse({ ...completeInput, durationDaysConfirmed: false }).success,
    ).toBe(false);
  });
  it("accepts days without nights for a trip without accommodation", () => {
    expect(
      editorOfferInputSchema.safeParse({ ...completeInput, durationDays: 3, durationNights: null })
        .success,
    ).toBe(true);
  });
  it("requires a whole number from 0 to 59 when saving and publishing", () => {
    for (const nights of [null, -1, 60, 1.5]) {
      expect(
        editorOfferInputSchema.safeParse({
          ...completeInput,
          content: {
            ...completeInput.content,
            accommodation: { enabled: true, description: "Domek" },
          },
          durationNights: nights,
        }).success,
      ).toBe(false);
      expect(
        validateOfferForPublication({
          ...completeInput,
          content: {
            ...completeInput.content,
            accommodation: { enabled: true, description: "Domek" },
          },
          durationNights: nights,
        }).success,
      ).toBe(false);
    }
    for (const nights of [0, 59]) {
      expect(
        editorOfferInputSchema.safeParse({
          ...completeInput,
          content: {
            ...completeInput.content,
            accommodation: { enabled: true, description: "Domek" },
          },
          durationNights: nights,
        }).success,
      ).toBe(true);
    }
  });
});
