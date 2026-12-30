import { test, expect } from "@playwright/test";

test("dashboard charts expose data and completing a follow-up updates the activity", async ({ page, request }) => {
  const contact = await (await request.post("/api/contacts", { data: { name: "Dashboard Contact" } })).json();
  const task = await (await request.post("/api/activities", { data: { contact_id: contact.id, type: "Call", description: "Dashboard test follow-up", follow_up_date: "2020-01-01" } })).json();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Won revenue" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deals won", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Current value by stage" })).toBeVisible();
  await page.getByText("Revenue data").click();
  await expect(page.getByRole("columnheader", {name:"Won revenue"})).toBeVisible();
  await expect(page.getByText("Dashboard test follow-up").first()).toBeVisible();
  await page.getByRole("button", { name: "Complete Dashboard test follow-up" }).click();
  await expect(page.getByRole("button", { name: "Complete Dashboard test follow-up" })).toHaveCount(0);
  expect((await (await request.get(`/api/activities/${task.id}`)).json()).follow_up_done).toBe(true);
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByText(/Follow-up: 2020-01-01 - Done/)).toBeVisible();
});

test("dashboard keeps compact previews expandable and header creation accessible", async ({page, request}) => {
  const data = await (await request.get("/api/dashboard?timezone=UTC")).json();
  expect(data.followups.length).toBeGreaterThan(3);
  await page.goto("/");
  const followups = page.locator(".followups-panel");
  const last = data.followups.at(-1);
  await expect(followups.getByRole("link", {name:last.description})).toHaveCount(0);
  await followups.getByRole("button", {name:/View all follow-ups/}).click();
  await expect(followups.getByRole("link", {name:last.description})).toBeVisible();
  await followups.getByRole("button", {name:/Show fewer follow-ups/}).click();
  await expect(followups.getByRole("link", {name:last.description})).toHaveCount(0);
  const recent = page.locator(".activity-panel");
  await expect(recent.locator(".dashboard-row")).toHaveCount(3);
  await recent.getByRole("button", {name:/View all/}).click();
  await expect(recent.locator(".dashboard-row")).toHaveCount(data.recent.length);
  await page.getByRole("button", {name:"Add deal"}).click();
  await expect(page.getByRole("dialog", {name:"Add deal"})).toBeVisible();
  await page.keyboard.press("Escape");
});
