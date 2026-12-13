import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const { getRentalDocumentPath } = vi.hoisted(() => ({ getRentalDocumentPath: vi.fn() }));
vi.mock("@/lib/documents/rental-repository", () => ({ getRentalDocumentPath }));
import { RentalSection } from "./RentalSection";
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
function renderSection(standalone = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <RentalSection standalone={standalone} />
    </QueryClientProvider>,
  );
}
describe("RentalSection", () => {
  it("links the embedded section to the rental page without looking up a PDF", async () => {
    getRentalDocumentPath.mockResolvedValue(null);
    renderSection();
    expect(screen.getByRole("heading", { name: "WYPOŻYCZALNIA SNOWBOARDÓW" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Skontaktuj się z nami" })).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Zobacz ofertę i cennik/ });
    expect(link).toHaveAttribute("href", "/wypozyczalnia/");
    expect(link).toHaveAccessibleName(/otwiera się w nowej karcie/);
    expect(link).toHaveAttribute("target", "_blank");
    expect(getRentalDocumentPath).not.toHaveBeenCalled();
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
  it("places embedded text before the image and sizes all prose consistently", () => {
    getRentalDocumentPath.mockResolvedValue(null);
    const { container } = renderSection();
    const heading = screen.getByRole("heading", { name: "WYPOŻYCZALNIA SNOWBOARDÓW" });
    const figure = container.querySelector("figure")!;
    expect(heading.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(figure).toHaveClass("lg:order-first");
    const prose = heading.parentElement!.querySelectorAll("p");
    expect(Array.from(prose).slice(1)).toHaveLength(3);
    Array.from(prose)
      .slice(1)
      .forEach((paragraph) => expect(paragraph).toHaveClass("text-lg", "text-start"));
  });
  it("retains image-first document order on the standalone page", () => {
    getRentalDocumentPath.mockResolvedValue(null);
    const { container } = renderSection(true);
    const figure = container.querySelector("figure")!;
    const heading = screen.getByRole("heading", { name: "WYPOŻYCZALNIA SNOWBOARDÓW" });
    expect(figure.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    heading
      .parentElement!.querySelectorAll("p")
      .forEach((paragraph) => expect(paragraph).not.toHaveClass("max-lg:text-justify"));
  });
  it("links the available offer to the site PDF preview", async () => {
    getRentalDocumentPath.mockResolvedValue("documents/223e4567-e89b-12d3-a456-426614174000.pdf");
    renderSection(true);
    const link = await screen.findByRole("link", { name: /Zobacz ofertę i cennik/ });
    expect(link).toHaveAttribute("href", "/dokumenty/oferta-wypozyczalni");
    expect(link).not.toHaveAttribute("target");
    expect(getRentalDocumentPath).toHaveBeenCalledTimes(1);
  });
});
