import { DayCampTermsEditor } from "./offer-editor/DayCampTermsEditor";
import { OfferPhotosSection } from "./offer-editor/OfferPhotosSection";
import { OfferAccommodationSection } from "./offer-editor/OfferAccommodationSection";
import { OfferOptionalSection } from "./offer-editor/OfferOptionalSection";
import { OfferPriceSection } from "./offer-editor/OfferPriceSection";
import { OfferProgramSection } from "./offer-editor/OfferProgramSection";
import { OfferStorySection } from "./offer-editor/OfferStorySection";
import { OfferBasicsSection } from "./offer-editor/OfferBasicsSection";
import { DayCampParentInfoEditor } from "./offer-editor/DayCampParentInfoEditor";
import { getOfferEditorSections, type OfferSection } from "@/lib/offers/sections";
import { normalizeOfferContentV2 } from "@/lib/offers/content-v2";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { OfferValidationSummary } from "./offer-editor/OfferValidationSummary";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EditableOfferInput } from "@/lib/offers/editor-schema";
import type { DayCampContent, OfferContent, TripOfferContent } from "@/lib/offers/types";

type EditorTab = "basics" | OfferSection["editorTab"];

type Props = {
  value: EditableOfferInput;
  errors: Record<string, string>;
  validationTitle?: string | undefined;
  disabled: boolean;
  onChange: (value: EditableOfferInput) => void;
  imageManager?: ReactNode | undefined;
  accommodationImageManager?: ReactNode | undefined;
  offerId?: string | undefined;
  accommodationImageRevision?: number | undefined;
  resortMapManager?: ReactNode | undefined;
  resortImageManager?: ReactNode | undefined;
  trainingImageManager?: ReactNode | undefined;
};
export function OfferEditorForm({
  value,
  errors,
  validationTitle,
  disabled,
  onChange,
  imageManager,
  accommodationImageManager,
  offerId,
  accommodationImageRevision,
  resortMapManager,
  resortImageManager,
  trainingImageManager,
}: Props) {
  const [selectedTab, setActiveTab] = useState("basics");
  const [focusRequest, setFocusRequest] = useState<{ target?: string }>();
  const panels = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusRequest) return;
    const frame = requestAnimationFrame(() => {
      const panel = panels.current?.querySelector<HTMLElement>(
        '[role="tabpanel"][data-state="active"]',
      );
      const field = focusRequest.target
        ? panel?.querySelector<HTMLElement>(focusRequest.target)
        : panel?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)');
      for (
        let ancestor = field?.closest("details");
        ancestor;
        ancestor = ancestor.parentElement?.closest("details")
      ) {
        ancestor.open = true;
      }
      (field ?? panel)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);
  const offerKind = value.offerKind ?? "trip";
  const dayCamp = offerKind === "day_camp" ? (value.content as DayCampContent) : null;
  const trip = offerKind === "trip" ? (value.content as TripOfferContent) : null;
  const setDayCamp = (content: DayCampContent) =>
    onChange({ ...value, content: normalizeOfferContentV2(content, offerKind) });
  const setContent = (content: OfferContent) =>
    onChange({ ...value, content: normalizeOfferContentV2(content, offerKind) });
  const tabs: { editorTab: EditorTab; label: string }[] = [
    { editorTab: "basics", label: "Dane oferty" },
    ...getOfferEditorSections(offerKind),
  ];
  const activeTab = tabs.some(({ editorTab }) => editorTab === selectedTab)
    ? selectedTab
    : "basics";
  const navigateToSection = (next: string) => {
    setActiveTab(next);
    if ((panels.current?.getBoundingClientRect().top ?? 0) < 0) {
      panels.current?.scrollIntoView?.({ block: "start" });
    }
  };

  const tabErrorPaths: Record<EditorTab, string[]> = {
    basics: [
      "content.terms",
      "audience",
      "offerKind",
      "activity",
      "title",
      "slug",
      "location",
      "shortDescription",
      "subtitle",
      "showLastPlacesBadge",
      "durationDays",
      ...(dayCamp
        ? []
        : [
            "startDate",
            "endDate",
            "durationNights",
            "groupSizeMin",
            "groupSizeMax",
            "priceFrom",
            "currency",
            "bookingUrl",
          ]),
    ],
    story: ["content.paragraphs"],
    highlights: ["content.highlights", dayCamp ? "content.dayProgram" : "content.schedule"],
    inout: [
      "content.included",
      "content.excluded",
      "content.priceNote",
      "content.mandatoryCosts",
      "content.optionalCosts",
      "content.refundableDeposits",
    ],
    parent: ["content.parentInfo"],
    resort: ["content.resort", ...(dayCamp ? ["content.venueDescription"] : [])],
    training: ["content.training"],
    equipment: ["content.showRentalLink"],
    transport: ["content.transport"],
    insurance: ["content.insurance"],
    accommodation: ["content.accommodation"],
    photos: ["heroImagePath"],
  };

  const errorsByTab = new Map<EditorTab, string[]>();
  for (const path of Object.keys(errors)) {
    const tab = tabs.find(({ editorTab }) =>
      tabErrorPaths[editorTab].some((prefix) => path === prefix || path.startsWith(`${prefix}.`)),
    );
    const key = tab?.editorTab ?? "basics";
    errorsByTab.set(key, [...(errorsByTab.get(key) ?? []), path]);
  }
  const summaryTabs = tabs.flatMap(({ editorTab, label }) => {
    const paths = errorsByTab.get(editorTab);
    if (!paths) return [];
    const mediaIssue = paths.find(
      (path) => path === "heroImagePath" || path === "content.accommodation.images",
    );
    return [
      {
        label,
        count: paths.length,
        detail: mediaIssue ? errors[mediaIssue] : undefined,
        onSelect: () => {
          setActiveTab(editorTab);
          setFocusRequest({});
        },
      },
    ];
  });

  return (
    <Tabs
      value={activeTab}
      onValueChange={navigateToSection}
      orientation="vertical"
      className="grid min-w-0 gap-4 lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-8"
    >
      <div className="min-w-0 lg:sticky lg:top-[calc(var(--development-banner-height,0px)+5.5rem)] lg:self-start">
        <label className="grid gap-1.5 text-sm font-semibold lg:hidden">
          Sekcja oferty
          <select
            value={activeTab}
            onChange={(event) => navigateToSection(event.target.value)}
            className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
          >
            {tabs.map(({ editorTab, label }) => (
              <option key={editorTab} value={editorTab}>
                {errorsByTab.has(editorTab) ? `${label} (do poprawy)` : label}
              </option>
            ))}
          </select>
        </label>
        <TabsList
          aria-label="Sekcje oferty"
          className="hidden h-auto max-h-[70dvh] w-full flex-col items-stretch justify-start gap-0.5 overflow-y-auto rounded-none border-r border-border/70 bg-transparent p-0 pr-3 lg:flex"
        >
          {tabs.map(({ editorTab, label }) => {
            const hasError = errorsByTab.has(editorTab);
            return (
              <TabsTrigger
                key={editorTab}
                value={editorTab}
                className="min-h-10 shrink-0 justify-start gap-2 text-left focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=active]:bg-primary/10 data-[state=active]:font-semibold data-[state=active]:text-primary data-[state=active]:shadow-none"
                aria-label={hasError ? `${label} — zawiera błędy` : label}
              >
                {label}
                {hasError ? (
                  <span aria-hidden="true" className="ml-1 text-destructive">
                    •
                  </span>
                ) : null}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </div>
      <div
        ref={panels}
        className="min-w-0 max-w-[53rem] scroll-mt-[calc(var(--development-banner-height,0px)+6rem)]"
      >
        {validationTitle ? (
          <OfferValidationSummary title={validationTitle} tabs={summaryTabs} />
        ) : null}

        <TabsContent value="basics" className="mt-0">
          <h1 className="mb-4 font-display text-3xl tracking-wide">Dane oferty</h1>
          <OfferBasicsSection
            value={value}
            errors={errors}
            disabled={disabled}
            onChange={onChange}
          />
          {dayCamp ? (
            <DayCampTermsEditor
              content={dayCamp}
              errors={errors}
              disabled={disabled}
              onChange={(terms) => setDayCamp({ ...dayCamp, terms })}
            />
          ) : null}
        </TabsContent>

        <TabsContent value="story" className="mt-0">
          <OfferStorySection
            paragraphs={value.content.paragraphs}
            errors={errors}
            disabled={disabled}
            onParagraphsChange={(next) => setContent({ ...value.content, paragraphs: next })}
          />
        </TabsContent>
        {dayCamp ? (
          <TabsContent value="parent" className="mt-0">
            <DayCampParentInfoEditor
              content={dayCamp}
              errors={errors}
              disabled={disabled}
              onChange={setDayCamp}
            />
          </TabsContent>
        ) : null}

        {trip || dayCamp ? (
          <TabsContent value="highlights" className="mt-0">
            <OfferProgramSection
              content={value.content}
              offerKind={offerKind}
              errors={errors}
              disabled={disabled}
              onChange={setContent}
            />
          </TabsContent>
        ) : null}

        <TabsContent value="inout" className="mt-0">
          <h1 className="mb-3 font-display text-3xl tracking-wide">Cena i dopłaty</h1>
          {trip ? (
            <button
              type="button"
              onClick={() => {
                setActiveTab("basics");
                setFocusRequest({ target: "#price-from" });
              }}
              className="mb-4 min-h-9 rounded-sm text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
            >
              Cena bazowa w danych oferty
            </button>
          ) : null}
          <OfferPriceSection
            content={value.content}
            offerKind={offerKind}
            errors={errors}
            disabled={disabled}
            onChange={setContent}
          />
        </TabsContent>
        {(["resort", "training", "transport", "insurance"] as const).map((key) => (
          <TabsContent key={key} value={key} className="mt-0">
            <OfferOptionalSection
              sectionKey={key}
              content={value.content}
              offerKind={offerKind}
              location={value.location}
              errors={errors}
              disabled={disabled}
              onChange={setContent}
              mapManager={resortMapManager}
              resortImageManager={resortImageManager}
              trainingImageManager={trainingImageManager}
            />
          </TabsContent>
        ))}
        <TabsContent value="equipment" className="mt-0">
          <label className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background p-6">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={value.content.showRentalLink ?? false}
              disabled={disabled}
              onChange={(event) =>
                setContent({ ...value.content, showRentalLink: event.target.checked })
              }
            />
            Pokaż sekcję Sprzęt
          </label>
        </TabsContent>
        <TabsContent value="accommodation" className="mt-0 space-y-4">
          <OfferAccommodationSection
            content={value.content}
            errors={errors}
            disabled={disabled}
            onChange={setContent}
            imageManager={accommodationImageManager}
            offerId={offerId}
            imageRevision={accommodationImageRevision}
          />
        </TabsContent>
        <TabsContent value="photos" className="mt-0 space-y-4">
          <OfferPhotosSection
            isTrip={!!trip}
            heroError={errors["heroImagePath"]}
            imageManager={imageManager}
          />
        </TabsContent>
      </div>
    </Tabs>
  );
}
