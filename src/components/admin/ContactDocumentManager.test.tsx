import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockedRepository = vi.hoisted(() => ({
  deleteContactDocument: vi.fn(),
  listAdminContactDocuments: vi.fn(),
  retryContactDocumentObjectCleanup: vi.fn(),
  uploadContactDocument: vi.fn(),
  updateContactDocument: vi.fn(),
  reorderContactDocuments: vi.fn(),
}));
vi.mock("@/lib/documents/repository", () => mockedRepository);
import { ContactDocumentManager } from "./ContactDocumentManager";

const document = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  title: "Regulamin",
  path: "documents/123e4567-e89b-12d3-a456-426614174000.pdf",
  position: 0,
  signedUrl: "https://signed.example/regulamin.pdf",
};
const pdf = new File(["pdf"], "regulamin.pdf", { type: "application/pdf" });

beforeEach(() => {
  mockedRepository.listAdminContactDocuments.mockResolvedValue([]);
  mockedRepository.uploadContactDocument.mockResolvedValue(document);
  mockedRepository.deleteContactDocument.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("ContactDocumentManager", () => {
  it("groups documents and moves them only within their group", async () => {
    const user = userEvent.setup();
    const first = { ...document, category: "trips", title: "Pierwszy" };
    const second = {
      ...document,
      id: "223e4567-e89b-12d3-a456-426614174000",
      category: "trips",
      title: "Drugi",
      position: 2,
    };
    const other = {
      ...document,
      id: "323e4567-e89b-12d3-a456-426614174000",
      category: "camps",
      title: "Obóz",
      position: 1,
    };
    mockedRepository.listAdminContactDocuments.mockResolvedValue([first, other, second]);
    mockedRepository.reorderContactDocuments.mockResolvedValue(undefined);
    render(<ContactDocumentManager />);
    expect(await screen.findByRole("heading", { name: "Wyjazdy" })).toBeInTheDocument();
    const handle = screen.getByRole("button", { name: "Przeciągnij dokument Pierwszy" });
    handle.focus();
    fireEvent.keyDown(handle, { code: "Space", key: " " });
    expect(handle).toHaveAttribute("aria-pressed", "true");
    await new Promise((resolve) => setTimeout(resolve, 10));
    fireEvent.keyDown(handle.ownerDocument, { code: "Escape", key: "Escape" });
    await waitFor(() => expect(handle).not.toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByRole("button", { name: "Przesuń Pierwszy w górę" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Przesuń Drugi w dół" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Przesuń Drugi w górę" }));
    await waitFor(() =>
      expect(mockedRepository.reorderContactDocuments).toHaveBeenCalledWith(
        "trips",
        [first, second],
        [second.id, first.id],
      ),
    );
  });

  it("reports a failed reorder and reloads the current list", async () => {
    const user = userEvent.setup();
    const second = {
      ...document,
      id: "223e4567-e89b-12d3-a456-426614174000",
      title: "Drugi",
      position: 1,
    };
    mockedRepository.listAdminContactDocuments.mockResolvedValue([document, second]);
    mockedRepository.reorderContactDocuments.mockRejectedValue(new Error("conflict"));
    render(<ContactDocumentManager />);
    await user.click(await screen.findByRole("button", { name: "Przesuń Drugi w górę" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nie udało się zmienić kolejności");
    expect(mockedRepository.listAdminContactDocuments).toHaveBeenCalledTimes(2);
  });

  it("does not upload without a title and selected PDF", async () => {
    const user = userEvent.setup();
    render(<ContactDocumentManager />);
    await user.click(await screen.findByRole("button", { name: "Dodaj dokument" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Nazwa dokumentu");
    expect(mockedRepository.uploadContactDocument).not.toHaveBeenCalled();
  });

  it("uploads a selected PDF with the next position and refreshes the list", async () => {
    const user = userEvent.setup();
    mockedRepository.listAdminContactDocuments
      .mockResolvedValueOnce([document])
      .mockResolvedValueOnce([
        document,
        { ...document, id: "223e4567-e89b-12d3-a456-426614174000", position: 1 },
      ]);
    render(<ContactDocumentManager />);
    await screen.findByText("Regulamin");
    await user.type(screen.getByLabelText("Nazwa dokumentu"), "Informacja");
    await user.upload(screen.getByLabelText("Wybierz plik PDF"), pdf);
    await user.click(screen.getByRole("button", { name: "Dodaj dokument" }));
    await waitFor(() =>
      expect(mockedRepository.uploadContactDocument).toHaveBeenCalledWith(
        "Informacja",
        pdf,
        1,
        null,
      ),
    );
  });
  it("allows changing an existing document name and group without replacing its PDF", async () => {
    const user = userEvent.setup();
    mockedRepository.listAdminContactDocuments.mockResolvedValue([document]);
    mockedRepository.updateContactDocument.mockResolvedValue(undefined);
    render(<ContactDocumentManager />);
    await user.click(await screen.findByRole("button", { name: "Edytuj Regulamin" }));
    await user.clear(screen.getByLabelText("Nazwa edytowanego dokumentu"));
    await user.type(screen.getByLabelText("Nazwa edytowanego dokumentu"), "Regulamin strony");
    await user.selectOptions(screen.getByLabelText("Grupa edytowanego dokumentu"), "organizer");
    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(mockedRepository.updateContactDocument).toHaveBeenCalledWith(
      document.id,
      "Regulamin strony",
      "organizer",
    );
  });
});
