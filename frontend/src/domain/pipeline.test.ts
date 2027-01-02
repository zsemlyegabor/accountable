import { describe, expect, it } from "vitest";
import { previewMove, type Board } from "./pipeline";
const fixture = (): Board => ({
  columns: ["New", "Proposal", "Won"].map((stage) => ({
    stage,
    deals:
      stage === "New"
        ? [
            {
              id: "a",
              name: "A",
              organization_id: null,
              main_contact_id: "c",
              stage,
              position: 0,
              value_cents: 101,
              probability: 42,
              expected_close_date: "2030-01-01",
              actual_close_date: null,
            },
          ]
        : [],
    value_cents: stage === "New" ? 101 : 0,
    expected_cents: stage === "New" ? 42 : 0,
  })),
  open_value_cents: 101,
  open_expected_cents: 42,
});
describe("pipeline preview", () => {
  it("applies the destination default and rounds like the server", () => {
    const result = previewMove(fixture(), "a", "Proposal", null, "2026-01-01");
    expect(result.open_expected_cents).toBe(51);
    expect(result.columns[1].deals[0].probability).toBe(50);
  });
  it("closes, reopens and rejects stale anchors without changing the source", () => {
    const source = fixture();
    const won = previewMove(source, "a", "Won", null, "2026-01-01");
    expect(won.columns[2].deals[0].actual_close_date).toBe("2026-01-01");
    expect(won.open_value_cents).toBe(0);
    expect(
      previewMove(won, "a", "New", null, "2026-02-01").columns[0].deals[0]
        .actual_close_date,
    ).toBeNull();
    expect(() =>
      previewMove(source, "a", "Proposal", "stale", "2026-01-01"),
    ).toThrow();
    expect(source.columns[0].deals).toHaveLength(1);
  });
});
