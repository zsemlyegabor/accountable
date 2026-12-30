import { spawnSync } from "node:child_process";
const python = process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python";
const result = spawnSync(python, ["-m", "app.reset"], { stdio: "inherit", env: { ...process.env, PYTHONPATH: "backend" } });
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
