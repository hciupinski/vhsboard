import { OFFER_LONG_TEXT_MAX_LENGTH } from "./text-limits";
import { isValidIsoDate } from "./date-input";
import {
  contentSectionsShape,
  getSectionIssues,
  getContentIdentityIssues,
  sectionIsEnabled,
} from "./content-v2";
import { z } from "zod";

import type { DayCampContent, OfferActivity, OfferContent, OfferKind, OfferStatus } from "./types";

export type EditableOfferInput = {
  offerKind?: OfferKind;
  slug: string;
  activity: OfferActivity | "";
  title: string;
  subtitle: string;
  shortDescription: string;
  content: OfferContent;
  location: string;
  startDate: string | null;
  endDate: string | null;
  durationDays: number;
  durationDaysConfirmed?: boolean;
  durationNights?: number | null;
  audience?: string | null | undefined;
  groupSizeMin: number | null;
  groupSizeMax: number | null;
  priceFrom: number;
  currency: "PLN";
  bookingUrl: string;
  showLastPlacesBadge: boolean;
  heroImagePath: string | null;
};

export type EditableOffer = EditableOfferInput & {
  id: string;
  status: OfferStatus;
};

const textField = (requiredMessage: string) =>
  z.string({ required_error: requiredMessage, invalid_type_error: requiredMessage });

const trimmedText = (label: string, minimum: number, maximum: number) =>
  textField(`${label} jest wymagany.`)
    .trim()
    .min(minimum, `${label} musi mieć od ${minimum} do ${maximum} znaków.`)
    .max(maximum, `${label} musi mieć od ${minimum} do ${maximum} znaków.`);

const nullableText = (message: string) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    textField(message).trim().min(1, message).nullable(),
  );

const optionalText = (maximum: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().min(1).max(maximum).optional(),
  );

const dateSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  textField("Data musi mieć format RRRR-MM-DD.")
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data musi mieć format RRRR-MM-DD.")
    .refine(isValidIsoDate, "Wpisz istniejącą datę.")
    .nullable(),
);

const listItemSchema = textField("Pozycja listy musi być tekstem.")
  .trim()
  .min(1, "Pozycja listy nie może być pusta.");

const nonEmptyList = z
  .array(listItemSchema, {
    required_error: "Dodaj co najmniej jedną pozycję.",
    invalid_type_error: "Lista musi zawierać pozycje tekstowe.",
  })
  .min(1, "Dodaj co najmniej jedną pozycję.");

const scheduleSchema = z
  .array(
    z.object(
      {
        day: textField("Nazwa dnia jest wymagana.").trim().min(1, "Nazwa dnia jest wymagana."),
        text: textField("Opis dnia jest wymagany.").trim().min(1, "Opis dnia jest wymagany."),
      },
      {
        required_error: "Uzupełnij harmonogram wyjazdu.",
        invalid_type_error: "Uzupełnij harmonogram wyjazdu.",
      },
    ),
    {
      required_error: "Dodaj co najmniej jeden dzień harmonogramu.",
      invalid_type_error: "Harmonogram musi zawierać dni wyjazdu.",
    },
  )
  .min(1, "Dodaj co najmniej jeden dzień harmonogramu.");

const groupSizeSchema = (label: string) =>
  z
    .number({
      required_error: `${label} jest wymagana.`,
      invalid_type_error: `${label} musi być liczbą.`,
    })
    .int(`${label} musi być liczbą całkowitą.`)
    .min(1, `${label} musi wynosić co najmniej 1.`)
    .max(99, `${label} nie może być większa niż 99.`)
    .nullable();

const isHttpsUrl = (value: string) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

const trimValue = (value: unknown) => (typeof value === "string" ? value.trim() : value);

const normalizeList = (value: unknown) =>
  Array.isArray(value)
    ? value.map(trimValue).filter((item) => typeof item !== "string" || item !== "")
    : value;

const normalizeNullableText = (value: unknown) => {
  const normalized = trimValue(value);
  return normalized === "" ? null : normalized;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const normalizeEditorOfferInput = (input: unknown): unknown => {
  if (!isRecord(input)) return input;

  const content = input["content"];
  const schedule =
    isRecord(content) && Array.isArray(content["schedule"]) ? content["schedule"] : undefined;

  return {
    ...input,
    offerKind: input["offerKind"] === "day_camp" ? "day_camp" : "trip",
    slug: trimValue(input["slug"]),
    title: trimValue(input["title"]),
    subtitle: trimValue(input["subtitle"]),
    shortDescription: trimValue(input["shortDescription"]),
    location: trimValue(input["location"]),
    startDate: normalizeNullableText(input["startDate"]),
    endDate: normalizeNullableText(input["endDate"]),
    bookingUrl: trimValue(input["bookingUrl"]),
    heroImagePath: normalizeNullableText(input["heroImagePath"]),
    content: isRecord(content)
      ? {
          ...content,
          accommodation: isRecord(content["accommodation"])
            ? {
                ...content["accommodation"],
                description: trimValue(content["accommodation"]["description"]),
              }
            : content["accommodation"],
          paragraphs: normalizeList(content["paragraphs"]),
          highlights: normalizeList(content["highlights"]),
          highlightIcons:
            Array.isArray(content["highlightIcons"]) && Array.isArray(content["highlights"])
              ? content["highlightIcons"].filter((_, index) => {
                  const highlight = (content["highlights"] as unknown[])[index];
                  return typeof highlight !== "string" || highlight.trim() !== "";
                })
              : content["highlightIcons"],
          included: normalizeList(content["included"]),
          excluded: normalizeList(content["excluded"]),
          schedule: schedule?.map((item) =>
            isRecord(item)
              ? { ...item, day: trimValue(item["day"]), text: trimValue(item["text"]) }
              : item,
          ),
        }
      : content,
  };
};

export function normalizeEditableOfferInput(input: EditableOfferInput): EditableOfferInput {
  return normalizeEditorOfferInput(input) as EditableOfferInput;
}

const tripEditorOfferInputSchema = z
  .object(
    {
      offerKind: z.literal("trip"),
      slug: textField("Adres URL oferty jest wymagany.")
        .trim()
        .regex(
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
          "Adres URL oferty może zawierać małe litery, cyfry i łączniki.",
        ),
      activity: z.enum(["surf", "snow", ""], {
        errorMap: () => ({ message: "Wybierz rodzaj wyjazdu." }),
      }),
      title: trimmedText("Tytuł", 1, 120),
      subtitle: trimmedText("Podtytuł", 1, 280),
      shortDescription: trimmedText("Krótki opis", 1, 500),
      content: z.object(
        {
          paragraphs: nonEmptyList,
          highlights: nonEmptyList,
          highlightIcons: z.array(z.string().max(40)).optional(),
          included: nonEmptyList,
          excluded: z.array(z.string()),
          schedule: scheduleSchema,
          ...contentSectionsShape,
        },
        {
          required_error: "Uzupełnij opis oferty.",
          invalid_type_error: "Uzupełnij opis oferty.",
        },
      ),
      location: trimmedText("Lokalizacja", 1, 120),
      startDate: dateSchema,
      endDate: dateSchema,
      durationDays: z
        .number({
          required_error: "Czas trwania jest wymagany.",
          invalid_type_error: "Czas trwania musi być liczbą.",
        })
        .int("Czas trwania musi być liczbą całkowitą.")
        .min(1, "Czas trwania musi wynosić co najmniej 1 dzień.")
        .max(60, "Czas trwania nie może być dłuższy niż 60 dni."),
      durationDaysConfirmed: z.boolean().default(true),
      durationNights: z.number().int().min(0).max(59).nullable().default(null),
      audience: z.string().trim().max(240).nullable().optional(),
      groupSizeMin: groupSizeSchema("Minimalna liczba uczestników"),
      groupSizeMax: groupSizeSchema("Maksymalna liczba uczestników"),
      priceFrom: z
        .number({
          required_error: "Cena od jest wymagana.",
          invalid_type_error: "Cena od musi być liczbą.",
        })
        .int("Cena od musi być liczbą całkowitą.")
        .positive("Cena od musi być większa od zera."),
      currency: z.literal("PLN", {
        errorMap: () => ({ message: "Waluta musi być ustawiona na PLN." }),
      }),
      bookingUrl: textField("Wpisz poprawny adres rezerwacji.")
        .trim()
        .url("Wpisz poprawny adres rezerwacji.")
        .refine(isHttpsUrl, { message: "Adres rezerwacji musi używać HTTPS." }),
      showLastPlacesBadge: z.boolean(),
      heroImagePath: nullableText("Ścieżka obrazu głównego musi być tekstem."),
    },
    {
      required_error: "Uzupełnij dane oferty.",
      invalid_type_error: "Uzupełnij dane oferty.",
    },
  )
  .superRefine((offer, ctx) => {
    if (offer.startDate && offer.endDate && offer.endDate < offer.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.",
      });
    }

    if (
      offer.groupSizeMin !== null &&
      offer.groupSizeMax !== null &&
      offer.groupSizeMin > offer.groupSizeMax
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["groupSizeMax"],
        message: "Maksymalna liczba uczestników nie może być mniejsza niż minimalna.",
      });
    }
  });

const timeSchema = trimmedText("Godzina", 1, 120);

const daysInTerm = (startDate: string, endDate: string): number =>
  Math.round(
    (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000,
  ) + 1;

const dayCampTermSchema = z
  .object({
    id: z.string().uuid().optional(),
    label: trimmedText("Nazwa turnusu", 1, 120),
    durationNights: z.number().int().min(0).max(59).nullable().optional(),
    startDate: textField("Data rozpoczęcia turnusu jest wymagana.")
      .trim()
      .refine(isValidIsoDate, "Wpisz istniejącą datę rozpoczęcia turnusu."),
    endDate: textField("Data zakończenia turnusu jest wymagana.")
      .trim()
      .refine(isValidIsoDate, "Wpisz istniejącą datę zakończenia turnusu."),
    bookingUrl: textField("Wpisz poprawny adres zapisów.")
      .trim()
      .url("Wpisz poprawny adres zapisów.")
      .refine(isHttpsUrl, { message: "Adres zapisów musi używać HTTPS." }),
    priceOptions: z
      .array(
        z.object({
          label: trimmedText("Nazwa wariantu ceny", 1, 120),
          price: z
            .number()
            .int("Wpisz cenę w pełnych złotych.")
            .positive("Cena musi być większa od zera."),
        }),
      )
      .min(1, "Dodaj co najmniej jeden wariant ceny."),
  })
  .superRefine((term, ctx) => {
    if (!isValidIsoDate(term.startDate) || !isValidIsoDate(term.endDate)) return;

    if (term.endDate < term.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Data zakończenia turnusu nie może być wcześniejsza niż data rozpoczęcia.",
      });
    } else if (daysInTerm(term.startDate, term.endDate) > 60) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Turnus nie może trwać dłużej niż 60 dni.",
      });
    }
  });

const dayCampContentSchema = z.object({
  paragraphs: nonEmptyList,
  highlights: nonEmptyList,
  highlightIcons: z.array(z.string().max(40)).optional(),
  included: nonEmptyList,
  excluded: z.array(z.string()),
  dayProgram: z
    .array(
      z.object({
        time: timeSchema,
        text: trimmedText("Opis programu dnia", 1, OFFER_LONG_TEXT_MAX_LENGTH),
      }),
    )
    .min(1, "Dodaj co najmniej jedną pozycję programu dnia."),
  venueDescription: trimmedText("Opis miejsca", 1, OFFER_LONG_TEXT_MAX_LENGTH),
  parentInfo: z.object({
    ageRange: trimmedText("Wiek uczestników", 1, 120),
    supervision: trimmedText("Informacja o opiece", 1, OFFER_LONG_TEXT_MAX_LENGTH),
    safety: trimmedText("Informacja o bezpieczeństwie", 1, OFFER_LONG_TEXT_MAX_LENGTH),
    transport: optionalText(OFFER_LONG_TEXT_MAX_LENGTH),
    meals: optionalText(OFFER_LONG_TEXT_MAX_LENGTH),
  }),
  terms: z
    .array(dayCampTermSchema)
    .min(1, "Dodaj co najmniej jeden turnus.")
    .max(2, "Możesz dodać najwyżej dwa turnusy."),
  ...contentSectionsShape,
});

const dayCampEditorOfferInputSchema = z
  .object({
    offerKind: z.literal("day_camp"),
    slug: textField("Adres URL oferty jest wymagany.")
      .trim()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Adres URL oferty może zawierać małe litery, cyfry i łączniki.",
      ),
    activity: z.enum(["wake", "snow"], {
      errorMap: () => ({ message: "Wybierz aktywność obozów." }),
    }),
    title: trimmedText("Tytuł", 1, 120),
    subtitle: trimmedText("Podtytuł", 1, 280),
    shortDescription: trimmedText("Krótki opis", 1, 500),
    content: dayCampContentSchema,
    location: trimmedText("Lokalizacja", 1, 120),
    startDate: z.unknown(),
    endDate: z.unknown(),
    durationDays: z.unknown(),
    durationDaysConfirmed: z.unknown().optional(),
    durationNights: z.unknown().optional(),
    audience: z.string().trim().max(240).nullable().optional(),
    groupSizeMin: groupSizeSchema("Minimalna liczba uczestników"),
    groupSizeMax: groupSizeSchema("Maksymalna liczba uczestników"),
    priceFrom: z.unknown(),
    currency: z.literal("PLN"),
    bookingUrl: z.unknown(),
    showLastPlacesBadge: z.boolean(),
    heroImagePath: nullableText("Ścieżka obrazu głównego musi być tekstem."),
  })
  .transform((offer) => {
    const terms = offer.content.terms;
    const cheapest = terms.reduce((current, term) =>
      Math.min(...term.priceOptions.map((option) => option.price)) <
      Math.min(...current.priceOptions.map((option) => option.price))
        ? term
        : current,
    );
    return {
      ...offer,
      startDate: terms.reduce(
        (current, term) => (term.startDate < current ? term.startDate : current),
        terms[0]!.startDate,
      ),
      endDate: terms.reduce(
        (current, term) => (term.endDate > current ? term.endDate : current),
        terms[0]!.endDate,
      ),
      durationDays: Math.max(...terms.map((term) => daysInTerm(term.startDate, term.endDate))),
      durationDaysConfirmed: true,
      durationNights: null,
      priceFrom: Math.min(...cheapest.priceOptions.map((option) => option.price)),
      bookingUrl: cheapest.bookingUrl,
    };
  });

const schemaForOfferKind = (value: unknown) =>
  isRecord(value) && value["offerKind"] === "day_camp"
    ? dayCampEditorOfferInputSchema
    : tripEditorOfferInputSchema;

export const storedEditorOfferInputSchema = z.preprocess(
  normalizeEditorOfferInput,
  z
    .unknown()
    .superRefine((value, ctx) => {
      const result = schemaForOfferKind(value).safeParse(value);
      if (!result.success) {
        for (const issue of result.error.issues) ctx.addIssue(issue);
      } else {
        for (const issue of getContentIdentityIssues(
          result.data.content,
          result.data.offerKind ?? "trip",
        ))
          ctx.addIssue({ ...issue, path: ["content", ...issue.path] });
      }
    })
    .transform((value) => schemaForOfferKind(value).parse(value)),
);

const createEditorInputSchema = (previousParagraphs?: readonly string[]) =>
  storedEditorOfferInputSchema.superRefine((offer, ctx) => {
    if (
      (offer.offerKind ?? "trip") === "trip" &&
      sectionIsEnabled(offer.content.accommodation) &&
      offer.durationNights == null
    )
      ctx.addIssue({ code: "custom", path: ["durationNights"], message: "Podaj liczbę noclegów." });
    if (offer.offerKind === "day_camp" && sectionIsEnabled(offer.content.accommodation)) {
      (offer.content as DayCampContent).terms.forEach((term, index) => {
        if (term.durationNights == null)
          ctx.addIssue({
            code: "custom",
            path: ["content", "terms", index, "durationNights"],
            message: "Podaj liczbę noclegów.",
          });
      });
    }
    if (
      (offer.offerKind ?? "trip") === "trip" &&
      !sectionIsEnabled(offer.content.accommodation) &&
      offer.durationDaysConfirmed === false
    )
      ctx.addIssue({ code: "custom", path: ["durationDays"], message: "Podaj liczbę dni." });
    if (offer.activity === "")
      ctx.addIssue({ code: "custom", path: ["activity"], message: "Wybierz rodzaj wyjazdu." });
    const paragraphs = offer.content.paragraphs;
    const unchanged =
      previousParagraphs !== undefined &&
      paragraphs.length === previousParagraphs.length &&
      paragraphs.every((value, index) => value === previousParagraphs[index]);
    if (!unchanged)
      paragraphs.forEach((value, index) => {
        if (value.length > OFFER_LONG_TEXT_MAX_LENGTH)
          ctx.addIssue({
            code: "custom",
            path: ["content", "paragraphs", index],
            message: `Wpisz maksymalnie ${OFFER_LONG_TEXT_MAX_LENGTH} znaków.`,
          });
      });
  });
export const editorOfferInputSchema = createEditorInputSchema();
export const editorInputSchemaForExisting = (previousParagraphs: readonly string[]) =>
  createEditorInputSchema(previousParagraphs);

export function getEditorFieldErrors(
  error: z.ZodError<unknown> | undefined,
): Record<string, string> {
  if (!error) return {};

  return error.issues.reduce<Record<string, string>>((errors, issue) => {
    const path = issue.path.join(".");
    if (path && !errors[path]) errors[path] = issue.message;
    return errors;
  }, {});
}

export function createEmptyEditableOfferInput(): EditableOfferInput {
  return {
    slug: "",
    activity: "surf",
    title: "",
    subtitle: "",
    shortDescription: "",
    content: {
      paragraphs: [""],
      highlights: [""],
      included: [""],
      excluded: [""],
      schedule: [{ day: "", text: "" }],
    },
    location: "",
    startDate: null,
    endDate: null,
    durationDays: 1,
    durationDaysConfirmed: false,
    durationNights: null,
    groupSizeMin: null,
    groupSizeMax: null,
    priceFrom: 0,
    currency: "PLN",
    bookingUrl: "",
    showLastPlacesBadge: false,
    heroImagePath: null,
  };
}

const createEmptyDayCampContent = (): DayCampContent => ({
  paragraphs: [""],
  highlights: [""],
  included: [""],
  excluded: [""],
  dayProgram: [{ time: "", text: "" }],
  venueDescription: "",
  parentInfo: {
    ageRange: "",
    supervision: "",
    safety: "",
    transport: "",
    meals: "",
  },
  terms: [
    {
      label: "Turnus 1",
      startDate: "",
      endDate: "",
      bookingUrl: "",
      priceOptions: [{ label: "Cena standardowa", price: 0 }],
    },
  ],
});

export function changeEditableOfferKind(
  input: EditableOfferInput,
  offerKind: OfferKind,
): EditableOfferInput {
  if (offerKind === "day_camp") {
    return {
      ...input,
      offerKind,
      activity: "wake",
      content: {
        ...createEmptyDayCampContent(),
        ...(input.content.highlightIcons ? { highlightIcons: [] } : {}),
      },
      startDate: null,
      endDate: null,
      durationDays: 1,
      durationNights: null,
      groupSizeMin: null,
      groupSizeMax: null,
      priceFrom: 0,
      bookingUrl: "",
    };
  }

  return {
    ...input,
    offerKind,
    activity: "surf",
    content: {
      ...(input.content.highlightIcons ? { highlightIcons: [] } : {}),
      paragraphs: [""],
      highlights: [""],
      included: [""],
      excluded: [""],
      schedule: [{ day: "", text: "" }],
    },
    startDate: null,
    endDate: null,
    durationDays: 1,
    durationDaysConfirmed: false,
    durationNights: null,
    groupSizeMin: null,
    groupSizeMax: null,
    priceFrom: 0,
    bookingUrl: "",
  };
}

export function validateOfferEditor(
  input: EditableOfferInput,
  previousParagraphs?: readonly string[],
) {
  const draft = createEditorInputSchema(previousParagraphs).safeParse(input);
  const content = draft.success ? draft.data.content : input.content;
  const sectionIssues = getSectionIssues(content, input.offerKind ?? "trip").map((issue) => ({
    ...issue,
    path: ["content", ...issue.path],
  }));
  if (!sectionIssues.length) return { draft, publication: draft };

  const baseIssues = draft.success ? [] : draft.error.issues;
  const basePaths = new Set(baseIssues.map((issue) => issue.path.join(".")));
  return {
    draft,
    publication: {
      success: false as const,
      error: new z.ZodError([
        ...baseIssues,
        ...sectionIssues.filter((issue) => !basePaths.has(issue.path.join("."))),
      ]),
    },
  };
}

export function validateOfferForPublication(
  input: EditableOfferInput,
  previousParagraphs?: readonly string[],
) {
  return validateOfferEditor(input, previousParagraphs).publication;
}
