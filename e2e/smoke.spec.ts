import { test, expect } from "@playwright/test";
test("isolated application serves the shell and proxies health", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  const result = await page.request.get("/api/health");
  expect(await result.json()).toEqual({ status: "ok" });
  expect(errors).toEqual([]);
});

