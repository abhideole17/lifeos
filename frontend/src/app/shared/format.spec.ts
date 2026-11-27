import { describe, it, expect } from "vitest";
import { Money } from "./format";
describe("Exact decimal display", () => {
  it("preserves cents beyond JavaScript safe integer precision", () => {
    expect(new Money().transform("9007199254740993.25", "INR")).toBe(
      "₹9,00,71,99,25,47,40,993.25",
    );
  });
  it("preserves small negative values and fractional zeroes", () => {
    expect(new Money().transform("-0.10", "INR")).toBe("−₹0.10");
    expect(new Money().transform("12.50", "INR")).toBe("₹12.50");
  });
});
