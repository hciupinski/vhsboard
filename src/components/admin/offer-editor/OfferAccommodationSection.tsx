import { OFFER_LONG_TEXT_MAX_LENGTH } from "@/lib/offers/text-limits";
import { useEffect, useState, type ReactNode } from "react";
import type { OfferImage } from "@/lib/offers/types";
import { adminSelectClassName, Input } from "@/components/admin/form-controls";
import { ImageIcon } from "lucide-react";
import { OfferDisclosure } from "./OfferDisclosure";
import { OfferRowActions } from "./OfferRowActions";
import { Button } from "@/components/ui/button";
import type { DayCampContent, TripOfferContent } from "@/lib/offers/types";
import { sectionIsEnabled } from "@/lib/offers/content-v2";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/admin/form-controls";
import { EditorField as Field } from "./EditorField";
import { errorFor } from "./editor-fields";
type Content = DayCampContent | TripOfferContent;
export function OfferAccommodationSection({
  content,
  errors,
  disabled,
  onChange,
  imageManager,
  offerId,
  imageRevision = 0,
}: {
  content: Content;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (content: Content) => void;
  imageManager?: ReactNode | undefined;
  offerId?: string | undefined;
  imageRevision?: number | undefined;
}) {
  const enabled = sectionIsEnabled(content.accommodation);
  const imageError = errors["content.accommodation.images"];
  return (
    <>
      <AccommodationEditor
        content={content}
        errors={errors}
        disabled={disabled}
        onChange={onChange}
      />
      {enabled ? (
        <>
          <AccommodationHouses
            key={offerId ?? "new"}
            errors={errors}
            content={content}
            onChange={onChange}
            disabled={disabled}
            offerId={offerId}
            imageRevision={imageRevision}
            hasImageManager={Boolean(imageManager)}
          />
          {imageError ? (
            <p className="text-sm font-medium text-destructive" role="alert">
              {imageError}
            </p>
          ) : null}
          {imageManager ? (
            <div
              id="accommodation-gallery"
              tabIndex={-1}
              className="scroll-mt-44 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {imageManager}
            </div>
          ) : (
            <section className="rounded-2xl border border-border/70 bg-background p-6">
              <p className="text-sm text-muted-foreground">
                Najpierw zapisz szkic, aby dodać zdjęcia zakwaterowania.
              </p>
            </section>
          )}
        </>
      ) : null}
    </>
  );
}

function AccommodationEditor({
  content,
  errors,
  disabled,
  onChange,
}: {
  content: TripOfferContent | DayCampContent;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (content: TripOfferContent | DayCampContent) => void;
}) {
  const enabled = sectionIsEnabled(content.accommodation);
  const description = content.accommodation?.description ?? "";
  const error = errorFor(errors, "content.accommodation.description");

  return (
    <fieldset
      disabled={disabled}
      className="min-w-0 space-y-4 rounded-xl border border-border/70 bg-background p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl tracking-wide">Zakwaterowanie</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Opcjonalna sekcja z opisem miejsca noclegu i osobną galerią zdjęć.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Label htmlFor="accommodation-enabled">Włącz sekcję</Label>
          <Switch
            id="accommodation-enabled"
            checked={enabled}
            disabled={disabled}
            onCheckedChange={(checked) =>
              onChange({
                ...content,
                accommodation: { ...content.accommodation, description, enabled: checked },
              })
            }
          />
        </div>
      </div>
      {enabled ? (
        <Field
          id="accommodation-description"
          label="Opis zakwaterowania"
          characterCount={{ value: description, max: OFFER_LONG_TEXT_MAX_LENGTH }}
          error={error}
        >
          <Textarea
            id="accommodation-description"
            value={description}
            maxLength={OFFER_LONG_TEXT_MAX_LENGTH}
            className="min-h-20"
            {...(error
              ? { "aria-invalid": true, "aria-describedby": "accommodation-description-error" }
              : {})}
            onChange={(event) =>
              onChange({
                ...content,
                accommodation: { ...content.accommodation, description: event.target.value },
              })
            }
          />
        </Field>
      ) : (
        <p className="text-sm text-muted-foreground">
          Sekcja jest wyłączona i nie będzie widoczna na stronie oferty.
        </p>
      )}
    </fieldset>
  );
}

function AccommodationHouses({
  content,
  onChange,
  disabled,
  offerId,
  imageRevision,
  hasImageManager,
  errors,
}: {
  content: Content;
  onChange: (content: Content) => void;
  disabled: boolean;
  offerId?: string | undefined;
  imageRevision: number;
  hasImageManager: boolean;
  errors: Record<string, string>;
}) {
  const accommodation = content.accommodation!;
  const houses = accommodation.houses ?? [];
  const surcharges = accommodation.surcharges ?? [];
  const [images, setImages] = useState<OfferImage[]>([]);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(offerId));
  useEffect(() => {
    if (!offerId) return;
    let current = true;
    void import("@/lib/images/repository")
      .then(({ listOfferImages }) => listOfferImages(offerId))
      .then((rows) => {
        if (!current) return;
        setImages(
          rows
            .filter((image) => image.category === "accommodation")
            .sort((a, b) => a.position - b.position),
        );
        setError("");
      })
      .catch(() => {
        if (current) setError("Nie udało się odczytać zdjęć zakwaterowania.");
      })
      .finally(() => {
        if (current) setIsLoading(false);
      });
    return () => {
      current = false;
    };
  }, [offerId, imageRevision, retry]);
  const availableImageIds = new Set(images.map((image) => image.id));
  const update = (patch: Partial<NonNullable<Content["accommodation"]>>) =>
    onChange({ ...content, accommodation: { ...accommodation, ...patch } });
  const updateHouse = (index: number, patch: Partial<(typeof houses)[number]>) =>
    update({ houses: houses.map((house, i) => (i === index ? { ...house, ...patch } : house)) });
  const move = (index: number, delta: number) => {
    const next = [...houses];
    const other = index + delta;
    if (other < 0 || other >= next.length) return;
    [next[index], next[other]] = [next[other]!, next[index]!];
    update({ houses: next });
  };
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3">
      <legend className="mb-2 font-display text-xl tracking-wide">Obiekty zakwaterowania</legend>
      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Ładowanie zdjęć zakwaterowania…
        </p>
      ) : null}
      {error ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setError("");
              setIsLoading(true);
              setRetry((attempt) => attempt + 1);
            }}
          >
            Spróbuj ponownie
          </Button>
        </div>
      ) : null}
      {Object.entries(errors)
        .filter(
          ([path]) =>
            (path.startsWith("content.accommodation.houses") &&
              !/\.(name|description|imageIds)$/.test(path)) ||
            path.startsWith("content.accommodation.surcharges"),
        )
        .map(([path, message]) => (
          <p key={path} role="alert" className="text-sm font-medium text-destructive">
            {message}
          </p>
        ))}
      {houses.map((house, index) => {
        const name = house.name || `Obiekt ${index + 1}`;
        const path = `content.accommodation.houses.${index}`;
        const nameError = errors[`${path}.name`];
        const descriptionError = errors[`${path}.description`];
        const photoError = errors[`${path}.imageIds`];
        const missingImageCount =
          offerId && !isLoading && !error
            ? house.imageIds.filter((id) => !availableImageIds.has(id)).length
            : 0;
        const hasErrors = Object.keys(errors).some((key) => key.startsWith(`${path}.`));
        return (
          <OfferDisclosure
            key={house.id}
            title={name}
            initiallyOpen={index === 0 || !house.name}
            hasError={hasErrors}
            summary={
              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                Zdjęcia: {house.imageIds.length}
              </span>
            }
          >
            <div className="min-w-0 space-y-3 p-3 sm:p-4">
              <Field id={`house-name-${house.id}`} label="Nazwa obiektu" error={nameError}>
                <Input
                  id={`house-name-${house.id}`}
                  value={house.name}
                  maxLength={120}
                  aria-invalid={nameError ? true : undefined}
                  aria-describedby={nameError ? `house-name-${house.id}-error` : undefined}
                  onChange={(event) => updateHouse(index, { name: event.target.value })}
                />
              </Field>
              <Field
                id={`house-description-${house.id}`}
                label="Opis obiektu"
                error={descriptionError}
              >
                <Textarea
                  id={`house-description-${house.id}`}
                  value={house.description}
                  maxLength={OFFER_LONG_TEXT_MAX_LENGTH}
                  aria-invalid={descriptionError ? true : undefined}
                  aria-describedby={
                    descriptionError ? `house-description-${house.id}-error` : undefined
                  }
                  onChange={(event) => updateHouse(index, { description: event.target.value })}
                />
              </Field>
              <fieldset
                className="min-w-0"
                aria-describedby={photoError ? `house-images-${house.id}-error` : undefined}
              >
                <legend className="mb-2 text-sm font-semibold">Zdjęcia obiektu</legend>
                {!images.length && !isLoading && !error ? (
                  <p className="text-sm text-muted-foreground">Brak zdjęć do wyboru.</p>
                ) : null}
                <div className="grid gap-2 sm:grid-cols-2">
                  {images.map((image) => {
                    const assignedTo = houses.find(
                      (other) => other.id !== house.id && other.imageIds.includes(image.id),
                    );
                    const isSelected = house.imageIds.includes(image.id);
                    return (
                      <label
                        key={image.id}
                        className="flex min-h-12 min-w-0 items-center gap-2 rounded-lg border border-border/70 px-2 py-1.5 has-checked:border-primary has-checked:bg-primary/5"
                      >
                        <input
                          type="checkbox"
                          aria-label={image.alt}
                          aria-invalid={photoError && !assignedTo ? true : undefined}
                          aria-describedby={
                            photoError && !assignedTo ? `house-images-${house.id}-error` : undefined
                          }
                          className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-ring"
                          checked={isSelected}
                          disabled={Boolean(assignedTo)}
                          onChange={(event) =>
                            updateHouse(index, {
                              imageIds: event.target.checked
                                ? [...house.imageIds, image.id]
                                : house.imageIds.filter((id) => id !== image.id),
                            })
                          }
                        />
                        {image.signedUrl ? (
                          <img
                            src={image.signedUrl}
                            alt=""
                            loading="lazy"
                            className="size-9 shrink-0 rounded object-cover"
                          />
                        ) : (
                          <ImageIcon
                            className="size-5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )}
                        <span className="min-w-0 wrap-break-word text-sm">
                          {image.alt}
                          {assignedTo ? (
                            <span className="block text-xs text-muted-foreground">
                              Przypisano do: {assignedTo.name || "Obiekt bez nazwy"}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {missingImageCount > 0 ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-sm text-destructive">
                      Brak w galerii zdjęć przypisanych do tego obiektu ({missingImageCount}).
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateHouse(index, {
                          imageIds: house.imageIds.filter((id) => availableImageIds.has(id)),
                        })
                      }
                    >
                      {missingImageCount === 1
                        ? "Usuń przypisanie brakującego zdjęcia"
                        : "Usuń przypisania brakujących zdjęć"}
                    </Button>
                  </div>
                ) : null}
                {photoError ? (
                  <p
                    id={`house-images-${house.id}-error`}
                    role="alert"
                    className="mt-2 text-sm text-destructive"
                  >
                    {photoError}
                  </p>
                ) : null}
                {hasImageManager && !disabled ? (
                  <a
                    href="#accommodation-gallery"
                    className="mt-2 inline-flex min-h-9 items-center rounded-sm text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Przejdź do dodawania zdjęć
                  </a>
                ) : null}
              </fieldset>
              <OfferRowActions
                moveUp={{
                  label: `Przesuń obiekt w górę: ${name}`,
                  action: () => move(index, -1),
                  disabled: index === 0,
                }}
                moveDown={{
                  label: `Przesuń obiekt w dół: ${name}`,
                  action: () => move(index, 1),
                  disabled: index === houses.length - 1,
                }}
                remove={{
                  label: surcharges.some((item) => item.houseId === house.id)
                    ? `Usuń obiekt i jego dopłaty: ${name}`
                    : `Usuń obiekt: ${name}`,
                  action: () =>
                    update({
                      houses: houses.filter((_, i) => i !== index),
                      surcharges: surcharges.filter((item) => item.houseId !== house.id),
                    }),
                }}
              />
            </div>
          </OfferDisclosure>
        );
      })}
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          update({
            houses: [
              ...houses,
              { id: crypto.randomUUID(), name: "", description: "", imageIds: [] },
            ],
            surcharges,
          })
        }
      >
        Dodaj obiekt
      </Button>
      {houses.length ? (
        <>
          <h3 className="mt-5 border-t border-border/70 pt-4 font-display text-xl">
            Dopłaty za zakwaterowanie
          </h3>
          {surcharges.map((item, index) => (
            <section key={item.id} className="space-y-2 border-b border-border/70 pb-3">
              <Label htmlFor={`surcharge-house-${item.id}`}>Obiekt dopłaty</Label>
              <select
                id={`surcharge-house-${item.id}`}
                className={adminSelectClassName}
                value={item.houseId}
                onChange={(event) =>
                  update({
                    surcharges: surcharges.map((x, i) =>
                      i === index ? { ...x, houseId: event.target.value } : x,
                    ),
                  })
                }
              >
                {houses.map((house) => (
                  <option key={house.id} value={house.id}>
                    {house.name || "Obiekt bez nazwy"}
                  </option>
                ))}
              </select>
              <Label htmlFor={`surcharge-description-${item.id}`}>Informacja o dopłacie</Label>
              <Textarea
                id={`surcharge-description-${item.id}`}
                value={item.description}
                onChange={(event) =>
                  update({
                    surcharges: surcharges.map((x, i) =>
                      i === index ? { ...x, description: event.target.value } : x,
                    ),
                  })
                }
              />
              <Label htmlFor={`surcharge-condition-${item.id}`}>Warunek dopłaty</Label>
              <Textarea
                id={`surcharge-condition-${item.id}`}
                value={item.condition}
                onChange={(event) =>
                  update({
                    surcharges: surcharges.map((x, i) =>
                      i === index ? { ...x, condition: event.target.value } : x,
                    ),
                  })
                }
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => update({ surcharges: surcharges.filter((_, i) => i !== index) })}
              >
                Usuń dopłatę
              </Button>
            </section>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              update({
                surcharges: [
                  ...surcharges,
                  {
                    id: crypto.randomUUID(),
                    houseId: houses[0]!.id,
                    description: "",
                    condition: "",
                  },
                ],
              })
            }
          >
            Dodaj dopłatę
          </Button>
        </>
      ) : null}
    </fieldset>
  );
}
