import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mockedList = vi.hoisted(() => vi.fn());
vi.mock("@/lib/documents/repository", () => ({
  listPublicContactDocuments: mockedList,
}));
import { ContactDocuments } from "./ContactDocuments";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  window.history.replaceState({}, "", "/");
});
describe("ContactDocuments", () => {
  it("keeps the documents anchor available while documents load", async () => {
    let resolveDocuments!: (documents: never[]) => void;
    mockedList.mockReturnValue(
      new Promise((resolve) => {
        resolveDocuments = resolve;
      }),
    );
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <ContactDocuments />
      </QueryClientProvider>,
    );
    expect(container.querySelector("#dokumenty")).toBeInTheDocument();
    resolveDocuments([]);
    await waitFor(() =>
      expect(screen.queryByText("Ładowanie dokumentów…")).not.toBeInTheDocument(),
    );
    expect(container.querySelector("#dokumenty")).toBeInTheDocument();
  });

  it("aligns a direct hash after documents load", async () => {
    window.history.replaceState({}, "", "/kontakt#dokumenty");
    let resolveDocuments!: (documents: unknown[]) => void;
    mockedList.mockReturnValue(
      new Promise((resolve) => {
        resolveDocuments = resolve;
      }),
    );
    const scroll = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: scroll,
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ContactDocuments />
      </QueryClientProvider>,
    );
    resolveDocuments([{ id: "1", title: "Regulamin", signedUrl: "https://example.test/a.pdf" }]);
    await screen.findByRole("heading", { name: "Do pobrania" });
    await waitFor(() =>
      expect(scroll).toHaveBeenCalledWith({
        behavior: "instant",
        block: "start",
      }),
    );
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it("does not realign after the visitor scrolls while documents load", async () => {
    window.history.replaceState({}, "", "/kontakt#dokumenty");
    let resolveDocuments!: (documents: unknown[]) => void;
    mockedList.mockReturnValue(
      new Promise((resolve) => {
        resolveDocuments = resolve;
      }),
    );
    const scroll = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: scroll,
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ContactDocuments />
      </QueryClientProvider>,
    );
    fireEvent.wheel(window);
    resolveDocuments([{ id: "1", title: "Regulamin", signedUrl: "https://example.test/a.pdf" }]);
    await screen.findByRole("heading", { name: "Do pobrania" });
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    expect(scroll).not.toHaveBeenCalled();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it("aligns when the footer link is activated by keyboard while documents load", async () => {
    window.history.replaceState({}, "", "/kontakt");
    let resolveDocuments!: (documents: unknown[]) => void;
    mockedList.mockReturnValue(
      new Promise((resolve) => {
        resolveDocuments = resolve;
      }),
    );
    const scroll = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: scroll,
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ContactDocuments />
      </QueryClientProvider>,
    );
    fireEvent.keyDown(window, { key: "Tab" });
    fireEvent.keyDown(window, { key: "Enter" });
    window.history.replaceState({}, "", "/kontakt#dokumenty");
    resolveDocuments([{ id: "1", title: "Regulamin", signedUrl: "https://example.test/a.pdf" }]);
    await screen.findByRole("heading", { name: "Do pobrania" });
    await waitFor(() => expect(scroll).toHaveBeenCalled());
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it("allows a renewed footer navigation after scrolling away during loading", async () => {
    window.history.replaceState({}, "", "/kontakt#dokumenty");
    let resolveDocuments!: (documents: unknown[]) => void;
    mockedList.mockReturnValue(
      new Promise((resolve) => {
        resolveDocuments = resolve;
      }),
    );
    const scroll = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: scroll,
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ContactDocuments />
        <a href="/kontakt#dokumenty">Dokumenty do pobrania</a>
      </QueryClientProvider>,
    );
    fireEvent.wheel(window);
    fireEvent.pointerDown(screen.getByRole("link", { name: "Dokumenty do pobrania" }));
    resolveDocuments([{ id: "1", title: "Regulamin", signedUrl: "https://example.test/a.pdf" }]);
    await screen.findByRole("heading", { name: "Do pobrania" });
    await waitFor(() => expect(scroll).toHaveBeenCalled());
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it("renders stored PDF links in a new tab", async () => {
    mockedList.mockResolvedValue([
      {
        id: "123e4567-e89b-12d3-a456-426614174000",
        title: "Regulamin",
        path: "documents/123e4567-e89b-12d3-a456-426614174000.pdf",
        position: 0,
        signedUrl: "https://signed.example/regulamin.pdf",
      },
    ]);
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ContactDocuments />
      </QueryClientProvider>,
    );
    const link = await screen.findByRole("link", { name: "Regulamin" });
    expect(link).toHaveAttribute("href", "/dokumenty/123e4567-e89b-12d3-a456-426614174000");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });

  it("preserves the stored order within each public group", async () => {
    mockedList.mockResolvedValue([
      {
        id: "2",
        title: "Drugi",
        category: "trips",
        signedUrl: "https://example.test/2.pdf",
      },
      {
        id: "3",
        title: "Obóz",
        category: "camps",
        signedUrl: "https://example.test/3.pdf",
      },
      {
        id: "1",
        title: "Pierwszy",
        category: "trips",
        signedUrl: "https://example.test/1.pdf",
      },
    ]);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ContactDocuments />
      </QueryClientProvider>,
    );
    await screen.findByRole("link", { name: "Pierwszy" });
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Drugi",
      "Pierwszy",
      "Obóz",
    ]);
  });

  it("does not render a section for an empty library", async () => {
    mockedList.mockResolvedValue([]);
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ContactDocuments />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(mockedList).toHaveBeenCalledOnce());
    expect(screen.queryByRole("heading", { name: "Do pobrania" })).not.toBeInTheDocument();
  });
  it("groups signed documents by their stored category and keeps unclassified files visible", async () => {
    mockedList.mockResolvedValue([
      {
        id: "1",
        title: "Warunki",
        category: "trips",
        signedUrl: "https://example.test/a.pdf",
      },
      {
        id: "2",
        title: "Karta",
        category: "camps",
        signedUrl: "https://example.test/b.pdf",
      },
      {
        id: "3",
        title: "Gwarancja",
        category: "organizer",
        signedUrl: "https://example.test/c.pdf",
      },
      {
        id: "4",
        title: "Pozostały",
        category: null,
        signedUrl: "https://example.test/d.pdf",
      },
    ]);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ContactDocuments />
      </QueryClientProvider>,
    );
    for (const name of [
      "Wyjazdy",
      "Obozy i półkolonie",
      "Organizator i strona",
      "Pozostałe dokumenty",
    ]) {
      expect(await screen.findByRole("heading", { name })).toBeVisible();
    }
    expect(screen.getByRole("link", { name: "Pozostały" })).toHaveAttribute("href", "/dokumenty/4");
  });
});
