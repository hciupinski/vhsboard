import { required } from "@/test/required";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FunctionComponent, PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { listOfferImages } from "@/lib/images/repository";
import { OfferRepositoryError } from "@/lib/offers/offer-repository-error";
import type { EditableOffer, EditableOfferInput } from "@/lib/offers/editor-schema";
import { Route as AdminEditorRoute } from "./admin.$slug";

const {
  mockedGetOfferImageReadiness,
  mockedCreateOffer,
  mockedGetAdminOffer,
  mockedSetOfferStatus,
  mockedUpdateOffer,
} = vi.hoisted(() => ({
  mockedGetOfferImageReadiness: vi.fn(),
  mockedCreateOffer: vi.fn(),
  mockedGetAdminOffer: vi.fn(),
  mockedSetOfferStatus: vi.fn(),
  mockedUpdateOffer: vi.fn(),
}));

vi.mock("@/lib/offers/admin-repository", () => ({
  getOfferImageReadiness: mockedGetOfferImageReadiness,
  createOffer: mockedCreateOffer,
  getAdminOffer: mockedGetAdminOffer,
  setOfferStatus: mockedSetOfferStatus,
  updateOffer: mockedUpdateOffer,
}));

vi.mock("@/lib/images/repository", () => ({
  listOfferImages: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/components/admin/OfferImageManager", () => ({
  OfferImageManager: ({
    disabled,
    onHeroChanged,
    onImagesChanged,
  }: {
    disabled: boolean;
    onHeroChanged: (path: string) => void | Promise<void>;
    onImagesChanged: () => void | Promise<void>;
  }) => (
    <section aria-label="Zdjęcia oferty">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          void onHeroChanged("offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/selected-hero.jpeg");
          void onImagesChanged();
        }}
      >
        Ustaw testowy obraz główny
      </button>
    </section>
  ),
}));

vi.mock("@/components/admin/AdminGuard", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/admin/AdminGuard")>();
  return {
    ...original,
    AdminGuard: ({ children }: PropsWithChildren) => children,
  };
});

const completeInput: EditableOfferInput = {
  offerKind: "trip",
  slug: "atlantic-surf-week",
  activity: "surf",
  title: "Atlantycki tydzień surfingu",
  subtitle: "Siedem dni w Ericeirze.",
  shortDescription: "Poranne sesje, dobry surf house i kolacje po wodzie.",
  content: {
    schemaVersion: 2,
    paragraphs: ["Tekst o wyjeździe."],
    highlights: ["Dwie sesje dziennie"],
    included: ["Nocleg"],
    excluded: ["Lot"],
    schedule: [{ day: "Dzień 1", text: "Przyjazd." }],
  },
  location: "Ericeira, Portugalia",
  startDate: null,
  endDate: null,
  durationDays: 7,
  durationDaysConfirmed: true,
  durationNights: 6,
  groupSizeMin: null,
  groupSizeMax: null,
  priceFrom: 3100,
  currency: "PLN",
  bookingUrl: "https://zapisy.example/atlantic-surf-week",
  showLastPlacesBadge: false,
  heroImagePath: null,
};

const draftOffer: EditableOffer = {
  id: "a0f8e810-1df3-42d9-90df-2a1a69ad9a2c",
  ...completeInput,
  status: "draft",
};

const publishedOffer: EditableOffer = { ...draftOffer, status: "published" };
const readyHeroImagePath = "offers/atlantic-surf-week/hero.jpg";
const readyInput: EditableOfferInput = { ...completeInput, heroImagePath: readyHeroImagePath };
const readyDraftOffer: EditableOffer = { ...draftOffer, ...readyInput };
const readyPublishedOffer: EditableOffer = { ...readyDraftOffer, status: "published" };
const dayCampInput: EditableOfferInput = {
  offerKind: "day_camp",
  slug: "wakeboardowe-lato",
  activity: "wake",
  title: "Wakeboardowe lato",
  subtitle: "Pięć dni na wodzie.",
  shortDescription: "Wakeboard i dobra ekipa.",
  content: {
    paragraphs: ["Uczymy od podstaw i rozwijamy pewność na desce."],
    highlights: ["Codzienna jazda na wakeboardzie"],
    included: ["Opieka instruktorów"],
    excluded: ["Dojazd"],
    dayProgram: [{ time: "09:00", text: "Zajęcia na wodzie." }],
    venueDescription: "Wakepark nad wodą.",
    parentInfo: {
      ageRange: "10–16 lat",
      supervision: "Instruktorzy",
      safety: "Kaski i kamizelki",
    },
    terms: [
      {
        label: "Turnus 1",
        startDate: "2026-06-29",
        endDate: "2026-07-03",
        bookingUrl: "https://zapisy.example.test/wakeboardowe-lato",
        priceOptions: [{ label: "Obozy", price: 1450 }],
      },
    ],
  },
  location: "Central Wake Park, Głowno",
  startDate: "2026-06-29",
  endDate: "2026-07-03",
  durationDays: 5,
  groupSizeMin: null,
  groupSizeMax: null,
  priceFrom: 1450,
  currency: "PLN",
  bookingUrl: "https://zapisy.example.test/wakeboardowe-lato",
  showLastPlacesBadge: false,
  heroImagePath: null,
};
const dayCampDraftOffer: EditableOffer = {
  id: "d2f8e810-1df3-42d9-90df-2a1a69ad9a2c",
  ...dayCampInput,
  status: "draft",
};
const publishReadinessMessage = "Dodaj obraz główny z opisem alternatywnym przed publikacją.";

const createDeferred = <Value,>() => {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((promiseResolve) => {
    resolve = promiseResolve;
  });
  return { promise, resolve };
};

const expectInvalidationAfterStatusChange = (
  invalidateQueries: {
    mock: { calls: Parameters<QueryClient["invalidateQueries"]>[]; invocationCallOrder: number[] };
  },
  queryKey: string[],
) => {
  const statusCallOrder = required(mockedSetOfferStatus.mock.invocationCallOrder[0]);
  const matchingInvalidationOrders = invalidateQueries.mock.calls.flatMap(([filters], index) =>
    JSON.stringify(filters?.queryKey) === JSON.stringify(queryKey)
      ? [required(invalidateQueries.mock.invocationCallOrder[index])]
      : [],
  );

  expect(matchingInvalidationOrders.some((order) => order > statusCallOrder)).toBe(true);
};

const setValue = (label: string | RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const fillEditor = async (value: EditableOfferInput) => {
  if (!("schedule" in value.content)) throw new Error("Expected trip fixture");
  const user = userEvent.setup();
  setValue("Tytuł wyjazdu", value.title);
  setValue("Adres URL oferty", value.slug);
  setValue("Miejsce", value.location);
  if (screen.queryByLabelText("Liczba nocy")) {
    setValue("Liczba nocy", String(value.durationNights ?? ""));
  } else {
    setValue("Liczba dni", String(value.durationDays));
  }
  setValue("Cena od", String(value.priceFrom));
  setValue("Krótki opis", value.shortDescription);
  setValue("Adres zapisów", value.bookingUrl);

  setValue("Zdanie pod tytułem", value.subtitle);
  await user.click(screen.getByRole("tab", { name: "O wyjeździe" }));
  setValue("Akapity opisu 1", required(value.content.paragraphs[0]));
  await user.click(screen.getByRole("tab", { name: "W programie" }));
  setValue("W programie 1", required(value.content.highlights[0]));

  await user.click(screen.getByRole("tab", { name: "Cena" }));
  setValue("W cenie 1", required(value.content.included[0]));

  await user.click(screen.getByRole("tab", { name: "W programie" }));
  setValue("Dzień 1 — nazwa", required(value.content.schedule[0]).day);
  setValue("Dzień 1 — opis", required(value.content.schedule[0]).text);
};

const renderAdminEditor = async ({
  slug,
  initialValue,
  waitForEditor = true,
}: {
  slug: string;
  initialValue?: EditableOfferInput;
  waitForEditor?: boolean;
}) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const rootRoute = createRootRoute();
  const EditorComponent = AdminEditorRoute.options.component as FunctionComponent;
  const editorRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/admin/$slug",
    component: EditorComponent,
  });
  const adminListRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/admin",
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([editorRoute, adminListRoute]),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [`/admin/${slug}`] }),
  });

  await router.load();
  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  if (waitForEditor) {
    await screen.findByRole("button", { name: /Zapisz/ });
  }
  if (initialValue) await fillEditor(initialValue);

  return { queryClient, router, ...rendered };
};

beforeEach(() => {
  mockedGetOfferImageReadiness.mockResolvedValue({ heroReady: true, accommodationReady: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("admin offer editor route", () => {
  it("does not offer Storage upload for an unsaved draft", async () => {
    const user = userEvent.setup();
    await renderAdminEditor({ slug: "new", initialValue: completeInput });

    await user.click(screen.getByRole("tab", { name: /^Galeria/ }));

    expect(screen.getByText("Najpierw zapisz szkic, aby dodać zdjęcia.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Wybierz plik obrazu")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ustaw testowy obraz główny" }),
    ).not.toBeInTheDocument();
  });

  it("refreshes accommodation metadata once on returning to the editor and shares it across tab visits", async () => {
    const user = userEvent.setup();
    const draft = {
      ...readyDraftOffer,
      content: {
        ...readyDraftOffer.content,
        accommodation: {
          enabled: true,
          description: "Apartament przy stoku.",
          houses: [{ id: "domek", name: "Domek", description: "", imageIds: [] }],
        },
      },
    };
    mockedGetAdminOffer.mockResolvedValue(draft);
    const photo = {
      id: "photo",
      path: "photo",
      position: 0,
      category: "accommodation" as const,
      signedUrl: null,
    };
    vi.mocked(listOfferImages)
      .mockResolvedValueOnce([{ ...photo, alt: "Pierwsze zdjęcie" }])
      .mockResolvedValueOnce([{ ...photo, alt: "Zmieniony opis" }]);
    const { router } = await renderAdminEditor({ slug: draft.slug });
    const openAccommodation = async () => {
      await user.click(await screen.findByRole("tab", { name: /^Zakwaterowanie/ }));
    };
    await openAccommodation();
    expect(await screen.findByRole("checkbox", { name: "Pierwsze zdjęcie" })).toBeVisible();
    await act(async () => {
      await router.navigate({ to: "/admin" });
    });
    await act(async () => {
      await router.navigate({ to: "/admin/$slug", params: { slug: draft.slug } });
    });
    await screen.findByRole("tab", { name: /^Zakwaterowanie/ });
    expect(listOfferImages).toHaveBeenCalledTimes(1);
    await openAccommodation();
    expect(await screen.findByRole("checkbox", { name: "Zmieniony opis" })).toBeVisible();
    await user.click(screen.getByRole("tab", { name: /^Galeria/ }));
    await openAccommodation();
    expect(await screen.findByRole("checkbox", { name: "Zmieniony opis" })).toBeVisible();
    expect(listOfferImages).toHaveBeenCalledTimes(2);
  });

  it("uses a selected gallery hero for publication and refreshes image-dependent caches", async () => {
    const user = userEvent.setup();
    const selectedHeroPath = "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/selected-hero.jpeg";
    const selectedHeroInput = { ...completeInput, heroImagePath: selectedHeroPath };
    const selectedHeroDraft = { ...draftOffer, ...selectedHeroInput };
    const selectedHeroPublished = { ...selectedHeroDraft, status: "published" as const };
    mockedGetAdminOffer.mockResolvedValueOnce(draftOffer).mockResolvedValue(selectedHeroDraft);
    mockedGetOfferImageReadiness.mockImplementation(async (_id, heroPath) => ({
      heroReady: heroPath === selectedHeroPath,
      accommodationReady: true,
    }));
    mockedUpdateOffer.mockResolvedValue(selectedHeroDraft);
    mockedSetOfferStatus.mockResolvedValue(selectedHeroPublished);
    const { queryClient } = await renderAdminEditor({ slug: draftOffer.slug });
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    expect(
      await screen.findByRole("button", { name: `Galeria — ${publishReadinessMessage}` }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^Galeria/ }));
    await user.click(await screen.findByRole("button", { name: "Ustaw testowy obraz główny" }));

    await waitFor(() =>
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["admin-offers"] }),
    );
    expect(mockedUpdateOffer).not.toHaveBeenCalled();
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["admin-offer", draftOffer.slug],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["admin-offer-publish-readiness", draftOffer.id],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["published-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["home-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["published-offer", "trip", draftOffer.slug],
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "Opublikuj" }));

    await waitFor(() =>
      expect(mockedSetOfferStatus).toHaveBeenCalledWith(draftOffer.id, "published"),
    );
    expect(mockedUpdateOffer).toHaveBeenCalledWith(
      draftOffer.id,
      selectedHeroInput,
      draftOffer.content.paragraphs,
    );
  });

  it("preserves unsaved form fields when an image change refetches the offer", async () => {
    const user = userEvent.setup();
    const selectedHeroPath = "offers/a0f8e810-1df3-42d9-90df-2a1a69ad9a2c/selected-hero.jpeg";
    mockedGetAdminOffer.mockResolvedValueOnce(draftOffer).mockResolvedValue({
      ...draftOffer,
      heroImagePath: selectedHeroPath,
      status: "archived",
    });
    await renderAdminEditor({ slug: draftOffer.slug });
    const titleInput = screen.getByLabelText("Tytuł wyjazdu");

    await user.clear(titleInput);
    await user.type(titleInput, "Tytuł zapisany tylko w formularzu");
    await user.click(screen.getByRole("tab", { name: /^Galeria/ }));
    await user.click(await screen.findByRole("button", { name: "Ustaw testowy obraz główny" }));

    expect(await screen.findByText("Zarchiwizowana")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Dane oferty" }));
    expect(screen.getByLabelText("Tytuł wyjazdu")).toHaveValue("Tytuł zapisany tylko w formularzu");
  });

  it("disables publishing for an invalid local form without mutating", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    await renderAdminEditor({ slug: readyDraftOffer.slug });
    const titleInput = screen.getByLabelText("Tytuł wyjazdu");

    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    await user.clear(titleInput);

    expect(await screen.findByText("Tytuł musi mieć od 1 do 120 znaków.")).toBeInTheDocument();
    const publishButton = screen.getByRole("button", { name: "Opublikuj" });
    expect(publishButton).toBeDisabled();
    await user.click(publishButton);
    expect(mockedUpdateOffer).not.toHaveBeenCalled();
    expect(mockedSetOfferStatus).not.toHaveBeenCalled();
  });

  it("clears a disabled section's errors even when a different section is invalid", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    await renderAdminEditor({ slug: readyDraftOffer.slug });
    await user.click(screen.getByRole("tab", { name: "Szkolenia" }));
    await user.click(screen.getByRole("switch", { name: "Pokaż sekcję w ofercie" }));
    expect(screen.getByRole("tab", { name: "Szkolenia — zawiera błędy" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Dane oferty" }));
    setValue("Tytuł wyjazdu", "");
    await user.click(screen.getByRole("tab", { name: /^Szkolenia/ }));
    await user.click(screen.getByRole("switch", { name: "Pokaż sekcję w ofercie" }));
    expect(screen.getByRole("tab", { name: "Szkolenia" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Dane oferty — zawiera błędy" })).toBeInTheDocument();
  });

  it("clears an end date error when the start date is corrected", async () => {
    mockedGetAdminOffer.mockResolvedValue({
      ...readyDraftOffer,
      startDate: "2027-01-02",
      endDate: "2027-01-06",
    });
    await renderAdminEditor({ slug: readyDraftOffer.slug });
    setValue("Data zakończenia", "2027-01-01");
    expect(screen.getByLabelText("Data zakończenia")).toHaveAttribute("aria-invalid", "true");
    setValue("Data rozpoczęcia", "2026-12-30");
    expect(screen.getByLabelText("Data zakończenia")).not.toHaveAttribute("aria-invalid");
  });

  it("shows a turnus price error next to the variant and clears it after a correction", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(dayCampDraftOffer);
    await renderAdminEditor({ slug: dayCampDraftOffer.slug });
    const price = screen.getByLabelText("Turnus 1, wariant 1 — cena");
    fireEvent.change(price, { target: { value: "0" } });
    expect(price).toHaveAccessibleDescription("Cena musi być większa od zera.");
    fireEvent.change(price, { target: { value: "1200" } });
    expect(price).not.toHaveAttribute("aria-invalid");
  });

  it("allows withdrawal with invalid unsaved edits without saving those edits", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(readyPublishedOffer);
    mockedSetOfferStatus.mockResolvedValue(readyDraftOffer);
    await renderAdminEditor({ slug: readyPublishedOffer.slug });
    setValue("Tytuł wyjazdu", "");
    await user.click(screen.getByLabelText("Więcej działań"));
    await user.click(screen.getByRole("button", { name: "Cofnij publikację" }));
    await waitFor(() =>
      expect(mockedSetOfferStatus).toHaveBeenCalledWith(readyPublishedOffer.id, "draft"),
    );
    expect(mockedUpdateOffer).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Tytuł wyjazdu")).toHaveValue("");
    expect(screen.queryByText("Zapisano")).not.toBeInTheDocument();
  });

  it("logs validation blockers without an action or form values and avoids duplicate warnings", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    await renderAdminEditor({ slug: readyDraftOffer.slug });
    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    expect(warn).not.toHaveBeenCalled();

    setValue("Krótki opis", " ");

    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith("[VHSBOARD CMS] Publikacja zablokowana.", {
        fieldErrors: { shortDescription: "Krótki opis musi mieć od 1 do 500 znaków." },
        readiness: null,
      }),
    );
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeDisabled();
    setValue("Krótki opis", "  ");
    setValue("Miejsce", "Prywatna lokalizacja testowa");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Prywatna lokalizacja testowa");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(readyDraftOffer.bookingUrl);
    expect(mockedUpdateOffer).not.toHaveBeenCalled();
    expect(mockedSetOfferStatus).not.toHaveBeenCalled();

    setValue("Krótki opis", readyDraftOffer.shortDescription);
    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    setValue("Krótki opis", " ");
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("shows and logs a readiness lookup failure without leaking the raw error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    mockedGetOfferImageReadiness.mockRejectedValue(new Error("private backend response"));

    await renderAdminEditor({ slug: readyDraftOffer.slug });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nie udało się sprawdzić zdjęć wymaganych do publikacji.",
    );
    expect(warn).toHaveBeenCalledWith("[VHSBOARD CMS] Publikacja zablokowana.", {
      fieldErrors: {},
      readiness: "error",
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private backend response");
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeDisabled();
  });

  it("disables publishing when a readiness refetch fails after an earlier success", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    const { queryClient } = await renderAdminEditor({ slug: readyDraftOffer.slug });
    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    mockedGetOfferImageReadiness.mockRejectedValue(new Error("failed refetch"));

    await queryClient.invalidateQueries({
      queryKey: ["admin-offer-publish-readiness", readyDraftOffer.id],
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nie udało się sprawdzić zdjęć wymaganych do publikacji.",
    );
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeDisabled();
  });

  it("keeps publishing disabled for a complete but unsaved offer", async () => {
    const user = userEvent.setup();
    await renderAdminEditor({ slug: "new", initialValue: completeInput });

    const publishButton = screen.getByRole("button", { name: "Opublikuj" });
    expect(publishButton).toBeDisabled();
    await user.click(publishButton);
    expect(mockedGetOfferImageReadiness).not.toHaveBeenCalled();
    expect(mockedCreateOffer).not.toHaveBeenCalled();
    expect(mockedSetOfferStatus).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Podgląd" })).not.toBeInTheDocument();
  });

  it.each([
    ["trip", readyDraftOffer, `/wyjazdy/${readyDraftOffer.slug}?preview=true`],
    ["day camp", dayCampDraftOffer, `/obozy/${dayCampDraftOffer.slug}?preview=true`],
  ])("opens a saved %s preview in a new browser tab", async (_kind, offer, expectedPath) => {
    const user = userEvent.setup();
    const open = vi.fn();
    vi.stubGlobal("open", open);
    mockedGetAdminOffer.mockResolvedValue(offer);

    await renderAdminEditor({ slug: offer.slug });
    await user.click(screen.getByRole("button", { name: "Podgląd" }));

    expect(open).toHaveBeenCalledWith(expectedPath, "_blank", "noopener,noreferrer");
  });

  it("disables publishing and explains missing persisted hero readiness", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    mockedGetOfferImageReadiness.mockResolvedValue({ heroReady: false, accommodationReady: true });

    await renderAdminEditor({ slug: readyDraftOffer.slug });

    await user.click(
      await screen.findByRole("button", { name: `Galeria — ${publishReadinessMessage}` }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(publishReadinessMessage);
    const publishButton = screen.getByRole("button", { name: "Opublikuj" });
    expect(publishButton).toBeDisabled();
    await user.click(publishButton);
    expect(mockedUpdateOffer).not.toHaveBeenCalled();
    expect(mockedSetOfferStatus).not.toHaveBeenCalled();
  });

  it("points to accommodation photos when the hero is ready, and refreshes after a photo change", async () => {
    const user = userEvent.setup();
    const draft = {
      ...readyDraftOffer,
      content: {
        ...readyDraftOffer.content,
        accommodation: { enabled: true, description: "Apartament przy stoku." },
      },
    };
    mockedGetAdminOffer.mockResolvedValue(draft);
    mockedGetOfferImageReadiness.mockResolvedValue({ heroReady: true, accommodationReady: false });
    const { queryClient } = await renderAdminEditor({ slug: draft.slug });
    await user.click(
      await screen.findByRole("button", {
        name: "Zakwaterowanie — Dodaj co najmniej jedno zdjęcie zakwaterowania.",
      }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Dodaj co najmniej jedno zdjęcie zakwaterowania.",
    );
    expect(screen.getByRole("tab", { name: "Galeria" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeDisabled();

    mockedGetOfferImageReadiness.mockResolvedValue({ heroReady: true, accommodationReady: true });
    await queryClient.invalidateQueries({
      queryKey: ["admin-offer-publish-readiness", draft.id],
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    expect(screen.getByRole("tab", { name: "Zakwaterowanie" })).toBeInTheDocument();
  });

  it("refreshes publication readiness after disabling an incomplete saved section", async () => {
    const user = userEvent.setup();
    let saved = {
      ...readyDraftOffer,
      content: {
        ...readyDraftOffer.content,
        training: { enabled: true, description: "", items: [] },
      },
    };
    mockedGetAdminOffer.mockImplementation(async () => saved);
    mockedUpdateOffer.mockImplementation(async (_id, input) => {
      saved = { ...saved, ...input } as typeof saved;
      return saved;
    });
    await renderAdminEditor({ slug: saved.slug });
    await waitFor(() => expect(mockedGetOfferImageReadiness).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Szkolenia —/ })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^Szkolenia/ }));
    await user.click(screen.getByRole("switch", { name: "Pokaż sekcję w ofercie" }));
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Zapisz szkic" }));
    await waitFor(() => expect(mockedUpdateOffer).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    expect(mockedGetOfferImageReadiness.mock.calls.length).toBeGreaterThan(1);
  });

  it("enables publishing for a complete persisted offer with ready hero metadata", async () => {
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);

    await renderAdminEditor({ slug: readyDraftOffer.slug });

    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    expect(mockedGetOfferImageReadiness).toHaveBeenCalledWith(
      readyDraftOffer.id,
      readyHeroImagePath,
    );
  });

  it("saves a new draft, navigates to its slug, and leaves public caches untouched", async () => {
    const user = userEvent.setup();
    mockedCreateOffer.mockResolvedValue(draftOffer);
    mockedGetAdminOffer.mockResolvedValue(draftOffer);
    const { queryClient, router } = await renderAdminEditor({
      slug: "new",
      initialValue: completeInput,
    });
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    await user.click(screen.getByRole("button", { name: "Zapisz szkic" }));

    await waitFor(() => expect(mockedCreateOffer).toHaveBeenCalled());
    expect(mockedCreateOffer.mock.calls[0]?.[0]).toMatchObject({
      ...completeInput,
      content: { ...completeInput.content, excluded: [] },
      durationDays: 7,
      durationNights: null,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe(`/admin/${draftOffer.slug}`));
    expect(mockedSetOfferStatus).not.toHaveBeenCalled();
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["admin-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["admin-offer", draftOffer.slug],
    });
    expect(invalidateQueries).not.toHaveBeenCalledWith({ queryKey: ["published-offers"] });
    expect(invalidateQueries).not.toHaveBeenCalledWith({ queryKey: ["home-offers"] });
    expect(invalidateQueries).not.toHaveBeenCalledWith({
      queryKey: ["published-offer", "trip", draftOffer.slug],
    });
  });

  it("preserves the specific readiness message when status publication is rejected", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    mockedUpdateOffer.mockResolvedValue(readyDraftOffer);
    mockedSetOfferStatus.mockRejectedValue(new OfferRepositoryError(publishReadinessMessage));
    await renderAdminEditor({ slug: readyDraftOffer.slug });

    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Opublikuj" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(publishReadinessMessage);
    expect(screen.getByRole("alert")).not.toHaveTextContent("Nie udało się opublikować oferty");
    expect(mockedSetOfferStatus).toHaveBeenCalledWith(readyDraftOffer.id, "published");
  });

  it("updates an existing draft before publishing it", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    mockedUpdateOffer.mockResolvedValue(readyDraftOffer);
    mockedSetOfferStatus.mockResolvedValue(readyPublishedOffer);
    const { queryClient } = await renderAdminEditor({ slug: readyDraftOffer.slug });
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    await waitFor(() => expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Opublikuj" }));

    await waitFor(() =>
      expect(mockedSetOfferStatus).toHaveBeenCalledWith(readyDraftOffer.id, "published"),
    );
    expect(mockedUpdateOffer).toHaveBeenCalledWith(
      readyDraftOffer.id,
      readyInput,
      readyDraftOffer.content.paragraphs,
    );
    expect(mockedCreateOffer).not.toHaveBeenCalled();
    expect(mockedUpdateOffer.mock.invocationCallOrder[0]).toBeLessThan(
      required(mockedSetOfferStatus.mock.invocationCallOrder[0]),
    );
    expectInvalidationAfterStatusChange(invalidateQueries, ["admin-offers"]);
    expectInvalidationAfterStatusChange(invalidateQueries, [
      "admin-offer",
      readyPublishedOffer.slug,
    ]);
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["published-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["home-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["published-offer", "trip", readyPublishedOffer.slug],
    });
  });

  it("unpublishes an existing offer and invalidates public caches", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(publishedOffer);
    mockedSetOfferStatus.mockResolvedValue(draftOffer);
    const { queryClient } = await renderAdminEditor({ slug: publishedOffer.slug });
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    await user.click(screen.getByLabelText("Więcej działań"));
    await user.click(screen.getByRole("button", { name: "Cofnij publikację" }));

    await waitFor(() =>
      expect(mockedSetOfferStatus).toHaveBeenCalledWith(publishedOffer.id, "draft"),
    );
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["admin-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["published-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["home-offers"] });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["published-offer", "trip", publishedOffer.slug],
    });
  });

  it("keeps edited values and releases every action after a save error", async () => {
    const user = userEvent.setup();
    mockedGetAdminOffer.mockResolvedValue(readyDraftOffer);
    mockedUpdateOffer.mockRejectedValue(new Error("raw backend details"));
    await renderAdminEditor({ slug: draftOffer.slug });
    const titleInput = screen.getByLabelText("Tytuł wyjazdu");

    await user.clear(titleInput);
    await user.type(titleInput, "Zmieniony tytuł wyjazdu");
    await user.click(screen.getByRole("button", { name: "Zapisz szkic" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Nie udało się zapisać oferty");
    expect(screen.getByRole("alert")).not.toHaveTextContent("raw backend details");
    expect(titleInput).toHaveValue("Zmieniony tytuł wyjazdu");
    await waitFor(() => expect(screen.getByRole("button", { name: "Zapisz szkic" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeEnabled();
  });

  it("blocks every editor action while one mutation is pending", async () => {
    const user = userEvent.setup();
    const deferredUpdate = createDeferred<EditableOffer>();
    mockedGetAdminOffer.mockResolvedValue(draftOffer);
    mockedUpdateOffer.mockReturnValue(deferredUpdate.promise);
    await renderAdminEditor({ slug: draftOffer.slug });

    await user.click(screen.getByRole("button", { name: "Zapisz szkic" }));

    await waitFor(() => expect(mockedUpdateOffer).toHaveBeenCalled());
    expect(screen.getByLabelText("Tytuł wyjazdu")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Zapisz szkic" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Opublikuj" })).toBeDisabled();

    deferredUpdate.resolve(draftOffer);
    await waitFor(() => expect(screen.getByRole("button", { name: "Zapisz szkic" })).toBeEnabled());
  });

  it("navigates to the returned slug and queries the new route key after editing a slug", async () => {
    const user = userEvent.setup();
    const renamedInput = { ...completeInput, slug: "nowy-atlantic-surf-week" };
    const renamedOffer = { ...draftOffer, ...renamedInput };
    mockedGetAdminOffer.mockImplementation(async (requestedSlug) =>
      requestedSlug === renamedOffer.slug ? renamedOffer : draftOffer,
    );
    mockedUpdateOffer.mockResolvedValue(renamedOffer);
    const { queryClient, router } = await renderAdminEditor({ slug: draftOffer.slug });
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    const slugInput = screen.getByLabelText("Adres URL oferty");
    await user.clear(slugInput);
    await user.type(slugInput, renamedInput.slug);
    await user.click(screen.getByRole("button", { name: "Zapisz szkic" }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/admin/${renamedOffer.slug}`));
    await waitFor(() => expect(mockedGetAdminOffer).toHaveBeenCalledWith(renamedOffer.slug));
    expect(mockedUpdateOffer).toHaveBeenCalledWith(
      draftOffer.id,
      renamedInput,
      draftOffer.content.paragraphs,
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["admin-offer", draftOffer.slug],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["admin-offer", renamedOffer.slug],
    });
  });

  it("renders a not-found state when the persisted offer does not exist", async () => {
    mockedGetAdminOffer.mockResolvedValue(null);

    await renderAdminEditor({ slug: "missing-offer", waitForEditor: false });

    expect(await screen.findByText("Nie znaleziono tej oferty.")).toHaveAttribute("role", "status");
    expect(screen.queryByLabelText("Tytuł wyjazdu")).not.toBeInTheDocument();
  });
});
