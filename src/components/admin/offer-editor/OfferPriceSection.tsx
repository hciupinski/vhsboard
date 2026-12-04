import { cn } from "@/lib/utils";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OfferRowActions } from "./OfferRowActions";
import { PRICE_NOTE_MAX_LENGTH } from "@/lib/offers/content-v2";
import { adminSelectClassName, Input, Textarea } from "@/components/admin/form-controls";
import { EditorField } from "./EditorField";
import { ListField } from "@/components/admin/ListField";
import { errorFor, fieldState } from "./editor-fields";
import type { DayCampContent, TripOfferContent, OfferKind } from "@/lib/offers/types";
type Content = DayCampContent | TripOfferContent;
type CommonProps = {
  content: Content;
  offerKind: OfferKind;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (content: Content) => void;
};
export function OfferPriceSection({ content, errors, disabled, onChange }: CommonProps) {
  const priceNote = content.priceNote ?? "";
  const noteError = errorFor(errors, "content.priceNote");
  const listChange = (field: "included" | "excluded", next: string[]) =>
    onChange({ ...content, [field]: next });
  return (
    <>
      <fieldset
        disabled={disabled}
        className="grid gap-4 border-b border-border/70 pb-5 sm:grid-cols-2"
      >
        <div className="min-w-0">
          <ListField
            reorderable
            disabled={disabled}
            label="W cenie"
            values={content.included}
            placeholder="Opieka instruktorów"
            error={errorFor(errors, "content.included")}
            onChange={(next) => listChange("included", next)}
          />
        </div>
        <div className="min-w-0">
          <ListField
            reorderable
            disabled={disabled}
            label="Poza ceną"
            values={content.excluded}
            placeholder="Dojazd na miejsce"
            error={errorFor(errors, "content.excluded")}
            onChange={(next) => listChange("excluded", next)}
          />
        </div>
      </fieldset>
      {(
        [
          ["mandatoryCosts", "Obowiązkowe dopłaty"],
          ["optionalCosts", "Opcje dodatkowe i rabaty"],
          ["refundableDeposits", "Kaucje zwrotne"],
        ] as const
      ).map(([field, label]) => {
        const items = content[field] ?? [];
        const update = (next: typeof items) => onChange({ ...content, [field]: next });
        return (
          <fieldset
            key={field}
            disabled={disabled}
            className="mt-5 min-w-0 border-b border-border/70 pb-5"
          >
            <legend className="mb-2 font-display text-xl tracking-wide">{label}</legend>
            {items.map((item, index) => {
              const path = `content.${field}.${index}`;
              const change = (patch: Partial<typeof item>) =>
                update(items.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
              const move = (offset: number) => {
                const next = [...items];
                [next[index], next[index + offset]] = [next[index + offset]!, next[index]!];
                update(next);
              };
              const nameError = errors[`${path}.name`];
              const amountError = errors[`${path}.amount`];
              const currencyError = errors[`${path}.currency`];
              const descriptionError = errors[`${path}.description`];
              return (
                <div
                  key={index}
                  className="min-w-0 space-y-1 border-b border-border/60 py-2 last:border-b-0"
                >
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,6.5rem)_5.25rem_auto]">
                    <div className="col-span-2 min-w-0 sm:col-span-1">
                      <EditorField
                        id={`${path}.name`}
                        label={`Nazwa ${index + 1}`}
                        error={nameError}
                        repeatedLabel={index > 0}
                      >
                        <Input
                          id={`${path}.name`}
                          value={item.name}
                          maxLength={120}
                          {...fieldState(errors, `${path}.name`, `${path}.name`)}
                          onChange={(event) => change({ name: event.target.value })}
                        />
                      </EditorField>
                    </div>
                    <EditorField
                      id={`${path}.amount`}
                      label={`Kwota ${index + 1}`}
                      error={amountError}
                      repeatedLabel={index > 0}
                    >
                      <Input
                        id={`${path}.amount`}
                        type="number"
                        step="0.01"
                        min={field === "optionalCosts" ? -500000 : 0}
                        max={500000}
                        value={Number.isFinite(item.amount) ? item.amount : ""}
                        {...fieldState(errors, `${path}.amount`, `${path}.amount`)}
                        onChange={(event) =>
                          change({
                            amount: event.target.value === "" ? NaN : event.target.valueAsNumber,
                          })
                        }
                      />
                    </EditorField>
                    <EditorField
                      id={`${path}.currency`}
                      label={`Waluta ${index + 1}`}
                      error={currencyError}
                      repeatedLabel={index > 0}
                    >
                      <select
                        id={`${path}.currency`}
                        className={adminSelectClassName}
                        value={item.currency}
                        {...fieldState(errors, `${path}.currency`, `${path}.currency`)}
                        onChange={(event) =>
                          change({ currency: event.target.value as typeof item.currency })
                        }
                      >
                        <option value="PLN">PLN</option>
                        <option value="EUR">EUR</option>
                      </select>
                    </EditorField>
                    <div
                      className={cn(
                        "col-span-2 justify-self-end sm:col-span-1",
                        index === 0 && "sm:mt-6",
                      )}
                    >
                      <OfferRowActions
                        moveUp={{
                          label: `Przesuń pozycję ${index + 1} w górę: ${label}`,
                          action: () => move(-1),
                          disabled: index === 0,
                        }}
                        moveDown={{
                          label: `Przesuń pozycję ${index + 1} w dół: ${label}`,
                          action: () => move(1),
                          disabled: index === items.length - 1,
                        }}
                        remove={{
                          label: `Usuń pozycję ${index + 1}: ${label}`,
                          action: () => update(items.filter((_, i) => i !== index)),
                        }}
                      />
                    </div>
                  </div>
                  <details open={descriptionError ? true : undefined} className="group">
                    <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1 rounded-sm text-sm font-medium text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                      <ChevronRight className="size-4 group-open:rotate-90" aria-hidden="true" />
                      {item.description ? "Opis pozycji" : "Dodaj opis"}
                    </summary>
                    <EditorField
                      id={`${path}.description`}
                      label={`Opis ${index + 1}`}
                      error={descriptionError}
                    >
                      <Textarea
                        id={`${path}.description`}
                        className="min-h-16"
                        value={item.description}
                        maxLength={5000}
                        {...fieldState(errors, `${path}.description`, `${path}.description`)}
                        onChange={(event) => change({ description: event.target.value })}
                      />
                    </EditorField>
                  </details>
                </div>
              );
            })}
            {errors[`content.${field}`] ? (
              <p role="alert" className="mb-2 text-sm text-destructive">
                {errors[`content.${field}`]}
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              disabled={items.length >= 30}
              onClick={() =>
                update([...items, { name: "", description: "", amount: 0, currency: "PLN" }])
              }
            >
              <Plus className="size-4" aria-hidden="true" />
              Dodaj: {label}
            </Button>
          </fieldset>
        );
      })}
      <div className="mt-5">
        <EditorField
          id="price-note"
          label="Uwagi do ceny"
          characterCount={{ value: priceNote, max: PRICE_NOTE_MAX_LENGTH }}
          error={noteError}
        >
          <Textarea
            id="price-note"
            value={priceNote}
            maxLength={PRICE_NOTE_MAX_LENGTH}
            disabled={disabled}
            aria-invalid={noteError ? true : undefined}
            aria-describedby={noteError ? "price-note-hint price-note-error" : "price-note-hint"}
            onChange={(event) => onChange({ ...content, priceNote: event.target.value })}
          />
        </EditorField>
        <p id="price-note-hint" className="mt-2 text-sm text-muted-foreground">
          Opcjonalny tekst widoczny pod listami „W cenie” i „Poza ceną” w publicznej ofercie.
        </p>
      </div>
    </>
  );
}
