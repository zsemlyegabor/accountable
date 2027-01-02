import { spawnSync } from "node:child_process";
const ruff = process.platform === "win32" ? ".venv/Scripts/ruff.exe" : ".venv/bin/ruff";
const commands = [
  [process.execPath, ["node_modules/prettier/bin/prettier.cjs", "--write", "frontend"]],
  [ruff, ["format", "backend"]],
];
let failed = false;
for (const [command, args] of commands) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) console.error(result.error);
  if (result.status !== 0) failed = true;
}
if (failed) process.exitCode = 1;
