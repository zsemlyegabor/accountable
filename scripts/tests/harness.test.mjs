import { test } from "node:test";
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

async function listen() {
  const server = createServer();
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  return server;
}
async function port() { const s = await listen(); const p = s.address().port; await new Promise(r => s.close(r)); return p; }
function launch(env) {
  const child = fork("scripts/dev.mjs", [], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe", "ipc"] });
  let output = ""; child.stdout.on("data", data => output += data); child.stderr.on("data", data => output += data);
  return { child, output: () => output, exit: new Promise((resolve, reject) => { child.once("error", reject); child.once("exit", code => resolve(code)); }) };
}
function ready(child) { return new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error("startup timeout")), 20000); child.once("message", () => { clearTimeout(timer); resolve(); }); child.once("exit", code => { clearTimeout(timer); reject(new Error(`exited ${code}`)); }); }); }
async function ports() { const a = await port(); let b = await port(); while (a === b) b = await port(); return [a, b]; }
test("occupied port fails without starting child services", async () => {
  const server = await listen();
  try {
    const child = launch({ ACCOUNTABLE_API_PORT: String(server.address().port), ACCOUNTABLE_WEB_PORT: String(await port()), ACCOUNTABLE_TESTING: "1" });
    assert.equal(await child.exit, 1); assert.match(child.output(), /Port unavailable/);
  } finally { await new Promise(r => server.close(r)); }
});
test("backend startup failure returns nonzero and does not start frontend", async () => {
  const [a, b] = await ports();
  const child = launch({ ACCOUNTABLE_API_PORT: String(a), ACCOUNTABLE_WEB_PORT: String(b), ACCOUNTABLE_TESTING: "1", ACCOUNTABLE_DB: "" });
  assert.notEqual(await child.exit, 0); assert.match(child.output(), /must be set explicitly/);
  await assert.rejects(fetch(`http://127.0.0.1:${b}`));
});
test("ready app shuts down both services", async () => {
  const dir = await mkdtemp(join(tmpdir(), "accountable-harness-"));
  const [a, b] = await ports();
  const child = launch({ ACCOUNTABLE_API_PORT: String(a), ACCOUNTABLE_WEB_PORT: String(b), ACCOUNTABLE_TESTING: "1", ACCOUNTABLE_DB: join(dir, "test.sqlite3") });
  try {
    await ready(child.child);
    assert.equal((await fetch(`http://127.0.0.1:${b}/api/health`)).status, 200);
  } finally {
    if (child.child.connected) child.child.send("shutdown");
    assert.equal(await child.exit, 0);
    await rm(dir, { recursive: true, force: true });
  }
  await assert.rejects(fetch(`http://127.0.0.1:${a}`));
  await assert.rejects(fetch(`http://127.0.0.1:${b}`));
});


test("saved records survive a full restart and isolated reset restores samples", async () => {
  const { spawn } = await import("node:child_process");
  const dir = await mkdtemp(join(tmpdir(), "accountable-restart-"));
  const [a, b] = await ports();
  const env = { ACCOUNTABLE_API_PORT: String(a), ACCOUNTABLE_WEB_PORT: String(b), ACCOUNTABLE_TESTING: "1", ACCOUNTABLE_DB: join(dir, "restart.sqlite3") };
  let current;
  async function stop() { if (current?.child.connected) current.child.send("shutdown"); if (current) assert.equal(await current.exit, 0); current = null; }
  try {
    current = launch(env); await ready(current.child);
    let response = await fetch(`http://127.0.0.1:${a}/api/organizations`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Restart proof" }) });
    const record = await response.json(); assert.equal(response.status, 201);
    const json = async (path, method, data) => {
      const result = await fetch(`http://127.0.0.1:${a}/api${path}`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
      assert.ok(result.ok, `${method} ${path} failed: ${result.status}`); return result.json();
    };
    const deal = await json("/deals", "POST", { name: "Restart deal", organization_id: record.id, main_contact_id: "contact-000", expected_close_date: "2030-01-01" });
    const activity = await json("/activities", "POST", { deal_id: deal.id, type: "Call", description: "Restart call", follow_up_date: "2030-02-01" });
    await json(`/deals/${deal.id}`, "PATCH", { main_contact_id: "contact-001", stage: "Proposal" });
    await json(`/deals/${deal.id}`, "PATCH", { probability: 43 });
    const board = await json(`/deals/${deal.id}/position`, "POST", { stage: "Proposal", before_deal_id: "deal-014" });
    const order = board.columns.find(column => column.stage === "Proposal").deals.map(item => item.id);
    await stop();
    current = launch(env); await ready(current.child);
    response = await fetch(`http://127.0.0.1:${a}/api/organizations/${record.id}`); assert.equal((await response.json()).name, "Restart proof");
    response = await fetch(`http://127.0.0.1:${a}/api/deals/${deal.id}`); const restored = await response.json();
    assert.equal(restored.main_contact_id, "contact-001"); assert.equal(restored.probability, 43); assert.equal(restored.expected_close_date, "2030-01-01");
    response = await fetch(`http://127.0.0.1:${a}/api/pipeline`); assert.deepEqual((await response.json()).columns.find(column => column.stage === "Proposal").deals.map(item => item.id), order);
    response = await fetch(`http://127.0.0.1:${a}/api/contacts/contact-000/timeline`); assert.ok((await response.json()).items.some(item => item.id === activity.id));
    response = await fetch(`http://127.0.0.1:${a}/api/contacts/contact-001/timeline`); assert.ok(!(await response.json()).items.some(item => item.id === activity.id));
    await stop();
    const reset = spawn(process.execPath, ["scripts/seed.mjs"], { env: { ...process.env, ...env }, stdio: "pipe" });
    assert.equal(await new Promise((resolve, reject) => { reset.once("error", reject); reset.once("exit", resolve); }), 0);
    current = launch(env); await ready(current.child);
    response = await fetch(`http://127.0.0.1:${a}/api/organizations/${record.id}`); assert.equal(response.status, 404);
    response = await fetch(`http://127.0.0.1:${a}/api/organizations/org-000`); assert.equal(response.status, 200);
  } finally {
    await stop(); await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

test("occupied frontend port fails before starting backend", async () => {
  const server = await listen(); const apiPort = await port();
  try {
    const child = launch({ ACCOUNTABLE_API_PORT: String(apiPort), ACCOUNTABLE_WEB_PORT: String(server.address().port), ACCOUNTABLE_TESTING: "1" });
    assert.equal(await child.exit, 1); assert.match(child.output(), /Port unavailable/);
    await assert.rejects(fetch(`http://127.0.0.1:${apiPort}/api/health`));
  } finally { await new Promise(resolve => server.close(resolve)); }
});
