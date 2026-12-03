import { Check, X } from "lucide-react";
import { PRICE_NOTE_MAX_LENGTH } from "@/lib/offers/content-v2";
import { Input, Textarea } from "@/components/admin/form-controls";
import { EditorField } from "./EditorField";
import { ListField } from "@/components/admin/ListField";
import { errorFor } from "./editor-fields";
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
        className="grid gap-6 rounded-2xl border border-border/70 bg-background p-6 md:grid-cols-2"
      >
        <div className="rounded-xl bg-secondary/40 p-4">
          <p className="mb-3 flex items-center gap-2 font-display text-lg tracking-wide">
            <Check className="size-4 text-primary" /> Co jest w cenie
          </p>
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
        <div className="rounded-xl bg-muted p-4">
          <p className="mb-3 flex items-center gap-2 font-display text-lg tracking-wide">
            <X className="size-4 text-muted-foreground" /> Poza ceną
          </p>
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
            className="mt-4 rounded-2xl border bg-background p-6"
          >
            <legend className="font-display text-xl">{label}</legend>
            {items.map((item, index) => (
              <div key={index} className="mb-4 grid gap-3 rounded-xl bg-muted p-4">
                <label>
                  Nazwa {index + 1}
                  <Input
                    value={item.name}
                    maxLength={120}
                    onChange={(e) =>
                      update(
                        items.map((v, i) => (i === index ? { ...v, name: e.target.value } : v)),
                      )
                    }
                  />
                </label>
                <label>
                  Opis {index + 1}
                  <Textarea
                    value={item.description}
                    maxLength={5000}
                    onChange={(e) =>
                      update(
                        items.map((v, i) =>
                          i === index ? { ...v, description: e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Kwota {index + 1}
                  <Input
                    type="number"
                    step="0.01"
                    min={field === "optionalCosts" ? -500000 : 0}
                    max={500000}
                    value={Number.isFinite(item.amount) ? item.amount : ""}
                    onChange={(e) =>
                      update(
                        items.map((v, i) =>
                          i === index
                            ? { ...v, amount: e.target.value === "" ? NaN : e.target.valueAsNumber }
                            : v,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Waluta {index + 1}
                  <select
                    className="ml-2 rounded border bg-background p-2"
                    value={item.currency}
                    onChange={(e) =>
                      update(
                        items.map((v, i) =>
                          i === index ? { ...v, currency: e.target.value as "PLN" | "EUR" } : v,
                        ),
                      )
                    }
                  >
                    <option value="PLN">PLN</option>
                    <option value="EUR">EUR</option>
                  </select>
                </label>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    aria-label={`Przesuń pozycję ${index + 1} w górę: ${label}`}
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...items];
                      [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                      update(next);
                    }}
                  >
                    Przesuń w górę
                  </button>
                  <button
                    type="button"
                    aria-label={`Przesuń pozycję ${index + 1} w dół: ${label}`}
                    disabled={index === items.length - 1}
                    onClick={() => {
                      const next = [...items];
                      [next[index], next[index + 1]] = [next[index + 1]!, next[index]!];
                      update(next);
                    }}
                  >
                    Przesuń w dół
                  </button>
                  <button
                    type="button"
                    aria-label={`Usuń pozycję ${index + 1}: ${label}`}
                    onClick={() => update(items.filter((_, i) => i !== index))}
                  >
                    Usuń
                  </button>
                </div>
                {Object.entries(errors)
                  .filter(([key]) => key.startsWith(`content.${field}.${index}`))
                  .map(([key, message]) => (
                    <p key={key} className="text-destructive">
                      {message}
                    </p>
                  ))}
              </div>
            ))}
            <button
              type="button"
              className="font-semibold text-primary underline"
              disabled={items.length >= 30}
              onClick={() =>
                update([...items, { name: "", description: "", amount: 0, currency: "PLN" }])
              }
            >
              Dodaj: {label}
            </button>
          </fieldset>
        );
      })}
      <div className="mt-4 rounded-2xl border border-border/70 bg-background p-6">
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
      <label className="mt-4 flex items-center gap-3 rounded-2xl border border-border/70 bg-background p-6">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={content.showRentalLink ?? false}
          disabled={disabled}
          onChange={(event) => onChange({ ...content, showRentalLink: event.target.checked })}
        />
        Pokaż link do wypożyczalni snowboardów
      </label>
    </>
  );
}
