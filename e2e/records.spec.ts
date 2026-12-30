import { test, expect } from "@playwright/test";

test("create an organization and contact and retain them after refresh", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Example Browser Co");
  await dialog.getByLabel("Website").fill("https://example.com");
  await dialog.getByRole("button", {name: "Save"}).click();
  await expect(page.getByRole("link", {name: "Example Browser Co"})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", {name: "Example Browser Co"})).toBeVisible();
  await page.getByRole("link", {name: "Contacts", exact: true}).click();
  await page.getByRole("button", {name: "Add contact"}).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Browser Example Person");
  await page.getByRole("dialog").getByRole("button", {name: "Save"}).click();
  await expect(page.getByRole("link", {name: "Browser Example Person"})).toBeVisible();
  await expect(page.getByRole("button", {name: "Delete Browser Example Person"})).toHaveCount(0);
});

test("organization deletion confirmation reports links and cancel preserves them", async ({ page, request }) => {
  const org = await (await request.post("/api/organizations", { data: { name: "Confirmation Test Co" } })).json();
  const contact = await (await request.post("/api/contacts", { data: { name: "Confirmation Contact", organization_id: org.id } })).json();
  await request.post("/api/deals", { data: { name: "Confirmation Deal", organization_id: org.id, main_contact_id: contact.id, expected_close_date: "2030-01-01" } });
  await page.goto("/organizations");
  await page.getByLabel("Search Organizations").fill("Confirmation Test Co");
  await page.getByRole("button", { name: "Delete Confirmation Test Co" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("1 contacts and 1 deals will be unlinked.")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect((await request.get(`/api/contacts/${contact.id}`)).status()).toBe(200);
  expect((await (await request.get(`/api/contacts/${contact.id}`)).json()).organization_id).toBe(org.id);
  await page.getByRole("button", { name: "Delete Confirmation Test Co" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByRole("link", { name: "Confirmation Test Co" })).toHaveCount(0);
  expect((await (await request.get(`/api/contacts/${contact.id}`)).json()).organization_id).toBeNull();
});

test("contextual creation, searchable relationships and dialog focus", async ({ page, request }) => {
  const org = await (await request.post("/api/organizations", { data: { name: "Context Company" } })).json();
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Add contact" }).click();
  let dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Name", { exact: true })).toBeFocused();
  await expect(dialog.getByRole("combobox", { name: /^Organization/ })).toHaveValue(org.id);
  await dialog.getByLabel("Name", { exact: true }).fill("Context Person");
  await dialog.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Context Person" }).click();
  await expect(page.getByRole("link", { name: "Context Company" })).toBeVisible();
  await page.getByRole("button", { name: "Add deal" }).click();
  dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", { name: /^Organization/ })).toHaveValue(org.id);
  await dialog.getByLabel("Name", { exact: true }).fill("Context Deal");
  await dialog.getByLabel("Search main contact").fill("Context Person");
  await expect(dialog.getByRole("combobox", { name: /^Main contact/ })).not.toHaveValue("");
  await dialog.getByLabel("Expected close date").fill("2030-01-01");
  await dialog.getByLabel("Stage").selectOption("Proposal");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("50");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Context Deal" })).toBeVisible();
  const add = page.getByRole("button", { name: "Add deal" });
  await add.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(add).toBeFocused();
});

test("returning from a record preserves search state", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByLabel("Search Organizations").fill("Northstar");
  await page.getByRole("link", {name:"Northstar Labs", exact:true}).click();
  await page.getByRole("button", {name:/Back to Organizations/}).click();
  await expect(page.getByLabel("Search Organizations")).toHaveValue("Northstar");
  await expect(page).toHaveURL(/q=Northstar/);
});

test("linked tables search, sort and edit only their scoped records", async ({ page, request }) => {
  const org = await (await request.post("/api/organizations", { data: { name: "Linked Table Co" } })).json();
  await request.post("/api/contacts", { data: { name: "Linked Table Zara", organization_id: org.id } });
  await request.post("/api/contacts", { data: { name: "Linked Table Alan", organization_id: org.id } });
  await request.post("/api/contacts", { data: { name: "Linked Table Outsider" } });
  await page.goto(`/organizations/${org.id}`);
  const related = page.locator("section.related").filter({has:page.getByRole("heading", {name:"Contacts", exact:true})});
  await expect(related.getByRole("link", {name:"Linked Table Alan"})).toBeVisible();
  await expect(related.getByRole("link", {name:"Linked Table Outsider"})).toHaveCount(0);
  await related.getByLabel("Search linked contacts").fill("Zara");
  await expect(related.getByRole("link", {name:"Linked Table Alan"})).toHaveCount(0);
  await related.getByRole("button", {name:"Edit Linked Table Zara"}).click();
  await page.getByRole("dialog").getByLabel("Name", {exact:true}).fill("Linked Table Updated");
  await page.getByRole("dialog").getByRole("button", {name:"Save"}).click();
  await related.getByLabel("Search linked contacts").fill("Updated");
  await expect(related.getByRole("link", {name:"Linked Table Updated"})).toBeVisible();
});

test("deals survive organization deletion and can be edited and relinked", async ({page, request}) => {
  const org = await (await request.post("/api/organizations", {data:{name:"Orphan Original"}})).json();
  const replacement = await (await request.post("/api/organizations", {data:{name:"Orphan Replacement"}})).json();
  const contact = await (await request.post("/api/contacts", {data:{name:"Orphan Contact"}})).json();
  const deal = await (await request.post("/api/deals", {data:{name:"Orphan Deal",organization_id:org.id,main_contact_id:contact.id,expected_close_date:"2030-01-01"}})).json();
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", {name:"Delete",exact:true}).click();
  await page.getByRole("dialog").getByRole("button", {name:"Delete organization"}).click();
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByText("No organization")).toBeVisible();
  await page.getByRole("button", {name:"Edit",exact:true}).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", {exact:true}).fill("Orphan Deal Edited");
  await dialog.getByRole("button", {name:"Save"}).click();
  await expect(page.getByRole("heading", {name:"Orphan Deal Edited"})).toBeVisible();
  await page.getByRole("button", {name:"Edit",exact:true}).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Search organization").fill("Orphan Replacement");
  await dialog.getByRole("combobox", {name:/^Organization/}).selectOption(replacement.id);
  await dialog.getByRole("button", {name:"Save"}).click();
  await expect(page.getByRole("link", {name:"Orphan Replacement"})).toBeVisible();
  expect((await (await request.get(`/api/contacts/${contact.id}`)).json()).name).toBe("Orphan Contact");
});
