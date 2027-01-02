import { describe, expect, it } from "vitest";
import { parseCents } from "./money";
describe("USD amounts", () => {
  it("converts decimal input to exact cents", () => {
    expect(parseCents("0.01")).toBe(1);
    expect(parseCents("12.3")).toBe(1230);
    expect(parseCents("100")).toBe(10000);
  });
  it("rejects invalid, negative and unsafe amounts", () => {
    for (const value of ["", "-1", "1.001", "NaN", "900719925474099100"])
      expect(() => parseCents(value)).toThrow();
  });
});
