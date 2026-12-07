import { OFFER_LONG_TEXT_MAX_LENGTH } from "@/lib/offers/text-limits";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { createSectionFields } from "./SectionFields";
import { errorFor } from "../offer-editor/editor-fields";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  createOptionalSection,
  emptyPrice,
  getTransportTypes,
  hasOrganizedTransport,
  transportLabels,
  type TransportType,
  TRANSPORT_DESCRIPTION_MAX_LENGTH,
  sectionIsEnabled,
  type OptionalSectionKey,
} from "@/lib/offers/content-v2";
import type { OfferContent } from "@/lib/offers/types";

const names = {
  accommodation: "Zakwaterowanie",
  resort: "Resort",
  training: "Szkolenia",
  transport: "Transport",
  insurance: "Ubezpieczenie",
};
type Props = {
  sectionKey: Exclude<OptionalSectionKey, "accommodation">;
  content: OfferContent;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (content: OfferContent) => void;
  mapManager?: ReactNode;
  resortImageManager?: ReactNode;
  trainingImageManager?: ReactNode | undefined;
};
export function OptionalSectionsEditor({
  sectionKey,
  content,
  errors,
  disabled,
  onChange,
  mapManager,
  resortImageManager,
  trainingImageManager,
}: Props) {
  const value = content[sectionKey];
  const enabled = sectionIsEnabled(value);
  const disabledError = enabled ? undefined : errorFor(errors, `content.${sectionKey}`);
  const { field, cards } = createSectionFields(errors, disabled);
  const baseCard = () => ({
    id: crypto.randomUUID(),
    title: "",
    description: "",
    price: emptyPrice(),
  });
  const resort = content.resort;
  const training = content.training;
  const transport = content.transport;
  const selectedTypes = transport ? getTransportTypes(transport) : [];
  const transportError = errors["content.transport.types"];
  const insurance = content.insurance;
  return (
    <fieldset
      disabled={disabled}
      className="min-w-0 space-y-4 rounded-xl border border-border/70 bg-background p-4 sm:p-5"
    >
      <legend className="px-2 font-display text-2xl">{names[sectionKey]}</legend>
      <div className="flex items-center gap-3">
        <Switch
          id={`${sectionKey}-enabled`}
          checked={enabled}
          onCheckedChange={(checked) =>
            onChange({
              ...content,
              [sectionKey]: { ...(value ?? createOptionalSection(sectionKey)), enabled: checked },
            })
          }
        />
        <label htmlFor={`${sectionKey}-enabled`}>Pokaż sekcję w ofercie</label>
      </div>
      {!enabled ? (
        <>
          <p className="text-sm text-muted-foreground">
            Sekcja jest wyłączona. Zapisana treść zostanie zachowana.
          </p>
          {disabledError ? (
            <p className="text-sm text-destructive" role="alert">
              Włącz sekcję, aby poprawić dane przed zapisaniem. {disabledError}
            </p>
          ) : null}
        </>
      ) : (
        <>
          {resort && sectionKey === "resort" ? (
            <>
              {field("resort.name", "Resort → Nazwa miejsca", resort.name, (name) =>
                onChange({ ...content, resort: { ...resort, name } }),
              )}
              {field(
                "resort.description",
                "Resort → Opis miejsca",
                resort.description,
                (description) => onChange({ ...content, resort: { ...resort, description } }),
                OFFER_LONG_TEXT_MAX_LENGTH,
              )}
              {field(
                "resort.mapUrl",
                "Resort → Link do oficjalnej mapy (opcjonalnie)",
                resort.mapUrl,
                (mapUrl) => onChange({ ...content, resort: { ...resort, mapUrl } }),
                2048,
                "url",
              )}
              {resortImageManager}
              {mapManager}
            </>
          ) : null}
          {training && sectionKey === "training" ? (
            <>
              {field(
                "training.description",
                "Szkolenia → Wstęp",
                training.description,
                (description) => onChange({ ...content, training: { ...training, description } }),
                OFFER_LONG_TEXT_MAX_LENGTH,
              )}
              <h3 className="font-semibold">Szkolenia → Bloki szkolenia (opcjonalne)</h3>
              {cards(
                training.items,
                (items) => onChange({ ...content, training: { ...training, items } }),
                () => ({ ...baseCard(), level: "", scope: "" }),
                "training.items",
                12,
                (item, update, i) => (
                  <>
                    {field(`training.items.${i}.level`, "Dla kogo / poziom", item.level, (level) =>
                      update({ ...item, level }),
                    )}
                    {field(
                      `training.items.${i}.scope`,
                      "Zakres / liczba zajęć",
                      item.scope,
                      (scope) => update({ ...item, scope }),
                      OFFER_LONG_TEXT_MAX_LENGTH,
                    )}
                  </>
                ),
              )}
              {trainingImageManager}
            </>
          ) : null}
          {transport && sectionKey === "transport" ? (
            <>
              <fieldset
                className="space-y-2"
                aria-describedby={transportError ? "transport-types-error" : undefined}
              >
                <legend className="text-sm font-medium">Transport → Rodzaje transportu</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(Object.keys(transportLabels) as TransportType[]).map((type) => (
                    <label
                      key={type}
                      className="flex min-h-11 items-center gap-3 rounded-md border bg-card px-3"
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={selectedTypes.includes(type)}
                        onChange={(event) => {
                          const types = event.target.checked
                            ? [...selectedTypes, type]
                            : selectedTypes.filter((selected) => selected !== type);
                          const next = { ...transport, types };
                          delete next.type;
                          onChange({ ...content, transport: next });
                        }}
                      />
                      {transportLabels[type]}
                    </label>
                  ))}
                </div>
                {transportError ? (
                  <p id="transport-types-error" role="alert" className="text-destructive">
                    {transportError}
                  </p>
                ) : null}
              </fieldset>
              {selectedTypes.includes("other")
                ? field(
                    "transport.customType",
                    "Własna nazwa transportu",
                    transport.customType ?? "",
                    (customType) =>
                      onChange({ ...content, transport: { ...transport, customType } }),
                  )
                : null}
              {field(
                "transport.description",
                "Transport → Opis organizacyjny",
                transport.description,
                (description) => onChange({ ...content, transport: { ...transport, description } }),
                OFFER_LONG_TEXT_MAX_LENGTH,
              )}
              <p className="text-sm text-muted-foreground">
                Wpisz wspólny opis lub osobny opis każdej wybranej opcji.
              </p>
              {selectedTypes.map((type) => (
                <div key={type}>
                  {field(
                    `transport.modeDescriptions.${type}`,
                    `Transport → ${type === "other" ? transport.customType || transportLabels.other : transportLabels[type]}`,
                    transport.modeDescriptions?.[type] ?? "",
                    (description) =>
                      onChange({
                        ...content,
                        transport: {
                          ...transport,
                          modeDescriptions: { ...transport.modeDescriptions, [type]: description },
                        },
                      }),
                    TRANSPORT_DESCRIPTION_MAX_LENGTH,
                  )}
                </div>
              ))}
              {hasOrganizedTransport(transport)
                ? transport.journeys.map((journey, i) => {
                    const term =
                      "terms" in content
                        ? content.terms.find((t) => t.id === journey.termId)
                        : undefined;
                    const change = (next: typeof journey) =>
                      onChange({
                        ...content,
                        transport: {
                          ...transport,
                          journeys: transport.journeys.map((j, index) => (index === i ? next : j)),
                        },
                      });
                    return (
                      <fieldset
                        key={journey.termId ?? "trip"}
                        className="space-y-4 rounded-xl border p-4"
                      >
                        <legend>
                          {term ? `Transport → ${term.label}` : "Transport → Wyjazd i powrót"}
                        </legend>
                        <p className="text-sm text-muted-foreground">
                          Godziny lokalne organizatora. Godzinę możesz podać później.
                        </p>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {field(
                            `transport.journeys.${i}.departureDate`,
                            "Data wyjazdu",
                            journey.departureDate,
                            (departureDate) => change({ ...journey, departureDate }),
                            10,
                            "date",
                          )}
                          {field(
                            `transport.journeys.${i}.departureTime`,
                            "Godzina wyjazdu (opcjonalna)",
                            journey.departureTime,
                            (departureTime) => change({ ...journey, departureTime }),
                            5,
                            "time",
                          )}
                          {field(
                            `transport.journeys.${i}.departurePlace`,
                            "Miejsce zbiórki",
                            journey.departurePlace,
                            (departurePlace) => change({ ...journey, departurePlace }),
                          )}
                          {field(
                            `transport.journeys.${i}.returnDate`,
                            "Data powrotu",
                            journey.returnDate,
                            (returnDate) => change({ ...journey, returnDate }),
                            10,
                            "date",
                          )}
                          {field(
                            `transport.journeys.${i}.returnTime`,
                            "Godzina powrotu (opcjonalna)",
                            journey.returnTime,
                            (returnTime) => change({ ...journey, returnTime }),
                            5,
                            "time",
                          )}
                          {field(
                            `transport.journeys.${i}.returnPlace`,
                            "Miejsce powrotu",
                            journey.returnPlace,
                            (returnPlace) => change({ ...journey, returnPlace }),
                          )}
                        </div>
                        {field(
                          `transport.journeys.${i}.note`,
                          "Dodatkowe informacje o godzinach",
                          journey.note,
                          (note) => change({ ...journey, note }),
                          OFFER_LONG_TEXT_MAX_LENGTH,
                        )}
                      </fieldset>
                    );
                  })
                : null}
              {errors["content.transport.journeys"] ? (
                <p role="alert" className="text-destructive">
                  {errors["content.transport.journeys"]}
                </p>
              ) : null}
            </>
          ) : null}
          {insurance && sectionKey === "insurance" ? (
            <>
              {field(
                "insurance.description",
                "Wstęp do ubezpieczenia",
                insurance.description,
                (description) => onChange({ ...content, insurance: { ...insurance, description } }),
                OFFER_LONG_TEXT_MAX_LENGTH,
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {field(
                  "insurance.provider",
                  "Nazwa ubezpieczyciela (opcjonalna)",
                  insurance.provider,
                  (provider) => onChange({ ...content, insurance: { ...insurance, provider } }),
                )}
                {field(
                  "insurance.informationUrl",
                  "Link do warunków (opcjonalny)",
                  insurance.informationUrl,
                  (informationUrl) =>
                    onChange({ ...content, insurance: { ...insurance, informationUrl } }),
                  2048,
                  "url",
                )}
              </div>
              <h3 className="font-display text-xl tracking-wide">Pakiety ubezpieczenia</h3>
              {cards(
                insurance.packages,
                (packages) => onChange({ ...content, insurance: { ...insurance, packages } }),
                () => ({ ...baseCard(), risks: [] }),
                "insurance.packages",
                6,
                (item, update, index) => (
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold">Zakres ochrony</h4>
                    {item.risks.map((risk, i) => (
                      <div
                        key={risk.id}
                        className="grid min-w-0 gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                      >
                        {field(
                          `insurance.packages.${index}.risks.${i}.label`,
                          "Rodzaj ochrony",
                          risk.label,
                          (label) =>
                            update({
                              ...item,
                              risks: item.risks.map((r, n) => (n === i ? { ...r, label } : r)),
                            }),
                          120,
                          "text",
                          i > 0,
                        )}
                        {field(
                          `insurance.packages.${index}.risks.${i}.value`,
                          "Suma / opis limitu",
                          risk.value,
                          (value) =>
                            update({
                              ...item,
                              risks: item.risks.map((r, n) => (n === i ? { ...r, value } : r)),
                            }),
                          240,
                          "text",
                          i > 0,
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn(
                            "justify-self-end text-muted-foreground hover:text-destructive",
                            i === 0 && "sm:mt-6",
                          )}
                          aria-label={`Usuń zakres ${i + 1}: ${risk.label || item.title}`}
                          title="Usuń zakres"
                          onClick={() =>
                            update({ ...item, risks: item.risks.filter((_, n) => n !== i) })
                          }
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                    {errors[`content.insurance.packages.${index}.risks`] ? (
                      <p role="alert" className="text-destructive">
                        {errors[`content.insurance.packages.${index}.risks`]}
                      </p>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      disabled={item.risks.length >= 12}
                      onClick={() =>
                        update({
                          ...item,
                          risks: [...item.risks, { id: crypto.randomUUID(), label: "", value: "" }],
                        })
                      }
                    >
                      Dodaj zakres ochrony
                    </Button>
                  </div>
                ),
              )}
              <h3 className="font-semibold">Ubezpieczenie → Opcjonalne rozszerzenia</h3>
              {cards(
                insurance.extensions,
                (extensions) => onChange({ ...content, insurance: { ...insurance, extensions } }),
                baseCard,
                "insurance.extensions",
                12,
              )}
            </>
          ) : null}
        </>
      )}
    </fieldset>
  );
}
