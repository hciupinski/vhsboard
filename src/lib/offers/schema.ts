import { OFFER_LONG_TEXT_MAX_LENGTH } from "./text-limits";
import { contentSectionsShape, getSectionIssues } from "./content-v2";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalGroupSizeSchema = z.number().int().min(1).max(99).nullable();
const requiredTextSchema = z.string().trim().min(1);
const bookingUrlSchema = z
  .string()
  .url()
  .refine((url) => new URL(url).protocol === "https:", {
    message: "Adres rezerwacji musi używać HTTPS.",
  });

export const offerContentSchema = z.object({
  paragraphs: z.array(requiredTextSchema),
  highlights: z.array(requiredTextSchema),
  highlightIcons: z.array(z.string().max(40)).optional(),
  included: z.array(requiredTextSchema),
  excluded: z.array(requiredTextSchema),
  schedule: z.array(
    z.object({
      day: requiredTextSchema,
      text: requiredTextSchema,
    }),
  ),
  ...contentSectionsShape,
});

export const dayCampContentSchema = z.object({
  paragraphs: z.array(requiredTextSchema).min(1),
  highlights: z.array(requiredTextSchema).min(1),
  highlightIcons: z.array(z.string().max(40)).optional(),
  included: z.array(requiredTextSchema).min(1),
  excluded: z.array(requiredTextSchema).min(1),
  dayProgram: z
    .array(
      z.object({
        time: requiredTextSchema.max(120),
        text: requiredTextSchema.max(OFFER_LONG_TEXT_MAX_LENGTH),
      }),
    )
    .min(1),
  venueDescription: requiredTextSchema.max(OFFER_LONG_TEXT_MAX_LENGTH),
  parentInfo: z.object({
    ageRange: requiredTextSchema.max(120),
    supervision: requiredTextSchema.max(OFFER_LONG_TEXT_MAX_LENGTH),
    safety: requiredTextSchema.max(OFFER_LONG_TEXT_MAX_LENGTH),
    transport: requiredTextSchema.max(OFFER_LONG_TEXT_MAX_LENGTH).optional(),
    meals: requiredTextSchema.max(OFFER_LONG_TEXT_MAX_LENGTH).optional(),
  }),
  terms: z
    .array(
      z
        .object({
          id: z.string().uuid().optional(),
          label: requiredTextSchema,
          durationNights: z.number().int().min(0).max(59).nullable().optional(),
          startDate: dateSchema,
          endDate: dateSchema,
          bookingUrl: bookingUrlSchema,
          priceOptions: z
            .array(
              z.object({
                label: requiredTextSchema,
                price: z.number().int().positive(),
              }),
            )
            .min(1),
        })
        .superRefine((term, ctx) => {
          if (term.endDate < term.startDate)
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["endDate"],
              message: "Termin jest odwrócony.",
            });
        }),
    )
    .min(1)
    .max(2),
  ...contentSectionsShape,
});

const offerBaseRowSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  offer_kind: z.enum(["trip", "day_camp"]).default("trip"),
  activity: z.enum(["surf", "snow", "wake"]),
  title: requiredTextSchema.max(120),
  subtitle: requiredTextSchema.max(280),
  short_description: requiredTextSchema.max(500),
  location: requiredTextSchema.max(120),
  start_date: dateSchema.nullable(),
  end_date: dateSchema.nullable(),
  duration_days: z.number().int().min(1).max(60),
  duration_days_confirmed: z.boolean().default(true),
  duration_nights: z.number().int().min(0).max(59).nullable().default(null),
  audience: z.string().max(240).nullable().optional(),
  group_size_min: optionalGroupSizeSchema,
  group_size_max: optionalGroupSizeSchema,
  price_from: z.number().int().nonnegative(),
  currency: z.literal("PLN"),
  booking_url: bookingUrlSchema,
  show_last_places_badge: z.boolean(),
  hero_image: z.string().trim().min(1).nullable(),
  status: z.literal("published"),
});

export const offerListRowSchema = offerBaseRowSchema.extend({
  term0start: dateSchema.nullable().optional(),
  term0end: dateSchema.nullable().optional(),
  term1start: dateSchema.nullable().optional(),
  term1end: dateSchema.nullable().optional(),
});
const offerDetailRowShape = offerBaseRowSchema.extend({
  description: z.union([offerContentSchema, dayCampContentSchema]),
});

const validateOfferDetailRow = (
  offer: Omit<z.infer<typeof offerDetailRowShape>, "status">,
  ctx: z.RefinementCtx,
) => {
  const isTrip = offer.offer_kind === "trip" && ["surf", "snow"].includes(offer.activity);
  const isDayCamp = offer.offer_kind === "day_camp" && ["wake", "snow"].includes(offer.activity);
  const contentMatches =
    offer.offer_kind === "trip"
      ? offerContentSchema.safeParse(offer.description).success
      : dayCampContentSchema.safeParse(offer.description).success;
  if (!isTrip && !isDayCamp)
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["activity"],
      message: "Aktywność nie pasuje do rodzaju oferty.",
    });
  if (!contentMatches)
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["description"],
      message: "Treść nie pasuje do rodzaju oferty.",
    });
  if (
    offer.offer_kind === "day_camp" &&
    (offer.group_size_min !== null || offer.group_size_max !== null)
  )
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["group_size_max"],
      message: "Obóz nie może mieć limitu grupy.",
    });
};

export const offerDetailRowSchema = offerDetailRowShape.superRefine((offer, ctx) => {
  validateOfferDetailRow(offer, ctx);
  for (const issue of getSectionIssues(offer.description, offer.offer_kind))
    ctx.addIssue({ ...issue, path: ["description", ...issue.path] });
});

export const adminPreviewOfferDetailRowSchema = offerDetailRowShape
  .extend({ status: z.enum(["draft", "published", "archived"]) })
  .superRefine(validateOfferDetailRow);

export const offerImageRowSchema = z.object({
  id: z.string().uuid(),
  offer_id: z.string().uuid(),
  storage_path: z.string().trim().min(1),
  alt_text: z.string().trim().min(1).max(180),
  category: z
    .enum(["gallery", "accommodation", "resort_map", "resort_gallery", "training_gallery"])
    .default("gallery"),
  show_in_story: z.boolean().default(false),
  position: z.number().int().nonnegative(),
});

export const publishedOfferSeoRowSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  updated_at: z.string().datetime({ offset: true }),
  offer_kind: z.enum(["trip", "day_camp"]).default("trip"),
});

export type OfferListRow = z.infer<typeof offerListRowSchema>;
export type OfferDetailRow = z.infer<typeof offerDetailRowSchema>;
export type AdminPreviewOfferDetailRow = z.infer<typeof adminPreviewOfferDetailRowSchema>;
export type OfferImageRow = z.infer<typeof offerImageRowSchema>;
