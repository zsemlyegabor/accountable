import { spawn } from "node:child_process";
import { runSuites } from "./run-suites.mjs";

const ruff = process.platform === "win32" ? ".venv/Scripts/ruff.exe" : ".venv/bin/ruff";
function command(executable, args) {
  return () => new Promise((resolve, reject) => {
    const child = spawn(executable, args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", code => resolve(code ?? 1));
  });
}
const node = process.execPath;
const quick = process.argv.includes("--quick");
const npm = process.env.npm_execpath;
if (!npm) throw new Error("Run this command through npm.");
const suites = [
  { name: "Frontend formatting (Prettier)", run: command(node, ["node_modules/prettier/bin/prettier.cjs", "--check", "frontend"]) },
  { name: "Frontend lint (ESLint)", run: command(node, ["node_modules/eslint/bin/eslint.js", "--config", "frontend/eslint.config.js", "frontend"]) },
  { name: "Backend formatting (Ruff)", run: command(ruff, ["format", "--check", "backend"]) },
  { name: "Backend lint (Ruff)", run: command(ruff, ["check", "backend"]) },
  { name: "Frontend type check", run: command(node, ["node_modules/typescript/bin/tsc", "-p", "frontend/tsconfig.json"]) },
  { name: "Secret scan (Gitleaks)", run: command(node, ["scripts/gitleaks.mjs"]) },
  { name: quick ? "Tests (excluding end-to-end)" : "Tests (npm test)", run: command(node, [npm, "test", ...(quick ? ["--", "--quick"] : [])]) },
];
const failures = await runSuites(suites);
if (failures.length) {
  console.error(`\nFailed checks: ${failures.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log("\nAll checks passed.");
}
