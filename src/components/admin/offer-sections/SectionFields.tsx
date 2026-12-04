import { OFFER_LONG_TEXT_MAX_LENGTH } from "@/lib/offers/text-limits";
import { EditorField } from "@/components/admin/offer-editor/EditorField";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { adminSelectClassName, Input, Textarea } from "@/components/admin/form-controls";
import { OfferRowActions } from "@/components/admin/offer-editor/OfferRowActions";
import { OfferDisclosure } from "@/components/admin/offer-editor/OfferDisclosure";
import type { ExtraPrice } from "@/lib/offers/content-v2";
type Card = { id: string; title: string; description: string; price: ExtraPrice };
export function createSectionFields(errors: Record<string, string>, disabled: boolean) {
  const field = (
    path: string,
    label: string,
    value: string,
    change: (value: string) => void,
    max = 120,
    type = "text",
    repeatedLabel = false,
  ) => {
    const id = `offer-${path.replaceAll(".", "-")}`;
    const error = errors[`content.${path}`];
    const props = {
      id,
      value,
      maxLength: max,
      disabled,
      "aria-invalid": error ? (true as const) : undefined,
      "aria-describedby": error ? `${id}-error` : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change(event.target.value),
    };
    return (
      <EditorField
        id={id}
        label={label}
        characterCount={{ value, max }}
        error={error}
        repeatedLabel={repeatedLabel}
      >
        {max > 500 && type === "text" ? (
          <Textarea {...props} className="min-h-16" />
        ) : (
          <Input {...props} type={type} />
        )}
      </EditorField>
    );
  };
  const price = (value: ExtraPrice, change: (price: ExtraPrice) => void, path: string) => (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1">
        <span className="text-sm font-semibold">Informacja cenowa</span>
        <select
          className={adminSelectClassName}
          value={value.kind}
          onChange={(e) =>
            change({ ...value, kind: e.target.value as ExtraPrice["kind"], amount: 0 })
          }
        >
          <option value="included">W cenie wyjazdu</option>
          <option value="extra">Dopłata</option>
        </select>
      </label>
      {value.kind === "extra" ? (
        <>
          <label className="space-y-1">
            <span className="text-sm font-semibold">Dopłata (PLN)</span>
            <Input
              type="number"
              min={0}
              max={500000}
              step="0.01"
              value={value.amount}
              aria-invalid={errors[`content.${path}.amount`] ? true : undefined}
              aria-describedby={
                errors[`content.${path}.amount`] ? `offer-${path}-amount-error` : undefined
              }
              onChange={(e) => change({ ...value, amount: Number(e.target.value) })}
            />
            {errors[`content.${path}.amount`] ? (
              <p
                id={`offer-${path}-amount-error`}
                role="alert"
                className="text-sm text-destructive"
              >
                {errors[`content.${path}.amount`]}
              </p>
            ) : null}
          </label>
          {field(`${path}.unit`, "Jednostka ceny", value.unit, (unit) =>
            change({ ...value, unit }),
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.from}
              onChange={(e) => change({ ...value, from: e.target.checked })}
            />
            Pokaż „od” przed ceną
          </label>
        </>
      ) : null}
    </div>
  );
  const cards = <T extends Card>(
    items: T[],
    change: (items: T[]) => void,
    create: () => T,
    path: string,
    max: number,
    extras?: (item: T, change: (item: T) => void, index: number) => ReactNode,
  ) => (
    <div className="space-y-3">
      {items.map((item, index) => {
        const update = (next: T) => change(items.map((entry, i) => (i === index ? next : entry)));
        const move = (offset: number) => {
          const next = [...items];
          [next[index], next[index + offset]] = [next[index + offset]!, next[index]!];
          change(next);
        };
        const title = item.title || `Karta ${index + 1}`;
        const collapsible = path.startsWith("insurance.");
        const hasErrors = Object.keys(errors).some((key) =>
          key.startsWith(`content.${path}.${index}.`),
        );
        const fields = (
          <fieldset disabled={disabled} className="min-w-0 space-y-3 p-3 sm:p-4">
            <legend className="sr-only">{title}</legend>
            {field(`${path}.${index}.title`, "Nagłówek karty w ofercie", item.title, (title) =>
              update({ ...item, title }),
            )}
            {field(
              `${path}.${index}.description`,
              "Opis karty w ofercie",
              item.description,
              (description) => update({ ...item, description }),
              OFFER_LONG_TEXT_MAX_LENGTH,
            )}
            {price(item.price, (price) => update({ ...item, price }), `${path}.${index}.price`)}
            {extras?.(item, update, index)}
            <OfferRowActions
              moveUp={{
                label: `Przesuń wyżej: ${title}`,
                action: () => move(-1),
                disabled: index === 0,
              }}
              moveDown={{
                label: `Przesuń niżej: ${title}`,
                action: () => move(1),
                disabled: index === items.length - 1,
              }}
              remove={{
                label: `Usuń kartę: ${title}`,
                action: () => change(items.filter((_, i) => i !== index)),
              }}
            />
          </fieldset>
        );
        return collapsible ? (
          <OfferDisclosure
            key={item.id}
            title={title}
            initiallyOpen={index === 0 || !item.title}
            hasError={hasErrors}
          >
            {fields}
          </OfferDisclosure>
        ) : (
          <div key={item.id} className="min-w-0 rounded-xl border border-border/70">
            <p className="px-3 pt-3 text-sm font-semibold sm:px-4">{title}</p>
            {fields}
          </div>
        );
      })}
      {errors[`content.${path}`] ? (
        <p role="alert" className="text-destructive">
          {errors[`content.${path}`]}
        </p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        disabled={items.length >= max}
        onClick={() => change([...items, create()])}
      >
        Dodaj kartę ({items.length}/{max})
      </Button>
    </div>
  );
  return { field, price, cards };
}
