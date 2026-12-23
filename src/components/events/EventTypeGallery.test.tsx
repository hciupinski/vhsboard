import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";

import { EventTypeGallery } from "./EventTypeGallery";

afterEach(cleanup);

it("pairs each event type with exactly one photo and description", async () => {
  const user = userEvent.setup();
  render(<EventTypeGallery />);

  function expectSelection(name: string, image: RegExp, description: RegExp) {
    const selected = screen.getByRole("button", { expanded: true });
    expect(selected).toHaveAccessibleName(name);
    expect(screen.getByRole("img")).toHaveAttribute("src", expect.stringMatching(image));
    const panel = document.getElementById(selected.getAttribute("aria-controls")!);
    expect(panel).toHaveAttribute("aria-hidden", "false");
    expect(panel).toHaveTextContent(description);
  }

  expectSelection("Dni miast i festiwale", /mario-skate-/, /fragment ulicy/);
  await user.click(screen.getByRole("button", { name: "Pikniki firmowe i rodzinne" }));
  expectSelection("Pikniki firmowe i rodzinne", /mario-skim-2-/, /strefę malucha/);
  await user.tab();
  await user.keyboard("{Enter}");
  expectSelection("Letnie strefy w galeriach", /strefa-letnia-/, /leżaki/);
});
