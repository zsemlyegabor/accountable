import { test, expect } from "@playwright/test";

test("all sections use local resources while external traffic is denied", async ({ page }) => {
  const external: string[] = [];
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) { external.push(url.origin); return route.abort(); }
    return route.continue();
  });
  for (const [path, title] of [["/", "Dashboard"], ["/organizations", "Organizations"], ["/contacts", "Contacts"], ["/deals", "Deals"], ["/pipeline", "Pipeline"]]) {
    await page.goto(path);
    await expect(page.getByRole("heading", {name: title, exact: true})).toBeVisible();
  }
  await page.goto("/contacts");
  await page.getByRole("button", {name:"Add contact"}).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Offline browser contact");
  await page.getByRole("dialog").getByRole("button", {name:"Save"}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Search Contacts").fill("Offline browser contact");
  await expect(page.getByRole("link", {name:"Offline browser contact"})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", {name:"Offline browser contact"})).toBeVisible();
  expect(external).toEqual([]);
});
