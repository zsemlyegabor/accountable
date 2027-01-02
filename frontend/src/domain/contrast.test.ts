import { expect, test } from "vitest";
function luminance(hex: string) {
  const rgb = [1, 3, 5]
    .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
test("small text color combinations meet WCAG contrast", () => {
  for (const [ink, surface] of [
    ["#59737b", "#ffffff"],
    ["#59737b", "#f0f4f5"],
    ["#526c74", "#e5edef"],
    ["#526c74", "#f0f4f5"],
    ["#93aeb5", "#073b4c"],
    ["#cdd8db", "#073b4c"],
    ["#075e70", "#ffffff"],
    ["#ffffff", "#a92649"],
  ])
    expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.5);
});
