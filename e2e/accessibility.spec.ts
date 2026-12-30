import { test, expect } from "@playwright/test";

for (const width of [1280, 1024]) {
  test(`desktop layouts and browser console at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    for (const [path, title] of [["/", "Dashboard"], ["/organizations", "Organizations"], ["/contacts", "Contacts"], ["/deals", "Deals"], ["/pipeline", "Pipeline"]]) {
      await page.goto(path);
      await expect(page.getByRole("heading", {name:title, exact:true})).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.screenshot({path: info.outputPath(`${title.toLowerCase()}-${width}.png`), fullPage: false});
    }
    expect(errors).toEqual([]);
  });
}

test("record detail, dialog, empty and error states render", async ({ page }, info) => {
  await page.setViewportSize({width:1280,height:800});
  await page.goto("/organizations/org-000");
  await expect(page.getByRole("heading", {name:"Northstar Labs"})).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.screenshot({path:info.outputPath("organization-detail.png")});
  await page.goto("/deals");
  await page.getByRole("button", {name:"Add deal"}).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({path:info.outputPath("deal-form.png")});
  await page.keyboard.press("Escape");
  await page.goto("/contacts?q=NoSuchContactForVisualCheck");
  await expect(page.getByText("No records found.")).toBeVisible();
  await page.screenshot({path:info.outputPath("empty-state.png")});
  await page.route("**/api/contacts?*", route => route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:{message:"Unavailable"}})}));
  await page.goto("/contacts");
  await expect(page.getByRole("alert")).toHaveText("Could not load records.");
  await page.screenshot({path:info.outputPath("error-state.png")});
});
