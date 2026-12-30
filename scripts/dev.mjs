import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";
import { createServer } from "node:net";

const apiPort = Number(process.env.ACCOUNTABLE_API_PORT || 8000);
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173);
for (const port of [apiPort, webPort]) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid port");
}
if (apiPort === webPort) throw new Error("API and frontend ports must differ");
async function checkPort(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}
try { await checkPort(apiPort); await checkPort(webPort); } catch (error) {
  console.error(`Port unavailable: ${error.message}`);
  process.exit(1);
}
const python = process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python";
const vite = resolve("node_modules/vite/bin/vite.js");
const children = [];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill();
  process.exitCode = code;
  if (process.connected) process.disconnect();
}
function start(command, args) {
  const child = spawn(command, args, { stdio: "inherit", env: process.env });
  children.push(child);
  child.on("error", error => { console.error(error.message); stop(1); });
  child.on("exit", code => { if (!stopping) { console.error(`Child exited: ${code}`); stop(code || 1); } });
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
process.on("message", message => { if (message === "shutdown") stop(0); });
process.on("disconnect", () => stop(1));
async function waitFor(url, check = () => true) {
  for (let i = 0; i < 100 && !stopping; i++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (response.ok && await check(response)) return true;
    } catch {}
    await delay(100);
  }
  return false;
}
start(python, ["-m", "uvicorn", "app.main:app", "--app-dir", "backend", "--host", "127.0.0.1", "--port", String(apiPort)]);
if (!await waitFor(`http://127.0.0.1:${apiPort}/api/health`, async r => (await r.json()).status === "ok")) {
  console.error("Backend readiness failed"); stop(1);
} else if (!stopping) {
  start(process.execPath, [vite, "frontend", "--config", "frontend/vite.config.ts", "--configLoader", "runner", "--host", "127.0.0.1", "--port", String(webPort), "--strictPort"]);
  if (!await waitFor(`http://127.0.0.1:${webPort}/`)) { console.error("Frontend readiness failed"); stop(1); }
  else if (!stopping) { console.log("Accountable is ready"); if (process.connected) process.send("ready"); }
}
