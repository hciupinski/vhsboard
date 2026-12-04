import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";

const getDocument = vi.hoisted(() => vi.fn());
vi.mock("@/lib/documents/repository", () => ({ getPublicContactDocument: getDocument }));
const getRentalFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/documents/rental-repository", () => ({
  getPublicRentalDocument: getRentalFile,
  getRentalDocument: vi.fn(),
}));
const id = "123e4567-e89b-12d3-a456-426614174000";
const setup = async (documentId = id) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [`/dokumenty/${documentId}`] }),
  });
  await router.load();
  const rendered = render(<RouterProvider router={router} />);
  return { ...rendered, queryClient };
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  getDocument.mockReset();
  getRentalFile.mockReset();
});

it("shows the PDF and download link and releases its object URL", async () => {
  getDocument.mockResolvedValue({
    document: { title: "Regulamin" },
    file: new Blob(["pdf"], { type: "application/pdf" }),
  });
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  const { unmount } = await setup();
  expect(await screen.findByRole("heading", { name: "Regulamin" })).toBeVisible();
  expect(await screen.findByRole("link", { name: "Pobierz PDF" })).toHaveAttribute(
    "href",
    "blob:test",
  );
  expect(screen.getByLabelText("Podgląd dokumentu Regulamin")).toHaveAttribute("data", "blob:test");
  unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
});

it("shows a missing document", async () => {
  getDocument.mockResolvedValue(null);
  await setup();
  expect(await screen.findByText("Nie znaleziono dokumentu.")).toBeVisible();
});

it("retries after a download error", async () => {
  getDocument.mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(null);
  await setup();
  fireEvent.click(await screen.findByRole("button", { name: "Spróbuj ponownie" }));
  await waitFor(() => expect(screen.getByText("Nie znaleziono dokumentu.")).toBeVisible());
  expect(getDocument).toHaveBeenCalledTimes(2);
});

it("shows the rental offer in the document preview with a return link", async () => {
  getRentalFile.mockResolvedValue({
    document: { title: "Oferta wypożyczalni" },
    file: new Blob(["pdf"], { type: "application/pdf" }),
  });
  URL.createObjectURL = vi.fn(() => "blob:rental");
  URL.revokeObjectURL = vi.fn();
  await setup("oferta-wypozyczalni");
  expect(await screen.findByRole("heading", { name: "Oferta wypożyczalni" })).toBeVisible();
  expect(screen.getByLabelText("Podgląd dokumentu Oferta wypożyczalni")).toHaveAttribute(
    "data",
    "blob:rental",
  );
  expect(screen.getByRole("link", { name: "Wróć do wypożyczalni" })).toHaveAttribute(
    "href",
    "/wypozyczalnia",
  );
  expect(screen.getByRole("link", { name: "Pobierz PDF" })).toHaveAttribute("href", "blob:rental");
});
