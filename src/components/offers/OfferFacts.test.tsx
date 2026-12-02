import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { tripOffer } from "@/test/offer-fixtures";
import { OfferFacts } from "./OfferFacts";

describe("offer duration", () => {
  it("hides unresolved historical nights", () => {
    render(<OfferFacts offer={{ ...tripOffer, durationNights: null }} />);
    expect(screen.queryByText("Czas")).not.toBeInTheDocument();
  });

  it("shows zero nights", () => {
    render(<OfferFacts offer={{ ...tripOffer, durationNights: 0 }} />);
    expect(screen.getByText("0 nocy")).toBeInTheDocument();
  });
});
