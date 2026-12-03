import { OFFER_LONG_TEXT_MAX_LENGTH } from "@/lib/offers/text-limits";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { OfferImage } from "@/lib/offers/types";
import { Input } from "@/components/admin/form-controls";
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
}: {
  content: Content;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (content: Content) => void;
  imageManager?: ReactNode | undefined;
  offerId?: string | undefined;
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
            errors={errors}
            content={content}
            onChange={onChange}
            disabled={disabled}
            offerId={offerId}
          />
          {imageError ? (
            <p className="text-sm font-medium text-destructive" role="alert">
              {imageError}
            </p>
          ) : null}
          {imageManager ?? (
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
      className="space-y-6 rounded-2xl border border-border/70 bg-background p-6"
    >
      <div className="flex items-center justify-between gap-4">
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
            className="min-h-32"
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
  errors,
}: {
  content: Content;
  onChange: (content: Content) => void;
  disabled: boolean;
  offerId?: string | undefined;
  errors: Record<string, string>;
}) {
  const accommodation = content.accommodation!;
  const houses = accommodation.houses ?? [];
  const surcharges = accommodation.surcharges ?? [];
  const [images, setImages] = useState<OfferImage[]>([]);
  const [error, setError] = useState("");
  const refresh = useCallback(() => {
    if (!offerId) return;
    void import("@/lib/images/repository")
      .then(({ listOfferImages }) => listOfferImages(offerId))
      .then((rows) => {
        setImages(rows.filter((image) => image.category === "accommodation"));
        setError("");
      })
      .catch(() => setError("Nie udało się odczytać zdjęć zakwaterowania."));
  }, [offerId]);
  useEffect(() => {
    refresh();
  }, [refresh]);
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
    <fieldset disabled={disabled} className="space-y-5 rounded-2xl border bg-background p-6">
      <h3 className="font-display text-xl">Obiekty zakwaterowania</h3>
      <p className="text-sm text-muted-foreground">
        Dodaj zdjęcia poniżej, a następnie przypisz je do obiektów.
      </p>
      {offerId ? (
        <Button type="button" variant="outline" onClick={refresh}>
          Odśwież zdjęcia
        </Button>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      {Object.entries(errors)
        .filter(
          ([path]) =>
            path.startsWith("content.accommodation.houses") ||
            path.startsWith("content.accommodation.surcharges"),
        )
        .map(([path, message]) => (
          <p key={path} role="alert" className="text-sm font-medium text-destructive">
            {message}
          </p>
        ))}
      {houses.map((house, index) => (
        <section key={house.id} className="space-y-3 rounded-xl border p-4">
          <h4 className="font-semibold">Obiekt {index + 1}</h4>
          <Label htmlFor={`house-name-${house.id}`}>Nazwa obiektu</Label>
          <Input
            id={`house-name-${house.id}`}
            value={house.name}
            maxLength={120}
            onChange={(event) => updateHouse(index, { name: event.target.value })}
          />
          <Label htmlFor={`house-description-${house.id}`}>Opis obiektu</Label>
          <Textarea
            id={`house-description-${house.id}`}
            value={house.description}
            maxLength={OFFER_LONG_TEXT_MAX_LENGTH}
            onChange={(event) => updateHouse(index, { description: event.target.value })}
          />
          <fieldset>
            <legend>Zdjęcia obiektu</legend>
            {images.map((image) => (
              <label key={image.id} className="flex gap-2">
                <input
                  type="checkbox"
                  checked={house.imageIds.includes(image.id)}
                  disabled={houses.some(
                    (other) => other.id !== house.id && other.imageIds.includes(image.id),
                  )}
                  onChange={(event) =>
                    updateHouse(index, {
                      imageIds: event.target.checked
                        ? [...house.imageIds, image.id]
                        : house.imageIds.filter((id) => id !== image.id),
                    })
                  }
                />
                {image.alt}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              Przesuń obiekt w górę
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={index === houses.length - 1}
              onClick={() => move(index, 1)}
            >
              Przesuń obiekt w dół
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                update({
                  houses: houses.filter((_, i) => i !== index),
                  surcharges: surcharges.filter((item) => item.houseId !== house.id),
                })
              }
            >
              {surcharges.some((item) => item.houseId === house.id)
                ? "Usuń obiekt i jego dopłaty"
                : "Usuń obiekt"}
            </Button>
          </div>
        </section>
      ))}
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
          <h3 className="font-display text-xl">Dopłaty</h3>
          {surcharges.map((item, index) => (
            <section key={item.id} className="space-y-3 rounded-xl border p-4">
              <Label htmlFor={`surcharge-house-${item.id}`}>Obiekt dopłaty</Label>
              <select
                id={`surcharge-house-${item.id}`}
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
