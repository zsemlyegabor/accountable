import { test, expect } from "@playwright/test";

test("move form persists positions and failed moves restore the board", async ({ page, request }) => {
  const org = await (await request.post("/api/organizations", { data: { name: "Pipeline Fixture" } })).json();
  const contact = await (await request.post("/api/contacts", { data: { name: "Pipeline Contact" } })).json();
  const make = async (name: string) => (await request.post("/api/deals", { data: { name, organization_id: org.id, main_contact_id: contact.id, expected_close_date: "2030-01-01", value_cents: 101, probability: 42 } })).json();
  const first = await make("Move first"); const second = await make("Move second");
  await page.goto("/pipeline");
  const card = page.locator(".pipeline-card").filter({ hasText: "Move first" });
  await card.getByRole("button", { name: "Move deal" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Stage").selectOption("Proposal");
  await dialog.getByRole("button", { name: "Move deal" }).click();
  await expect(page.locator(".pipeline-column").filter({has: page.getByRole("heading", {name: /Proposal/})}).getByText("Move first")).toBeVisible();
  await page.reload();
  expect((await (await request.get(`/api/deals/${first.id}`)).json()).stage).toBe("Proposal");
  expect((await (await request.get(`/api/deals/${first.id}`)).json()).probability).toBe(50);
  await page.route(`**/api/deals/${second.id}/position`, route => route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({error:{message:"Move rejected"}}) }));
  await page.locator(".pipeline-card").filter({ hasText: "Move second" }).getByRole("button", { name: "Move deal" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Stage").selectOption("Won");
  await dialog.getByRole("button", { name: "Move deal" }).click();
  await expect(page.getByRole("alert")).toContainText("Move failed");
  expect((await (await request.get(`/api/deals/${second.id}`)).json()).stage).toBe("New");
  expect((await (await request.get(`/api/deals/${second.id}/counts`)).json()).events).toBe(0);
  await page.unroute(`**/api/deals/${second.id}/position`);
  await dialog.getByRole("button", {name:"Move deal"}).click();
  await expect.poll(async () => (await (await request.get(`/api/deals/${second.id}`)).json()).stage).toBe("Won");
  expect((await (await request.get(`/api/deals/${second.id}/counts`)).json()).events).toBe(1);
});

test("pointer dragging reorders cards and persists across refresh", async ({ page, request }) => {
  const org = await (await request.post("/api/organizations", { data: { name: "Drag Company" } })).json();
  const contact = await (await request.post("/api/contacts", { data: { name: "Drag Contact" } })).json();
  const make = async (name: string) => (await request.post("/api/deals", { data: { name, organization_id: org.id, main_contact_id: contact.id, expected_close_date: "2030-01-01" } })).json();
  const first = await make("Drag first"); const second = await make("Drag second");
  await page.goto("/pipeline");
  const drag = page.getByRole("button", { name: "Drag Drag second" });
  const target = page.locator(".pipeline-card").filter({hasText:"Drag first"});
  await target.scrollIntoViewIfNeeded();
  await drag.scrollIntoViewIfNeeded();
  const sourceBox = await drag.boundingBox(); const targetBox = await target.boundingBox();
  if (!sourceBox || !targetBox) throw new Error("Missing drag bounds");
  const x = sourceBox.x + sourceBox.width / 2, y = sourceBox.y + sourceBox.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x, y - 10, { steps: 3 });
  await page.mouse.move(x, targetBox.y + 15, { steps: 15 });
  await page.mouse.up();
  await expect.poll(async () => {
    const board = await (await request.get("/api/pipeline")).json();
    const items = board.columns.find((column: any) => column.stage === "New").deals;
    const secondIndex = items.findIndex((deal: any) => deal.id === second.id);
    const firstIndex = items.findIndex((deal: any) => deal.id === first.id);
    return secondIndex >= 0 && firstIndex >= 0 && secondIndex < firstIndex;
  }).toBe(true);
  await page.reload();
  const cards = page.locator(".pipeline-card");
  await expect(cards.filter({hasText:"Drag second"})).toHaveCount(1);
});

test("keyboard drag can reorder cards without creating a stage event", async ({ page, request }) => {
  const org = await (await request.post("/api/organizations", { data: { name: "Keyboard Company" } })).json();
  const contact = await (await request.post("/api/contacts", { data: { name: "Keyboard Contact" } })).json();
  const make = async (name: string) => (await request.post("/api/deals", { data: { name, organization_id: org.id, main_contact_id: contact.id, expected_close_date: "2030-01-01" } })).json();
  const first = await make("Keyboard first"); const second = await make("Keyboard second");
  await page.goto("/pipeline");
  const handle = page.getByRole("button", {name:"Drag Keyboard second"});
  await handle.scrollIntoViewIfNeeded(); await handle.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("status")).toContainText("Keyboard second");
  for (let i=0; i<3; i++) { await page.keyboard.press("ArrowUp"); await page.waitForTimeout(100); }
  await page.keyboard.press("Space");
  await expect.poll(async () => {
    const board = await (await request.get("/api/pipeline")).json();
    const items = board.columns.find((column: any) => column.stage === "New").deals;
    const secondIndex = items.findIndex((deal: any) => deal.id === second.id);
    const firstIndex = items.findIndex((deal: any) => deal.id === first.id);
    return secondIndex >= 0 && firstIndex >= 0 && secondIndex < firstIndex;
  }).toBe(true);
  expect((await (await request.get(`/api/deals/${second.id}/counts`)).json()).events).toBe(0);
});


test("pointer drag moves a card across compact scrollable columns", async ({page, request}) => {
  const org = await (await request.post("/api/organizations", {data:{name:"Cross Column Co"}})).json();
  const person = await (await request.post("/api/contacts", {data:{name:"Cross Column Person"}})).json();
  const make = async (name: string, stage: string) => (await request.post("/api/deals", {data:{name,stage,organization_id:org.id,main_contact_id:person.id,expected_close_date:"2030-01-01"}})).json();
  const source = await make("Cross Column Source", "New");
  const target = await make("Cross Column Target", "Qualified");
  await page.setViewportSize({width:1280,height:1200});
  await page.goto("/pipeline");
  const sourceHandle = page.getByRole("button", {name:"Drag Cross Column Source"});
  const targetCard = page.locator(".pipeline-card").filter({hasText:"Cross Column Target"});
  await sourceHandle.scrollIntoViewIfNeeded();
  await targetCard.scrollIntoViewIfNeeded();
  const from = await sourceHandle.boundingBox(); const to = await targetCard.boundingBox();
  if (!from || !to) throw new Error("Missing drag bounds");
  await page.mouse.move(from.x + from.width/2, from.y + from.height/2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width/2 + 10, from.y + from.height/2, {steps:3});
  await page.mouse.move(to.x + to.width/2, to.y + 15, {steps:20});
  await page.mouse.up();
  await expect.poll(async () => (await (await request.get(`/api/deals/${source.id}`)).json()).stage).toBe("Qualified");
  const board = await (await request.get("/api/pipeline")).json();
  const cards = board.columns.find((column: any) => column.stage === "Qualified").deals;
  expect(cards.findIndex((deal: any) => deal.id === source.id)).toBeLessThan(cards.findIndex((deal: any) => deal.id === target.id));
  expect((await (await request.get(`/api/deals/${source.id}/counts`)).json()).events).toBe(1);
});
