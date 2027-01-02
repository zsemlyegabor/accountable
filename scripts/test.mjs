import { fork, spawn } from "node:child_process";
import { globSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { runSuites } from "./run-suites.mjs";

async function freePort() {
  return await new Promise((resolve, reject) => {
    const server = createServer(); server.on("error", reject);
    server.listen(0, "127.0.0.1", () => { const port = server.address().port; server.close(() => resolve(port)); });
  });
}
async function command(executable, args, env = process.env) {
  const child = spawn(executable, args, { stdio: "inherit", env });
  return await new Promise((resolve, reject) => { child.on("error", reject); child.on("exit", code => resolve(code ?? 1)); });
}
async function browserTests() {
  const dir = await mkdtemp(join(tmpdir(), "accountable-e2e-"));
  let app;
  try {
    const apiPort = await freePort(); let webPort = await freePort(); while (webPort === apiPort) webPort = await freePort();
    const env = { ...process.env, ACCOUNTABLE_TESTING: "1", ACCOUNTABLE_DB: join(dir, "test.sqlite3"), ACCOUNTABLE_API_PORT: String(apiPort), ACCOUNTABLE_WEB_PORT: String(webPort), ACCOUNTABLE_BASE_URL: `http://127.0.0.1:${webPort}` };
    app = fork("scripts/dev.mjs", [], { env, stdio: ["ignore", "inherit", "inherit", "ipc"] });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("App startup timed out")), 20000);
      app.once("message", message => { clearTimeout(timer); message === "ready" ? resolve() : reject(new Error("Unexpected startup message")); });
      app.once("exit", code => { clearTimeout(timer); reject(new Error(`App exited before ready: ${code}`)); });
      app.once("error", reject);
    });
    return await command(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], env);
  } finally {
    if (app && app.exitCode === null && app.connected) {
      const exited = new Promise(resolve => app.once("exit", resolve));
      app.send("shutdown");
      await Promise.race([exited, delay(5000)]);
      if (app.exitCode === null) { app.kill(); await exited; }
    }
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
const python = process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python";
const suites = [
  { name: "Backend unit tests (pytest)", run: () => command(python, ["-m", "pytest"]) },
  { name: "Frontend type check", run: () => command(process.execPath, ["node_modules/typescript/bin/tsc", "-p", "frontend/tsconfig.json"]) },
  { name: "Frontend unit tests (Vitest)", run: () => command(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--root", "frontend"]) },
  { name: "Process harness tests", run: () => {
    const tests = globSync("scripts/tests/**/*.test.mjs").sort();
    if (!tests.length) throw new Error("No process harness tests found");
    return command(process.execPath, ["--test", ...tests]);
  } },
  ...(process.argv.includes("--quick") ? [] : [{ name: "End-to-end tests (Playwright)", run: browserTests }]),
];
const failures = await runSuites(suites);
if (failures.length) {
  console.error(`\nFailed suites: ${failures.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log("\nAll test suites passed.");
}
